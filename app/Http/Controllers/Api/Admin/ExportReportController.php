<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\PeriodeTracer;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class ExportReportController extends Controller
{
    public function progres(Request $request): JsonResponse
    {
        return response()->json([
            'status' => 'success',
            'data' => $this->buildProgressData($request),
        ]);
    }

    public function cetakPdfProgres(Request $request)
    {
        $data = $this->buildProgressData($request);

        AuditLog::catat('Mengekspor laporan progres', 'periode_tracer', $data['periode_id']);

        return Pdf::loadView('laporan.progres_pdf', [
            'judul' => 'Laporan Progres Tracer Study',
            'periode' => $data['periode_aktif'],
            'program_studi' => $data['program_studi'],
            'tanggal_cetak' => now()->format('d F Y'),
            'total_alumni' => $data['statistik_partisipasi']['total_alumni'],
            'sudah_isi' => $data['statistik_partisipasi']['sudah_mengisi'],
            'belum_isi' => $data['statistik_partisipasi']['belum_mengisi'],
            'persentase' => $data['statistik_partisipasi']['persentase_selesai'],
        ])->download('Laporan_Progres_Tracer_Study.pdf');
    }

    /**
     * @return array{
     *     periode_id: int|null,
     *     periode_aktif: string,
     *     program_studi: string,
     *     statistik_partisipasi: array{total_alumni: int, sudah_mengisi: int, belum_mengisi: int, persentase_selesai: float},
     *     per_prodi: array<int, array{prodi_id: int, nama_prodi: string, total_alumni: int, sudah_mengisi: int, persentase_selesai: float}>
     * }
     */
    private function buildProgressData(Request $request): array
    {
        $filters = $request->validate([
            'periode_id' => ['nullable', 'integer', 'exists:periode_tracer,id'],
            'prodi_id' => ['nullable', 'integer', 'exists:program_studi,id'],
        ]);

        $user = Auth::user();
        $accessibleProgramIds = $user->accessibleProgramStudiIds();
        $selectedProdiId = isset($filters['prodi_id']) ? (int) $filters['prodi_id'] : null;

        if ($selectedProdiId !== null && ! $user->canAccessProgramStudi($selectedProdiId)) {
            abort(404);
        }

        $periode = null;
        if (isset($filters['periode_id'])) {
            $periodeQuery = PeriodeTracer::query()->with('programStudi');
            if ($accessibleProgramIds !== null) {
                $periodeQuery->whereIn('prodi_id', $accessibleProgramIds);
            }
            $periode = $periodeQuery->find((int) $filters['periode_id']);

            if (! $periode) {
                abort(404);
            }

            if ($selectedProdiId !== null && $selectedProdiId !== (int) $periode->prodi_id) {
                abort(404);
            }

            $selectedProdiId ??= (int) $periode->prodi_id;
        }

        $periodIds = $periode
            ? collect([$periode->id])
            : PeriodeTracer::query()
                ->when(
                    $accessibleProgramIds !== null,
                    fn ($query) => $query->whereIn('prodi_id', $accessibleProgramIds),
                )
                ->pluck('id');

        $programTotals = DB::table('alumni')
            ->join('program_studi', 'program_studi.id', '=', 'alumni.prodi_id')
            ->when($selectedProdiId !== null, fn ($query) => $query->where('alumni.prodi_id', $selectedProdiId))
            ->when(
                $accessibleProgramIds !== null,
                fn ($query) => $query->whereIn('alumni.prodi_id', $accessibleProgramIds),
            )
            ->select('alumni.prodi_id', 'program_studi.nama_prodi')
            ->selectRaw('COUNT(alumni.id) as total_alumni')
            ->groupBy('alumni.prodi_id', 'program_studi.nama_prodi')
            ->get()
            ->keyBy('prodi_id');

        $submittedTotals = DB::table('respons')
            ->join('alumni', 'alumni.id', '=', 'respons.alumni_id')
            ->where('respons.status_pengisian', 'Terkirim')
            ->whereIn('respons.periode_id', $periodIds)
            ->when($selectedProdiId !== null, fn ($query) => $query->where('alumni.prodi_id', $selectedProdiId))
            ->when(
                $accessibleProgramIds !== null,
                fn ($query) => $query->whereIn('alumni.prodi_id', $accessibleProgramIds),
            )
            ->select('alumni.prodi_id')
            ->selectRaw('COUNT(DISTINCT respons.alumni_id) as sudah_mengisi')
            ->groupBy('alumni.prodi_id')
            ->get()
            ->keyBy('prodi_id');

        $perProdi = $programTotals->map(function (object $program) use ($submittedTotals): array {
            $total = (int) $program->total_alumni;
            $submitted = (int) ($submittedTotals->get($program->prodi_id)?->sudah_mengisi ?? 0);

            return [
                'prodi_id' => (int) $program->prodi_id,
                'nama_prodi' => $program->nama_prodi,
                'total_alumni' => $total,
                'sudah_mengisi' => $submitted,
                'persentase_selesai' => $total > 0 ? round(($submitted / $total) * 100, 1) : 0.0,
            ];
        })->values()->all();

        $totalAlumni = array_sum(array_column($perProdi, 'total_alumni'));
        $sudahMengisi = array_sum(array_column($perProdi, 'sudah_mengisi'));
        $selectedProgram = $selectedProdiId === null
            ? 'Semua Program Studi'
            : (string) DB::table('program_studi')->where('id', $selectedProdiId)->value('nama_prodi');

        return [
            'periode_id' => $periode?->id,
            'periode_aktif' => $periode?->nama_periode ?? 'Semua Periode',
            'program_studi' => $selectedProgram,
            'statistik_partisipasi' => [
                'total_alumni' => $totalAlumni,
                'sudah_mengisi' => $sudahMengisi,
                'belum_mengisi' => max($totalAlumni - $sudahMengisi, 0),
                'persentase_selesai' => $totalAlumni > 0 ? round(($sudahMengisi / $totalAlumni) * 100, 1) : 0.0,
            ],
            'per_prodi' => $perProdi,
        ];
    }
}
