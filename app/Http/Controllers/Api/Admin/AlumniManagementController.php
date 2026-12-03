<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Imports\AlumniImport;
use App\Models\Alumni;
use App\Models\AuditLog;
use App\Models\Role;
use App\Models\User;
use Barryvdh\DomPDF\Facade\Pdf;
use Exception;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;
use Maatwebsite\Excel\Facades\Excel;

class AlumniManagementController extends Controller
{
    public function index()
    {
        $query = Alumni::with('programStudi');
        $user = $this->authenticatedUser();

        $accessibleProgramIds = $user?->accessibleProgramStudiIds();
        if ($accessibleProgramIds !== null) {
            $query->whereIn('prodi_id', $accessibleProgramIds);
        }

        $alumnis = $query->get()->map(function ($a) {
            if ($a->foto_profil) {
                if (str_starts_with($a->foto_profil, '/storage/profil_alumni/')) {
                    $a->foto_profil = str_replace('/storage/profil_alumni/', '/uploads/profil_alumni/', $a->foto_profil);
                } elseif (str_starts_with($a->foto_profil, 'profil_alumni/')) {
                    $a->foto_profil = '/uploads/'.$a->foto_profil;
                } elseif (! str_starts_with($a->foto_profil, '/') && ! str_starts_with($a->foto_profil, 'http')) {
                    $a->foto_profil = '/uploads/profil_alumni/'.$a->foto_profil;
                }
            }

            return $a;
        });

        return response()->json([
            'status' => 'success',
            'data' => $alumnis,
        ], 200);
    }

    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'prodi_id' => 'required|exists:program_studi,id',
            'nim' => 'required|string|max:20|unique:alumni,nim',
            'nama_lengkap' => 'required|string|max:150',
            'tahun_lulus' => ['required', 'integer', 'min:1900', 'max:'.(now()->year + 1)],
            'email' => 'required|email|max:100|unique:users,username|unique:users,email',
            'password' => 'required|string|min:8',
            'foto_profil' => 'nullable|image|mimes:jpeg,png,jpg|max:2048',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $authUser = $this->authenticatedUser();
        if ($authUser && ! $authUser->canAccessProgramStudi((int) $request->prodi_id)) {
            return response()->json(['message' => 'Anda hanya boleh menambah alumni pada program studi dalam cakupan Anda.'], 403);
        }

