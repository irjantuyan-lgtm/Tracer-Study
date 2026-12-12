<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\PermohonanRevisi;
use App\Models\Respons;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Validator;

class PermohonanRevisiController extends Controller
{
    // Fungsi untuk Admin melihat daftar permohonan revisi yang masuk
    public function index()
    {
        $query = PermohonanRevisi::query()->with([
            'respons.alumni',
            'respons.periode',
            'reviewer',
        ]);
        $user = $this->authenticatedUser();

        $accessibleProgramIds = $user?->accessibleProgramStudiIds();
        if ($accessibleProgramIds !== null) {
            $query->whereHas('respons.alumni', function ($q) use ($accessibleProgramIds) {
                $q->whereIn('prodi_id', $accessibleProgramIds);
            });
        }

        $data = $query
            ->orderByDesc('waktu_pengajuan')
            ->get();
        $pendingCount = $data
            ->where('status_permohonan', 'Menunggu Tinjauan')
            ->count();

        return response()->json([
            'status' => 'success',
            'message' => 'Berhasil mengambil daftar permohonan revisi alumni',
            'data' => $data,
            'pending_count' => $pendingCount,
        ], 200);
    }

    // Fungsi untuk Admin menyetujui atau menolak permohonan
    public function tinjau(Request $request, $id)
    {
        $validator = Validator::make($request->all(), [
            'status_permohonan' => 'required|in:Disetujui,Ditolak',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $query = PermohonanRevisi::query()->with('respons.alumni');
        $user = $this->authenticatedUser();

        $accessibleProgramIds = $user?->accessibleProgramStudiIds();
        if ($accessibleProgramIds !== null) {
            $query->whereHas('respons.alumni', function ($q) use ($accessibleProgramIds) {
                $q->whereIn('prodi_id', $accessibleProgramIds);
            });
        }

        $revisi = $query->find($id);
        if (! $revisi) {
            return response()->json(['message' => 'Permohonan tidak ditemukan'], 404);
        }

        // --- TAMBAHKAN PENGECEKAN INI ---
        if ($revisi->status_permohonan !== 'Menunggu Tinjauan') {
            return response()->json([
                'message' => 'Permohonan ini sudah diproses sebelumnya (Disetujui/Ditolak) dan tidak dapat diubah lagi.',
            ], 422);

        }

        // 1. Update status di tabel permohonan_revisi
        $revisi->update([
            'status_permohonan' => $request->status_permohonan,
            'ditinjau_oleh' => Auth::id(), // Mencatat ID Admin yang memutuskan
            'waktu_keputusan' => now(),
        ]);

        // 2. Jika disetujui, buka kembali kuesioner alumni (Ubah ke Draft)
        if ($request->status_permohonan === 'Disetujui') {
            $respons = Respons::find($revisi->respons_id);
            if ($respons) {
                $respons->update(['status_pengisian' => 'Draft']);
            }
        }

        AuditLog::catat("Meninjau permohonan revisi menjadi {$request->status_permohonan}", 'permohonan_revisi', $revisi->id);

        return response()->json([
            'status' => 'success',
            'message' => 'Permohonan revisi berhasil '.$request->status_permohonan,
        ], 200);
    }
}
