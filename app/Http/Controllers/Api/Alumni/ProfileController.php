<?php

namespace App\Http\Controllers\Api\Alumni;

use App\Http\Controllers\Controller;
use App\Models\Alumni;
use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\File;

class ProfileController extends Controller
{
    // Melihat Profil Sendiri
    public function show()
    {
        $user = Auth::user();
        $alumni = $this->findAlumni($user);

        if (! $alumni) {
            return response()->json([
                'status' => 'error',
                'message' => 'Data profil alumni belum tersedia. Silakan hubungi admin.',
            ], 404);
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
        $alumni = $this->findAlumni($user);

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
            'alamat' => ['nullable', 'string', 'max:1000'],
            'agama' => ['nullable', 'string', 'max:50'],
            'foto_profil' => ['nullable', File::image()->types(['jpg', 'jpeg', 'png', 'webp'])->max(5120)],
            'akun_ig' => 'nullable|string|max:100',
            'akun_tiktok' => 'nullable|string|max:100',
            'akun_linkedin' => 'nullable|string|max:150',
            'is_lanjut_studi' => 'nullable|boolean',
            'detail_lanjut_studi' => 'nullable|string',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $data = collect($validator->validated())->except(['foto_profil'])->all();

        if ($request->filled('email_kontak')) {
            $user->update(['email' => $request->email_kontak]);
        }

        $oldPhotoPath = null;
        if ($request->hasFile('foto_profil')) {
            $oldPhotoPath = $alumni->foto_profil;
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

        $this->deletePhotoFile($oldPhotoPath, $alumni->id);

        $alumni->load(['programStudi', 'riwayatPekerjaan']);

        AuditLog::catat('Memperbarui profil alumni', 'alumni', $alumni->id);

        return response()->json([
            'status' => 'success',
            'message' => 'Profil berhasil diperbarui',
            'data' => $alumni,
        ], 200);
    }

    public function destroyPhoto(): JsonResponse
    {
        /** @var User $user */
        $user = Auth::user();
        $alumni = $this->findAlumni($user);

        if (! $alumni) {
            return response()->json([
                'status' => 'error',
                'message' => 'Data profil alumni tidak ditemukan',
            ], 404);
        }

        $oldPhotoPath = $alumni->foto_profil;
        if (! $oldPhotoPath) {
            return response()->json([
                'status' => 'success',
                'message' => 'Tidak ada foto profil untuk dihapus.',
                'data' => $alumni,
            ]);
        }

        $alumni->update(['foto_profil' => null]);
        $this->deletePhotoFile($oldPhotoPath, $alumni->id);
        $alumni->load(['programStudi', 'riwayatPekerjaan']);

        AuditLog::catat('Menghapus foto profil alumni', 'alumni', $alumni->id);

        return response()->json([
            'status' => 'success',
            'message' => 'Foto profil berhasil dihapus.',
            'data' => $alumni,
        ]);
    }

    private function deletePhotoFile(?string $photoPath, int $alumniId): void
    {
        if (! $photoPath) {
            return;
        }

        $normalizedPath = str_replace('\\', '/', ltrim($photoPath, '/'));
        $directory = match (true) {
            str_starts_with($normalizedPath, 'uploads/profil_alumni/') => 'uploads/profil_alumni',
            str_starts_with($normalizedPath, 'storage/profil_alumni/') => 'storage/profil_alumni',
            default => null,
        };

        if ($directory === null) {
            return;
        }

        $absolutePath = public_path($directory.'/'.basename($normalizedPath));
        if (is_file($absolutePath) && ! unlink($absolutePath)) {
            logger()->warning('Unable to remove the alumni profile photo.', [
                'alumni_id' => $alumniId,
                'path' => $absolutePath,
            ]);
        }
    }

    private function findAlumni(User $user): ?Alumni
    {
        return Alumni::query()
            ->with(['programStudi', 'riwayatPekerjaan'])
            ->where('user_id', $user->id)
            ->first();
    }
}
