<?php

namespace App\Http\Controllers\Api\Alumni;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\PeriodeTracer;
use App\Models\Respons;
use App\Models\JawabanDetail;
use App\Models\Pertanyaan;
use App\Models\InstrumenTemplate;
use App\Models\ProgramStudi;
use App\Models\Alumni;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Exception;

class KuesionerSubmissionController extends Controller
{
    // Helper untuk memastikan periode aktif dan soal default tersedia
    private function ensureActivePeriod(): PeriodeTracer
    {
        $periode = PeriodeTracer::where('status', 'Aktif')->first();
        if ($periode) {
            return $periode;
        }

        $prodi = ProgramStudi::where('kode_prodi', 'IF')->first() ?? ProgramStudi::first();
        if (!$prodi) {
            $prodi = ProgramStudi::create([
                'kode_prodi' => 'IF',
                'nama_prodi' => 'Informatika',
                'jenjang' => 'S1'
            ]);
        }

        $instrumen = InstrumenTemplate::firstOrCreate(
            ['nama_template' => 'Instrumen Standar Tracer Study FAST'],
            [
                'tipe_pemilik' => 'Snapshot',
                'prodi_id' => $prodi->id,
            ]
        );

        $pertanyaans = [
            [
                'urutan' => 1,
                'teks_pertanyaan' => 'Apa aktivitas utamamu saat ini?',
                'tipe_jawaban' => 'pilihan_ganda',
                'pilihan_jawaban' => json_encode(['Bekerja penuh waktu', 'Bekerja paruh waktu', 'Wiraswasta', 'Melanjutkan pendidikan', 'Mencari pekerjaan']),
                'is_wajib' => true,
            ],
            [
                'urutan' => 2,
                'teks_pertanyaan' => 'Berapa lama waktu tunggu hingga mendapatkan pekerjaan pertama?',
                'tipe_jawaban' => 'pilihan_ganda',
                'pilihan_jawaban' => json_encode(['Kurang dari 3 bulan', '3–6 bulan', 'Lebih dari 6 bulan', 'Belum bekerja']),
                'is_wajib' => true,
            ],
            [
                'urutan' => 3,
                'teks_pertanyaan' => 'Seberapa relevan bidang studi dengan pekerjaanmu saat ini?',
                'tipe_jawaban' => 'pilihan_ganda',
                'pilihan_jawaban' => json_encode(['Sangat relevan', 'Cukup relevan', 'Kurang relevan', 'Tidak relevan']),
                'is_wajib' => true,
            ],
            [
                'urutan' => 4,
                'teks_pertanyaan' => 'Saran untuk pengembangan kurikulum',
                'tipe_jawaban' => 'isian_singkat',
                'pilihan_jawaban' => null,
                'is_wajib' => false,
            ],
            [
                'urutan' => 5,
                'teks_pertanyaan' => 'Tingkat kepuasan secara keseluruhan',
                'tipe_jawaban' => 'skala',
                'pilihan_jawaban' => json_encode(['Sangat puas', 'Puas', 'Cukup puas', 'Kurang puas']),
                'is_wajib' => true,
            ],
        ];

        foreach ($pertanyaans as $pData) {
            Pertanyaan::firstOrCreate(
                ['instrumen_id' => $instrumen->id, 'urutan' => $pData['urutan']],
                $pData
            );
        }

        return PeriodeTracer::firstOrCreate(
            ['nama_periode' => 'Tracer Study 2024–2025'],
            [
                'prodi_id' => $prodi->id,
                'tahun_periode' => 2024,
                'instrumen_snapshot_id' => $instrumen->id,
                'tanggal_mulai' => '2024-01-01',
                'tanggal_selesai' => '2025-12-31',
                'target_responden' => 100,
                'status' => 'Aktif',
            ]
        );
    }

    // Mengambil status pengisian kuesioner alumni yang sedang login
    public function getStatusPengisian()
    {
        $user = Auth::user();
        $alumni = $user ? $user->alumni : null;
        if (!$alumni && $user) {
            $alumni = Alumni::where('user_id', $user->id)
                ->orWhere('email_kontak', $user->username)
                ->first();
        }

        $periode = $this->ensureActivePeriod();

        if (!$alumni) {
            return response()->json([
                'status' => 'success',
                'sudah_mengisi' => false,
                'periode' => $periode
            ], 200);
        }

        $respons = Respons::where('alumni_id', $alumni->id)
            ->where('periode_id', $periode->id)
            ->with(['jawabanDetails.pertanyaan'])
            ->first();

        return response()->json([
            'status' => 'success',
            'periode' => $periode,
            'sudah_mengisi' => $respons && $respons->status_pengisian === 'Terkirim',
            'respons' => $respons
        ], 200);
    }

