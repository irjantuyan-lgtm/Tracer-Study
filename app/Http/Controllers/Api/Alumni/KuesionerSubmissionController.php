<?php

namespace App\Http\Controllers\Api\Alumni;

use App\Http\Controllers\Controller;
use App\Models\Alumni;
use App\Models\AuditLog;
use App\Models\JawabanDetail;
use App\Models\PeriodeTracer;
use App\Models\Pertanyaan;
use App\Models\Respons;
use App\Models\User;
use Exception;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

class KuesionerSubmissionController extends Controller
{
    private function activePeriodFor(Alumni $alumni): ?PeriodeTracer
    {
        return PeriodeTracer::query()
            ->where('prodi_id', $alumni->prodi_id)
            ->currentlyOpen()
            ->latest('tanggal_mulai')
            ->first();
    }

    // Mengambil status pengisian kuesioner alumni yang sedang login
    public function getStatusPengisian()
    {
        $user = Auth::user();
        $alumni = $user ? $user->alumni : null;

        if (! $alumni) {
            return response()->json([
                'status' => 'success',
                'sudah_mengisi' => false,
                'periode' => null,
                'message' => 'Profil alumni belum tersedia.',
            ], 200);
        }

        $periode = $this->activePeriodFor($alumni);
        if (! $periode) {
            return response()->json([
                'status' => 'success',
                'sudah_mengisi' => false,
                'periode' => null,
                'message' => 'Belum ada periode tracer study aktif untuk program studi Anda.',
            ], 200);
        }

        $respons = Respons::where('alumni_id', $alumni->id)
            ->where('periode_id', $periode->id)
            ->with(['jawabanDetails.pertanyaan', 'permohonanRevisi'])
            ->first();

        return response()->json([
            'status' => 'success',
            'periode' => $periode,
            'sudah_mengisi' => $respons && $respons->status_pengisian === 'Terkirim',
            'respons' => $respons,
        ], 200);
    }

    // Mengambil Soal Kuesioner
    public function getSoal()
    {
        $alumni = Alumni::where('user_id', Auth::id())->first();
        if (! $alumni) {
            return response()->json(['message' => 'Profil alumni tidak ditemukan.'], 404);
        }

        $periode = $this->activePeriodFor($alumni);
        if (! $periode) {
            return response()->json(['message' => 'Belum ada periode tracer study aktif untuk program studi Anda.'], 404);
        }

        $pertanyaan = Pertanyaan::where('instrumen_id', $periode->instrumen_snapshot_id)->orderBy('urutan')->get();

        return response()->json([
            'status' => 'success',
            'periode' => $periode,
            'data' => $pertanyaan,
        ], 200);
    }

    public function riwayat()
    {
        $alumni = Alumni::query()
            ->where('user_id', Auth::id())
            ->first();

        if (! $alumni) {
            return response()->json(['message' => 'Profil alumni tidak ditemukan.'], 404);
        }

        $responses = Respons::query()
            ->where('alumni_id', $alumni->id)
            ->with(['periode', 'jawabanDetails.pertanyaan'])
            ->latest('updated_at')
            ->get();

        return response()->json([
            'status' => 'success',
            'data' => $responses,
        ]);
    }

    // Submit Jawaban Kuesioner
    public function submitJawaban(Request $request)
    {
        /** @var User $user */
        $user = Auth::user();
        $user->load('alumni');

        $alumni = $user->alumni;

        if (! $alumni) {
            return response()->json(['message' => 'Profil Alumni tidak ditemukan. Harap lengkapi biodata Anda pada Admin.'], 403);
        }
        $alumni_id = $alumni->id;

        $periode = $this->activePeriodFor($alumni);
        if (! $periode) {
            return response()->json(['message' => 'Belum ada periode tracer study aktif untuk program studi Anda.'], 404);
        }

        // Validasi Format Input
        $validator = Validator::make($request->all(), [
            'jawaban' => 'required|array|min:1',
            'jawaban.*.pertanyaan_id' => 'required|exists:pertanyaan,id',
            'jawaban.*.teks_jawaban' => 'required',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $respons = Respons::where('alumni_id', $alumni_id)
            ->where('periode_id', $periode->id)
            ->first();

        if ($respons && $respons->status_pengisian === 'Terkirim') {
            return response()->json([
                'message' => 'Kuesioner sudah terkirim. Ajukan revisi dan tunggu persetujuan admin sebelum mengubah jawaban.',
            ], 409);
        }

        $jawabanIds = collect($request->jawaban)->pluck('pertanyaan_id')->map(fn ($id) => (int) $id);
        if ($jawabanIds->duplicates()->isNotEmpty()) {
            return response()->json(['message' => 'Pertanyaan yang sama tidak boleh dijawab lebih dari satu kali.'], 422);
        }

        $pertanyaanIdsValid = Pertanyaan::query()
            ->where('instrumen_id', $periode->instrumen_snapshot_id)
            ->whereIn('id', $jawabanIds)
            ->pluck('id')
            ->map(fn ($id) => (int) $id);

        if ($pertanyaanIdsValid->count() !== $jawabanIds->count()) {
            return response()->json(['message' => 'Ada jawaban yang tidak cocok dengan pertanyaan periode aktif.'], 422);
        }

        $pertanyaanWajibBelumDijawab = Pertanyaan::query()
            ->where('instrumen_id', $periode->instrumen_snapshot_id)
            ->where('is_wajib', true)
            ->whereNotIn('id', $jawabanIds)
            ->exists();

        if ($pertanyaanWajibBelumDijawab) {
            return response()->json(['message' => 'Semua pertanyaan wajib harus dijawab sebelum dikirim.'], 422);
        }

        DB::beginTransaction();
        try {
            if (! $respons) {
                $respons = Respons::create([
                    'alumni_id' => $alumni_id,
                    'periode_id' => $periode->id,
                    'status_pengisian' => 'Terkirim',
                    'waktu_kirim' => now(),
                ]);
            } else {
                $respons->update([
                    'status_pengisian' => 'Terkirim',
                    'waktu_kirim' => now(),
                ]);
                JawabanDetail::where('respons_id', $respons->id)->delete();
            }

            $dataJawaban = [];
            foreach ($request->jawaban as $j) {
                $dataJawaban[] = [
                    'respons_id' => $respons->id,
                    'pertanyaan_id' => $j['pertanyaan_id'],
                    'teks_jawaban' => is_array($j['teks_jawaban']) ? json_encode($j['teks_jawaban']) : (string) $j['teks_jawaban'],
                    'created_at' => now(),
                    'updated_at' => now(),
                ];
            }
            JawabanDetail::insert($dataJawaban);

            DB::commit();

            if (class_exists('App\Models\AuditLog')) {
                AuditLog::catat('Mengisi kuesioner tracer study', 'respons', $respons->id);
            }

            return response()->json([
                'status' => 'success',
                'message' => 'Terima kasih, kuesioner berhasil dikirim dan tersimpan di sistem!',
                'data' => [
                    'respons_id' => $respons->id,
                    'status_pengisian' => $respons->status_pengisian,
                    'waktu_kirim' => $respons->waktu_kirim,
                ],
            ], 200);

        } catch (Exception $e) {
            DB::rollBack();
            report($e);

            return response()->json([
                'status' => 'error',
                'message' => 'Gagal menyimpan jawaban.',
            ], 500);
        }
    }
}
