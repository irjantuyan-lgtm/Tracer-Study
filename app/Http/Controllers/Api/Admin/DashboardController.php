<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Alumni;
use App\Models\AuditLog;
use App\Models\PeriodeTracer;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    public function index()
    {
        $user = Auth::user();
        $accessibleProgramIds = $user->accessibleProgramStudiIds();
        $activePeriods = PeriodeTracer::query()
            ->currentlyOpen()
            ->when(
                $accessibleProgramIds !== null,
                fn ($query) => $query->whereIn('prodi_id', $accessibleProgramIds),
            )
            ->orderByDesc('tanggal_mulai')
            ->orderByDesc('id')
            ->get()
            ->unique('prodi_id')
            ->values();
        $periodIds = $activePeriods->pluck('id');
        $programIds = $activePeriods->pluck('prodi_id');

        $registeredAlumni = Alumni::query()
            ->when(
                $accessibleProgramIds !== null,
                fn ($query) => $query->whereIn('prodi_id', $accessibleProgramIds),
            )
            ->count();
        $periodParticipants = $programIds->isEmpty()
            ? 0
            : Alumni::query()->whereIn('prodi_id', $programIds)->count();
        $sudahMengisi = $periodIds->isEmpty()
            ? 0
            : DB::table('respons')
                ->whereIn('periode_id', $periodIds)
                ->where('status_pengisian', 'Terkirim')
                ->distinct()
                ->count('alumni_id');
        $belumMengisi = max($periodParticipants - $sudahMengisi, 0);
        $persentaseSelesai = $periodParticipants > 0
            ? round(($sudahMengisi / $periodParticipants) * 100, 1)
            : 0;

        $activityQuery = AuditLog::query()
            ->with('user:id,username')
            ->where('waktu_aktivitas', '>=', now()->subDay())
            ->latest('waktu_aktivitas');

        if ($user?->role?->nama_role !== 'Superadmin') {
            $activityQuery->where('user_id', $user->id);
        }

        $activities = $activityQuery
            ->limit(3)
            ->get(['id', 'user_id', 'aksi', 'waktu_aktivitas'])
            ->map(fn (AuditLog $log): array => [
                'id' => $log->id,
                'pengguna' => $log->user?->username ?? 'Pengguna',
                'aksi' => $log->aksi,
                'waktu' => $log->waktu_aktivitas,
            ]);
        $periodName = match ($activePeriods->count()) {
            0 => 'Tidak ada periode aktif',
            1 => $activePeriods->first()->nama_periode,
            default => 'Beberapa periode aktif',
        };

        return response()->json([
            'status' => 'success',
            'data' => [
                'periode_aktif' => $periodName,
                'statistik_partisipasi' => [
                    'total_alumni' => $registeredAlumni,
                    'total_peserta_periode' => $periodParticipants,
                    'sudah_mengisi' => $sudahMengisi,
                    'belum_mengisi' => $belumMengisi,
                    'persentase_selesai' => $persentaseSelesai,
                ],
                'aktivitas_terbaru' => $activities,
            ],
        ]);
    }
}
