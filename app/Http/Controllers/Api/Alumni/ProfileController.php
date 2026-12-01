<?php

namespace App\Http\Controllers\Api\Alumni;

use App\Http\Controllers\Controller;
use App\Models\Alumni;
use App\Models\AuditLog;
use App\Models\ProgramStudi;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;

class ProfileController extends Controller
{
    // Melihat Profil Sendiri
    public function show()
    {
        $user = Auth::user();
        // Tarik data alumni berdasarkan user_id yang sedang login, sekalian bawa data prodi dan riwayat pekerjaannya
        $alumni = Alumni::where('user_id', $user->id)->with(['programStudi', 'riwayatPekerjaan'])->first();

        if (! $alumni) {
            $alumni = Alumni::where('email_kontak', $user->username)
                ->orWhere('nim', $user->username)
                ->first();
            if ($alumni) {
                $alumni->user_id = $user->id;
                $alumni->save();
                $alumni->load(['programStudi', 'riwayatPekerjaan']);
            }
        }

        if (! $alumni) {
            $defaultProdi = ProgramStudi::first();
            $alumni = Alumni::create([
                'user_id' => $user->id,
                'prodi_id' => $defaultProdi?->id ?? 1,
                'nim' => '421'.str_pad($user->id, 5, '0', STR_PAD_LEFT),
                'nama_lengkap' => ucwords(str_replace(['.', '_', '-'], ' ', explode('@', $user->username)[0])),
                'tahun_masuk' => (int) date('Y') - 4,
                'tahun_lulus' => (int) date('Y'),
                'email_kontak' => filter_var($user->username, FILTER_VALIDATE_EMAIL) ? $user->username : null,
                'status_alumni' => 'Aktif',
                'is_lanjut_studi' => false,
            ]);
            $alumni->load(['programStudi', 'riwayatPekerjaan']);
        }

        if ($alumni && $alumni->foto_profil) {
            if (str_starts_with($alumni->foto_profil, '/storage/profil_alumni/')) {
                $alumni->foto_profil = str_replace('/storage/profil_alumni/', '/uploads/profil_alumni/', $alumni->foto_profil);
            }
        }

        return response()->json(['status' => 'success', 'data' => $alumni], 200);
    }

    // Update Profil Sendiri (Termasuk Foto dan Sosmed)
    public function update(Request $request)
    {
        /** @var User $user */
        $user = Auth::user();
        $alumni = Alumni::where('user_id', $user->id)->first();

        if (! $alumni) {
            $alumni = Alumni::where('email_kontak', $user->username)
                ->orWhere('nim', $user->username)
                ->first();
            if ($alumni) {
                $alumni->user_id = $user->id;
                $alumni->save();
            }
        }

        if (! $alumni) {
            return response()->json(['status' => 'error', 'message' => 'Data profil alumni tidak ditemukan'], 404);
        }

        $validator = Validator::make($request->all(), [
            'nama_lengkap' => 'nullable|string|max:150',
            'email_kontak' => [
                'nullable',
                'email',
                'max:100',
                Rule::unique('users', 'email')->ignore($user->id),
            ],
            'no_telepon' => 'nullable|string|max:20',
            'foto_profil' => 'nullable',
            'akun_ig' => 'nullable|string|max:100',
            'akun_tiktok' => 'nullable|string|max:100',
            'akun_linkedin' => 'nullable|string|max:150',
            'is_lanjut_studi' => 'nullable',
            'detail_lanjut_studi' => 'nullable|string',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $data = $request->except(['foto_profil']);

        if ($request->filled('email_kontak')) {
            $user->update(['email' => $request->email_kontak]);
        }

        // Logika Ganti Foto Profil langsung ke public/uploads/profil_alumni
        if ($request->hasFile('foto_profil')) {
            // Hapus foto lama jika ada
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
        $alumni->load(['programStudi', 'riwayatPekerjaan']);

        AuditLog::catat('Memperbarui profil alumni', 'alumni', $alumni->id);

        return response()->json([
            'status' => 'success',
            'message' => 'Profil berhasil diperbarui',
            'data' => $alumni,
        ], 200);
    }
}
