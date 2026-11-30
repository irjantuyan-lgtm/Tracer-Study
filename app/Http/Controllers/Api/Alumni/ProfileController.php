<?php

namespace App\Http\Controllers\Api\Alumni;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Alumni;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Storage;
use App\Models\AuditLog;

class ProfileController extends Controller
{
    // Melihat Profil Sendiri
    public function show()
    {
        $user = Auth::user();
        // Tarik data alumni berdasarkan user_id yang sedang login, sekalian bawa data prodi dan riwayat pekerjaannya
        $alumni = Alumni::where('user_id', $user->id)->with(['programStudi', 'riwayatPekerjaan'])->first();

        if (!$alumni) {
            $alumni = Alumni::where('email_kontak', $user->username)
                ->orWhere('nim', $user->username)
                ->first();
            if ($alumni) {
                $alumni->user_id = $user->id;
                $alumni->save();
                $alumni->load(['programStudi', 'riwayatPekerjaan']);
            }
        }

        if (!$alumni) {
            $defaultProdi = \App\Models\ProgramStudi::first();
            $alumni = Alumni::create([
                'user_id' => $user->id,
                'prodi_id' => $defaultProdi?->id ?? 1,
                'nim' => '421' . str_pad($user->id, 5, '0', STR_PAD_LEFT),
                'nama_lengkap' => ucwords(str_replace(['.', '_', '-'], ' ', explode('@', $user->username)[0])),
                'tahun_masuk' => (int) date('Y') - 4,
                'tahun_lulus' => (int) date('Y'),
                'email_kontak' => filter_var($user->username, FILTER_VALIDATE_EMAIL) ? $user->username : null,
                'status_alumni' => 'Aktif',
                'is_lanjut_studi' => false,
            ]);
            $alumni->load(['programStudi', 'riwayatPekerjaan']);
        }

        if ($alumni && $alumni->foto_profil && !str_starts_with($alumni->foto_profil, '/storage/') && !str_starts_with($alumni->foto_profil, 'http')) {
            $alumni->foto_profil = '/storage/' . $alumni->foto_profil;
        }

        return response()->json(['status' => 'success', 'data' => $alumni], 200);
    }

    // Update Profil Sendiri (Termasuk Foto dan Sosmed)
    public function update(Request $request)
    {
        $user = Auth::user();
        $alumni = Alumni::where('user_id', $user->id)->first();

        if (!$alumni) {
            $alumni = Alumni::where('email_kontak', $user->username)
                ->orWhere('nim', $user->username)
                ->first();
            if ($alumni) {
                $alumni->user_id = $user->id;
                $alumni->save();
            }
        }

        if (!$alumni) {
            return response()->json(['status' => 'error', 'message' => 'Data profil alumni tidak ditemukan'], 404);
        }

        $validator = Validator::make($request->all(), [
            'nama_lengkap' => 'nullable|string|max:150',
            'email_kontak' => 'nullable|email|max:100',
            'no_telepon' => 'nullable|string|max:20',
            'foto_profil' => 'nullable',
            'akun_ig' => 'nullable|string|max:100',
            'akun_tiktok' => 'nullable|string|max:100',
            'akun_linkedin' => 'nullable|string|max:150',
            'is_lanjut_studi' => 'nullable',
            'detail_lanjut_studi' => 'nullable|string'
        ]);

        if ($validator->fails()) return response()->json(['errors' => $validator->errors()], 422);

        $data = $request->except(['foto_profil']);

        // Logika Ganti Foto Profil
        if ($request->hasFile('foto_profil')) {
            // Hapus foto lama jika ada
            if ($alumni->foto_profil) {
                $oldPath = str_replace('/storage/', '', $alumni->foto_profil);
                Storage::disk('public')->delete($oldPath);
            }
            // Simpan foto baru
            $path = $request->file('foto_profil')->store('profil_alumni', 'public');
            $data['foto_profil'] = '/storage/' . $path;
        }

        $alumni->update($data);

        AuditLog::catat('Memperbarui profil alumni', 'alumni', $alumni->id);

        return response()->json([
            'status' => 'success',
            'message' => 'Profil berhasil diperbarui',
            'data' => $alumni
        ], 200);
    }
}