        try {
            $roleAlumni = Role::where('nama_role', 'Alumni')->firstOrFail();
            $validated = $validator->validated();
            $initialPassword = $validated['password'];
            unset($validated['password']);

            $alumni = DB::transaction(function () use ($validated, $initialPassword, $roleAlumni, $request) {
                $user = User::create([
                    'username' => $validated['email'],
                    'email' => $validated['email'],
                    'password' => Hash::make($initialPassword),
                    'role_id' => $roleAlumni->id,
                    'prodi_id' => $validated['prodi_id'],
                    'is_active' => true,
                ]);

                $data = $validated;
                $data['user_id'] = $user->id;
                $data['email_kontak'] = $validated['email'];

                if ($request->hasFile('foto_profil')) {
                    $file = $request->file('foto_profil');
                    $dir = public_path('uploads/profil_alumni');
                    if (! file_exists($dir)) {
                        mkdir($dir, 0755, true);
                    }
                    $filename = uniqid('alumni_', true).'.'.$file->getClientOriginalExtension();
                    $file->move($dir, $filename);
                    $data['foto_profil'] = '/uploads/profil_alumni/'.$filename;
                }

                return Alumni::create($data);
            });

            if (class_exists('App\Models\AuditLog')) {
                AuditLog::catat('Menambah alumni', 'alumni', $alumni->id);
            }

            return response()->json([
                'status' => 'success',
                'message' => 'Alumni berhasil ditambahkan dan Akun Login otomatis dibuat!',
                'data' => $alumni,
            ], 201);

        } catch (Exception $e) {
            report($e);

            return response()->json([
                'status' => 'error',
                'message' => 'Terjadi kesalahan sistem saat menyimpan data',
            ], 500);
        }
    }

    public function update(Request $request, $id)
    {
        $authUser = $this->authenticatedUser();
        $alumniQuery = Alumni::query();
        $accessibleProgramIds = $authUser->accessibleProgramStudiIds();
        if ($accessibleProgramIds !== null) {
            $alumniQuery->whereIn('prodi_id', $accessibleProgramIds);
        }

        $alumni = $alumniQuery->find($id);
        if (! $alumni) {
            return response()->json(['message' => 'Data tidak ditemukan'], 404);
        }

        // 2. Validasi input (perhatikan tambahan id agar tidak bentrok dengan data sendiri)
        $validator = Validator::make($request->all(), [
            'prodi_id' => 'exists:program_studi,id',
            'nim' => 'unique:alumni,nim,'.$alumni->id, // Boleh pakai NIM lama milik dia sendiri
            'nama_lengkap' => 'string|max:150',
            'tahun_lulus' => 'integer',
            'email' => 'email|unique:users,username,'.$alumni->user_id, // Cek keunikan email di tabel users
            'no_telepon' => 'nullable|string|max:20',
            'status_alumni' => 'nullable|in:Aktif,Non-Aktif',
            'foto_profil' => 'nullable|image|mimes:jpeg,png,jpg|max:2048',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        if (isset($request->prodi_id)
            && ! $authUser->canAccessProgramStudi((int) $request->prodi_id)) {
            return response()->json(['message' => 'Anda tidak dapat memindahkan alumni ke program studi di luar cakupan Anda.'], 403);
        }

        $data = $validator->validated();

        // 3. Sinkronisasi Email: Jika Admin mengubah email, update juga username di tabel User
        if ($request->has('email')) {
            $user = User::find($alumni->user_id);
            if ($user) {
                $user->update(['username' => $request->email, 'email' => $request->email]);
            }
            // Sinkronkan ke kolom tabel alumni
            $data['email_kontak'] = $request->email;
        }

        // 4. Update foto jika ada upload baru
        if ($request->hasFile('foto_profil')) {
            if ($alumni->foto_profil) {
                $oldPath = public_path(ltrim($alumni->foto_profil, '/'));
                if (file_exists($oldPath)) {
                    @unlink($oldPath);
                }
            }
            $file = $request->file('foto_profil');
            $dir = public_path('uploads/profil_alumni');
            if (! file_exists($dir)) {
                mkdir($dir, 0755, true);
            }
            $filename = uniqid('alumni_', true).'.'.$file->getClientOriginalExtension();
            $file->move($dir, $filename);
            $data['foto_profil'] = '/uploads/profil_alumni/'.$filename;
        }

        $alumni->update($data);

        if (array_key_exists('prodi_id', $data)) {
            User::query()
                ->whereKey($alumni->user_id)
                ->update(['prodi_id' => $alumni->prodi_id]);
        }

        AuditLog::catat('Mengubah data alumni', 'alumni', $alumni->id);

        return response()->json([
            'status' => 'success',
            'message' => 'Data Alumni dan Akun Login berhasil diupdate',
            'data' => $alumni,
        ], 200);
    }

    public function destroy($id)
    {
        $user = $this->authenticatedUser();
        $query = Alumni::query();
        $accessibleProgramIds = $user->accessibleProgramStudiIds();
        if ($accessibleProgramIds !== null) {
            $query->whereIn('prodi_id', $accessibleProgramIds);
        }

        $alumni = $query->find($id);
        if (! $alumni) {
            return response()->json(['message' => 'Data tidak ditemukan'], 404);
        }

        // Simpan ID user sebelum alumni dihapus
        $userId = $alumni->user_id;

        // 1. Hapus biodata alumni
        $alumni->delete();

        // 2. Hapus juga akun login-nya agar tidak meninggalkan sampah di database
        if ($userId) {
            $user = User::find($userId);
            if ($user) {
                $user->delete();
            }
        }

        AuditLog::catat('Menghapus alumni', 'alumni', (int) $id);

        return response()->json([
            'status' => 'success',
            'message' => 'Data Alumni beserta Akun Login berhasil dihapus secara permanen',
        ], 200);
    }

    // Fungsi untuk mencetak PDF Daftar Akun Alumni
    public function cetakAkunPdf()
    {
        $query = Alumni::with('user', 'programStudi');
        $user = $this->authenticatedUser();

        $accessibleProgramIds = $user?->accessibleProgramStudiIds();
        if ($accessibleProgramIds !== null) {
            $query->whereIn('prodi_id', $accessibleProgramIds);
        }

        $alumnis = $query->get();

        $data = [
            'judul' => 'Daftar Akun Login Tracer Study Alumni',
            'tanggal_cetak' => now()->format('d F Y'),
            'alumnis' => $alumnis,
        ];

        // Memanggil template tampilan PDF (file blade-nya akan kita buat nanti)
        $pdf = Pdf::loadView('laporan.akun_alumni_pdf', $data);

        AuditLog::catat('Mengekspor daftar akun alumni', 'alumni', null);

        return $pdf->download('Daftar_Akun_Alumni.pdf');
    }

    public function importExcel(Request $request)
    {
        // Validasi file yang diupload harus berupa excel/csv
        $validator = Validator::make($request->all(), [
            'file_excel' => 'required|mimes:xlsx,xls,csv|max:2048',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        try {
            $user = $this->authenticatedUser();
            if ($user?->role?->nama_role === 'Admin Fakultas') {
                return response()->json(['message' => 'Admin Fakultas tidak memiliki izin untuk mengimpor data alumni.'], 403);
            }

            $prodiId = $user?->role?->nama_role === 'Admin Prodi' ? (int) $user->prodi_id : null;
            $import = new AlumniImport($prodiId);
            Excel::import($import, $request->file('file_excel'));

            AuditLog::catat('Import data alumni', 'alumni', null);

            return response()->json([
                'status' => 'success',
                'message' => 'Proses import alumni selesai.',
                'imported' => $import->getImportedCount(),
                'skipped' => $import->getSkippedCount(),
                'errors' => $import->getErrors(),
            ], 200);

        } catch (Exception $e) {
            report($e);

            return response()->json([
                'status' => 'error',
                'message' => 'Gagal mengimpor data. Pastikan format kolom Excel sesuai template.',
            ], 500);
        }
    }

    // METHOD BARU: Untuk melihat detail satu orang alumni
    public function show($id)
    {
        $user = $this->authenticatedUser();
        $query = Alumni::with(['programStudi', 'user']);

        $accessibleProgramIds = $user?->accessibleProgramStudiIds();
        if ($accessibleProgramIds !== null) {
            $query->whereIn('prodi_id', $accessibleProgramIds);
        }

        $alumni = $query->find($id);

        if (! $alumni) {
            return response()->json(['message' => 'Data Alumni tidak ditemukan'], 404);
        }

        return response()->json([
            'status' => 'success',
            'data' => $alumni,
        ], 200);
    }
}
