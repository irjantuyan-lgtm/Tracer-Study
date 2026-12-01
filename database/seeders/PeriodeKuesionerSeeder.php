<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\ProgramStudi;
use App\Models\InstrumenTemplate;
use App\Models\Pertanyaan;
use App\Models\PeriodeTracer;

class PeriodeKuesionerSeeder extends Seeder
{
    public function run(): void
    {
        $prodi = ProgramStudi::where('kode_prodi', 'IF')->first() ?? ProgramStudi::first();
        if (!$prodi) {
            $prodi = ProgramStudi::create([
                'kode_prodi' => 'IF',
                'nama_prodi' => 'Informatika',
                'jenjang' => 'S1'
            ]);
        }

        // 1. Instrumen Template
        $instrumen = InstrumenTemplate::firstOrCreate(
            ['nama_template' => 'Instrumen Standar Tracer Study FAST'],
            [
                'tipe_pemilik' => 'Snapshot',
                'prodi_id' => $prodi->id,
            ]
        );

        // 2. Pertanyaan
        $pertanyaanList = [
            [
                'urutan' => 1,
                'teks_pertanyaan' => 'Apa aktivitas utamamu saat ini?',
                'tipe_jawaban' => 'pilihan_ganda',
                'pilihan_jawaban' => json_encode([
                    'Bekerja penuh waktu',
                    'Bekerja paruh waktu',
                    'Wiraswasta',
                    'Melanjutkan pendidikan',
                    'Mencari pekerjaan'
                ]),
                'is_wajib' => true,
            ],
            [
                'urutan' => 2,
                'teks_pertanyaan' => 'Berapa lama waktu tunggu hingga mendapatkan pekerjaan pertama?',
                'tipe_jawaban' => 'pilihan_ganda',
                'pilihan_jawaban' => json_encode([
                    'Kurang dari 3 bulan',
                    '3–6 bulan',
                    'Lebih dari 6 bulan',
                    'Belum bekerja'
                ]),
                'is_wajib' => true,
            ],
            [
                'urutan' => 3,
                'teks_pertanyaan' => 'Seberapa relevan bidang studi dengan pekerjaanmu saat ini?',
                'tipe_jawaban' => 'pilihan_ganda',
                'pilihan_jawaban' => json_encode([
                    'Sangat relevan',
                    'Cukup relevan',
                    'Kurang relevan',
                    'Tidak relevan'
                ]),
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
                'pilihan_jawaban' => json_encode([
                    'Sangat puas',
                    'Puas',
                    'Cukup puas',
                    'Kurang puas'
                ]),
                'is_wajib' => true,
            ],
        ];

        foreach ($pertanyaanList as $p) {
            Pertanyaan::firstOrCreate(
                [
                    'instrumen_id' => $instrumen->id,
                    'urutan' => $p['urutan'],
                ],
                $p
            );
        }

        // 3. Periode Tracer Aktif
        $periode = PeriodeTracer::where('status', 'Aktif')->first();
        if (!$periode) {
            $periode = PeriodeTracer::firstOrCreate(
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
    }
}