    // Mengambil Soal Kuesioner
    public function getSoal()
    {
        $periode = $this->ensureActivePeriod();
        $pertanyaan = Pertanyaan::where('instrumen_id', $periode->instrumen_snapshot_id)->orderBy('urutan')->get();
        
        return response()->json([
            'status' => 'success',
            'periode' => $periode,
            'data' => $pertanyaan
        ], 200);
    }

    // Submit Jawaban Kuesioner
    public function submitJawaban(Request $request)
    {
        /** @var \App\Models\User $user */ 
        $user = Auth::user();
        $user->load('alumni'); 
        
        $alumni = $user->alumni;
        if (!$alumni) {
            $alumni = Alumni::where('user_id', $user->id)
                ->orWhere('email_kontak', $user->username)
                ->first();
        }

        if (!$alumni) {
            return response()->json(['message' => 'Profil Alumni tidak ditemukan. Harap lengkapi biodata Anda pada Admin.'], 403);
        }
        $alumni_id = $alumni->id;

        $periode = $this->ensureActivePeriod();

        // Dukungan format answers dari frontend { answers: { activity, waitingTime, relevance, curriculumFeedback, satisfaction } }
        if ($request->has('answers') && is_array($request->answers)) {
            $answers = $request->answers;
            $pertanyaanMap = Pertanyaan::where('instrumen_id', $periode->instrumen_snapshot_id)
                ->orderBy('urutan')
                ->get()
                ->keyBy('urutan');

            $jawaban = [];
            if (!empty($answers['activity']) && isset($pertanyaanMap[1])) {
                $jawaban[] = ['pertanyaan_id' => $pertanyaanMap[1]->id, 'teks_jawaban' => $answers['activity']];
            }
            if (!empty($answers['waitingTime']) && isset($pertanyaanMap[2])) {
                $jawaban[] = ['pertanyaan_id' => $pertanyaanMap[2]->id, 'teks_jawaban' => $answers['waitingTime']];
            }
            if (!empty($answers['relevance']) && isset($pertanyaanMap[3])) {
                $jawaban[] = ['pertanyaan_id' => $pertanyaanMap[3]->id, 'teks_jawaban' => $answers['relevance']];
            }
            if (isset($answers['curriculumFeedback']) && isset($pertanyaanMap[4])) {
                $jawaban[] = ['pertanyaan_id' => $pertanyaanMap[4]->id, 'teks_jawaban' => $answers['curriculumFeedback'] ?: '-'];
            }
            if (!empty($answers['satisfaction']) && isset($pertanyaanMap[5])) {
                $jawaban[] = ['pertanyaan_id' => $pertanyaanMap[5]->id, 'teks_jawaban' => $answers['satisfaction']];
            }

            $request->merge(['jawaban' => $jawaban]);
        }

        // Validasi Format Input
        $validator = Validator::make($request->all(), [
            'jawaban' => 'required|array|min:1',
            'jawaban.*.pertanyaan_id' => 'required|exists:pertanyaan,id',
            'jawaban.*.teks_jawaban' => 'required'
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $respons = Respons::where('alumni_id', $alumni_id)
                          ->where('periode_id', $periode->id)
                          ->first();

        DB::beginTransaction();
        try {
            if (!$respons) {
                $respons = Respons::create([
                    'alumni_id' => $alumni_id,
                    'periode_id' => $periode->id,
                    'status_pengisian' => 'Terkirim',
                    'waktu_kirim' => now()
                ]);
            } else {
                $respons->update([
                    'status_pengisian' => 'Terkirim',
                    'waktu_kirim' => now()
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
                \App\Models\AuditLog::catat('Mengisi kuesioner tracer study', 'respons', $respons->id);
            }

            return response()->json([
                'status' => 'success',
                'message' => 'Terima kasih, kuesioner berhasil dikirim dan tersimpan di sistem!',
                'data' => [
                    'respons_id' => $respons->id,
                    'status_pengisian' => $respons->status_pengisian,
                    'waktu_kirim' => $respons->waktu_kirim
                ]
            ], 200);

        } catch (Exception $e) {
            DB::rollBack();
            return response()->json([
                'status' => 'error',
                'message' => 'Gagal menyimpan jawaban.',
                'error_detail' => $e->getMessage()
            ], 500);
        }
    }
}
