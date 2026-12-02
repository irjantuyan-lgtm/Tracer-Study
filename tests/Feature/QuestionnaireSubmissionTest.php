<?php

namespace Tests\Feature;

use App\Models\Alumni;
use App\Models\InstrumenTemplate;
use App\Models\JawabanDetail;
use App\Models\PeriodeTracer;
use App\Models\PermohonanRevisi;
use App\Models\Pertanyaan;
use App\Models\ProgramStudi;
use App\Models\Respons;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class QuestionnaireSubmissionTest extends TestCase
{
    use RefreshDatabase;

    public function test_get_questions_does_not_create_a_period_or_questions(): void
    {
        $alumni = $this->createAlumni();

        $this->actingAs($alumni['user'])
            ->getJson('/api/alumni/kuesioner/soal')
            ->assertNotFound();

        $this->assertDatabaseCount('periode_tracer', 0);
        $this->assertDatabaseCount('instrumen_template', 0);
        $this->assertDatabaseCount('pertanyaan', 0);
    }

    public function test_questionnaire_is_not_available_before_the_active_period_starts(): void
    {
        $alumni = $this->createAlumni(true);
        $alumni['period']->update(['tanggal_mulai' => '2025-06-16']);

        $this->actingAs($alumni['user'])
            ->getJson('/api/alumni/kuesioner/status')
            ->assertOk()
            ->assertJsonPath('periode', null)
            ->assertJsonPath('sudah_mengisi', false);

        $this->actingAs($alumni['user'])
            ->getJson('/api/alumni/kuesioner/soal')
            ->assertNotFound();
    }

    public function test_submission_requires_every_required_question(): void
    {
        $alumni = $this->createAlumni(true);
        $question = $alumni['questions'][0];

        $this->actingAs($alumni['user'])
            ->postJson('/api/alumni/kuesioner/submit', [
                'jawaban' => [[
                    'pertanyaan_id' => $question->id,
                    'teks_jawaban' => 'Jawaban satu',
                ]],
            ])
            ->assertUnprocessable()
            ->assertJsonPath('message', 'Semua pertanyaan wajib harus dijawab sebelum dikirim.');

        $this->assertDatabaseCount('respons', 0);
    }

    public function test_submission_rejects_questions_from_another_instrument(): void
    {
        $alumni = $this->createAlumni(true);
        $otherInstrument = InstrumenTemplate::create([
            'nama_template' => 'Instrumen prodi lain',
            'tipe_pemilik' => 'Snapshot',
            'prodi_id' => $alumni['prodi']->id,
        ]);
        $foreignQuestion = Pertanyaan::create([
            'instrumen_id' => $otherInstrument->id,
            'teks_pertanyaan' => 'Pertanyaan yang tidak termasuk periode',
            'tipe_jawaban' => 'isian_singkat',
            'is_wajib' => true,
            'urutan' => 3,
        ]);

        $this->actingAs($alumni['user'])
            ->postJson('/api/alumni/kuesioner/submit', [
                'jawaban' => [
                    ['pertanyaan_id' => $alumni['questions'][0]->id, 'teks_jawaban' => 'Satu'],
                    ['pertanyaan_id' => $alumni['questions'][1]->id, 'teks_jawaban' => 'Dua'],
                    ['pertanyaan_id' => $foreignQuestion->id, 'teks_jawaban' => 'Lain'],
                ],
            ])
            ->assertUnprocessable()
            ->assertJsonPath('message', 'Ada jawaban yang tidak cocok dengan pertanyaan periode aktif.');

        $this->assertDatabaseCount('respons', 0);
    }

    public function test_submitted_questionnaire_cannot_be_overwritten_without_approved_revision(): void
    {
        $alumni = $this->createAlumni(true);
        $respons = Respons::create([
            'periode_id' => $alumni['period']->id,
            'alumni_id' => $alumni['profile']->id,
            'status_pengisian' => 'Terkirim',
            'waktu_kirim' => now(),
        ]);
        $jawabanLama = 'Jawaban lama';
        JawabanDetail::create([
            'respons_id' => $respons->id,
            'pertanyaan_id' => $alumni['questions'][0]->id,
            'teks_jawaban' => $jawabanLama,
        ]);

        $this->actingAs($alumni['user'])
            ->postJson('/api/alumni/kuesioner/submit', [
                'jawaban' => [
                    ['pertanyaan_id' => $alumni['questions'][0]->id, 'teks_jawaban' => 'Ubah'],
                    ['pertanyaan_id' => $alumni['questions'][1]->id, 'teks_jawaban' => 'Ubah'],
                ],
            ])
            ->assertStatus(409);

        $this->assertDatabaseHas('jawaban_detail', [
            'respons_id' => $respons->id,
            'pertanyaan_id' => $alumni['questions'][0]->id,
            'teks_jawaban' => $jawabanLama,
        ]);
    }

    public function test_revision_request_uses_the_alumnis_program_active_period(): void
    {
        $alumni = $this->createAlumni();
        $otherProgram = ProgramStudi::create([
            'kode_prodi' => 'OTHER',
            'nama_prodi' => 'Prodi Lain',
            'jenjang' => 'S1',
        ]);
        $otherInstrument = InstrumenTemplate::create([
            'nama_template' => 'Instrumen Prodi Lain',
            'tipe_pemilik' => 'Snapshot',
            'prodi_id' => $otherProgram->id,
        ]);
        PeriodeTracer::create([
            'prodi_id' => $otherProgram->id,
            'nama_periode' => 'Periode Prodi Lain',
            'tahun_periode' => 2025,
            'instrumen_snapshot_id' => $otherInstrument->id,
            'tanggal_mulai' => '2025-01-01',
            'tanggal_selesai' => '2025-12-31',
            'status' => 'Aktif',
        ]);
        $ownInstrument = InstrumenTemplate::create([
            'nama_template' => 'Instrumen Prodi Alumni',
            'tipe_pemilik' => 'Snapshot',
            'prodi_id' => $alumni['prodi']->id,
        ]);
        $ownPeriod = PeriodeTracer::create([
            'prodi_id' => $alumni['prodi']->id,
            'nama_periode' => 'Periode Prodi Alumni',
            'tahun_periode' => 2025,
            'instrumen_snapshot_id' => $ownInstrument->id,
            'tanggal_mulai' => '2025-01-01',
            'tanggal_selesai' => '2025-12-31',
            'status' => 'Aktif',
        ]);
        $respons = Respons::create([
            'periode_id' => $ownPeriod->id,
            'alumni_id' => $alumni['profile']->id,
            'status_pengisian' => 'Terkirim',
            'waktu_kirim' => now(),
        ]);

        $this->actingAs($alumni['user'])
            ->postJson('/api/alumni/kuesioner/ajukan-revisi', [
                'alasan_perubahan' => 'Perlu memperbaiki jawaban pekerjaan.',
            ])
            ->assertCreated()
            ->assertJsonPath('data.respons_id', $respons->id);

        $this->assertSame(1, PermohonanRevisi::query()->where('respons_id', $respons->id)->count());
    }

    public function test_complete_answers_create_a_submitted_response(): void
    {
        $alumni = $this->createAlumni(true);

        $this->actingAs($alumni['user'])
            ->postJson('/api/alumni/kuesioner/submit', [
                'jawaban' => [
                    ['pertanyaan_id' => $alumni['questions'][0]->id, 'teks_jawaban' => 'Satu'],
                    ['pertanyaan_id' => $alumni['questions'][1]->id, 'teks_jawaban' => 'Dua'],
                ],
            ])
            ->assertOk()
            ->assertJsonPath('status', 'success');

        $this->assertDatabaseHas('respons', [
            'periode_id' => $alumni['period']->id,
            'alumni_id' => $alumni['profile']->id,
            'status_pengisian' => 'Terkirim',
        ]);
        $this->assertDatabaseCount('jawaban_detail', 2);
    }

    /** @return array{user: User, profile: Alumni, prodi: ProgramStudi, period: ?PeriodeTracer, questions: array<int, Pertanyaan>} */
    private function createAlumni(bool $withActivePeriod = false): array
    {
        $this->travelTo('2025-06-15');

        $role = Role::create(['nama_role' => 'Alumni']);
        $prodi = ProgramStudi::create([
            'kode_prodi' => 'TEST',
            'nama_prodi' => 'Prodi Test',
            'jenjang' => 'S1',
        ]);
        $user = User::create([
            'username' => 'alumni@example.test',
            'email' => 'alumni@example.test',
            'password' => 'old-password',
            'role_id' => $role->id,
            'is_active' => true,
        ]);
        $profile = Alumni::create([
            'user_id' => $user->id,
            'prodi_id' => $prodi->id,
            'nim' => 'TEST-001',
            'nama_lengkap' => 'Alumni Test',
            'tahun_lulus' => 2024,
        ]);

        $period = null;
        $questions = [];

        if ($withActivePeriod) {
            $instrument = InstrumenTemplate::create([
                'nama_template' => 'Instrumen Test',
                'tipe_pemilik' => 'Snapshot',
                'prodi_id' => $prodi->id,
            ]);
            $period = PeriodeTracer::create([
                'prodi_id' => $prodi->id,
                'nama_periode' => 'Periode Test',
                'tahun_periode' => 2025,
                'instrumen_snapshot_id' => $instrument->id,
                'tanggal_mulai' => '2025-01-01',
                'tanggal_selesai' => '2025-12-31',
                'status' => 'Aktif',
            ]);

            foreach ([1, 2] as $position) {
                $questions[] = Pertanyaan::create([
                    'instrumen_id' => $instrument->id,
                    'teks_pertanyaan' => "Pertanyaan wajib {$position}",
                    'tipe_jawaban' => 'isian_singkat',
                    'is_wajib' => true,
                    'urutan' => $position,
                ]);
            }
        }

        return compact('user', 'profile', 'prodi', 'period', 'questions');
    }
}
