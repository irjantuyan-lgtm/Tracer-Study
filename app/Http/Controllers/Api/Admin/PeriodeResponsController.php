<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\PeriodeTracer;
use App\Models\Respons;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Auth;

class PeriodeResponsController extends Controller
{
    public function index(int $periode_id): JsonResponse
    {
        $user = Auth::user();
        $periodeQuery = PeriodeTracer::query()->whereKey($periode_id);

        $accessibleProgramIds = $user?->accessibleProgramStudiIds();
        if ($accessibleProgramIds !== null) {
            $periodeQuery->whereIn('prodi_id', $accessibleProgramIds);
        }

        $periode = $periodeQuery->first();
        if (! $periode) {
            return response()->json(['message' => 'Periode tidak ditemukan'], 404);
        }

        $responses = Respons::query()
            ->where('periode_id', $periode->id)
            ->where('status_pengisian', 'Terkirim')
            ->with([
                'alumni:id,prodi_id,nim,nama_lengkap,tahun_lulus',
                'alumni.programStudi:id,nama_prodi',
                'jawabanDetails:id,respons_id,pertanyaan_id,teks_jawaban',
                'jawabanDetails.pertanyaan:id,teks_pertanyaan,urutan,tipe_jawaban',
            ])
            ->orderByDesc('waktu_kirim')
            ->paginate(20);

        return response()->json([
            'status' => 'success',
            'data' => $responses->items(),
            'meta' => [
                'current_page' => $responses->currentPage(),
                'last_page' => $responses->lastPage(),
                'per_page' => $responses->perPage(),
                'total' => $responses->total(),
            ],
        ]);
    }
}
