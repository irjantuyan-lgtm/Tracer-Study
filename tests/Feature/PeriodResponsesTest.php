<?php

namespace Tests\Feature;

use App\Models\Alumni;
use App\Models\InstrumenTemplate;
use App\Models\JawabanDetail;
use App\Models\PeriodeTracer;
use App\Models\Pertanyaan;
use App\Models\ProgramStudi;
use App\Models\Respons;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PeriodResponsesTest extends TestCase
{
    use RefreshDatabase;

    public function test_superadmin_can_view_submitted_answers_for_a_period(): void
    {
        $admin = $this->createUser('Superadmin', 'superadmin@example.test');
        $program = $this->createProgram('IF', 'Informatika');
        $period = $this->createPeriod($program);
        $question = Pertanyaan::create([
            'instrumen_id' => $period->instrumen_snapshot_id,
            'teks_pertanyaan' => 'Apa pekerjaan Anda?',
            'tipe_jawaban' => 'isian_singkat',
            'is_wajib' => true,
            'urutan' => 1,
        ]);
        $alumni = $this->createAlumni($program, 'TEST-001', 'Alumni Informatika');
        $submitted = $this->createResponse($period, $alumni, 'Terkirim');
        JawabanDetail::create([
            'respons_id' => $submitted->id,
            'pertanyaan_id' => $question->id,
            'teks_jawaban' => 'Software engineer',
        ]);
        $draftAlumni = $this->createAlumni($program, 'TEST-002', 'Alumni Draft');
        $this->createResponse($period, $draftAlumni, 'Draft');

        $this->actingAs($admin)
            ->getJson("/api/periode/{$period->id}/respons")
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.alumni.nama_lengkap', 'Alumni Informatika')
            ->assertJsonPath('data.0.alumni.nim', 'TEST-001')
            ->assertJsonPath('data.0.jawaban_details.0.pertanyaan.teks_pertanyaan', 'Apa pekerjaan Anda?')
            ->assertJsonPath('data.0.jawaban_details.0.teks_jawaban', 'Software engineer');
    }

    public function test_admin_prodi_cannot_view_responses_from_another_program(): void
    {
        $ownProgram = $this->createProgram('IF', 'Informatika');
        $otherProgram = $this->createProgram('SI', 'Sistem Informasi');
        $admin = $this->createUser('Admin Prodi', 'admin-prodi@example.test', $ownProgram->id);
        $ownPeriod = $this->createPeriod($ownProgram);
        $otherPeriod = $this->createPeriod($otherProgram);
        $ownAlumni = $this->createAlumni($ownProgram, 'OWN-001', 'Alumni Prodi Sendiri');
        $this->createResponse($ownPeriod, $ownAlumni, 'Terkirim');

        $this->actingAs($admin)
            ->getJson("/api/periode/{$ownPeriod->id}/respons")
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.alumni.nama_lengkap', 'Alumni Prodi Sendiri');

        $this->actingAs($admin)
            ->getJson("/api/periode/{$otherPeriod->id}/respons")
            ->assertNotFound()
            ->assertJsonPath('message', 'Periode tidak ditemukan');
    }

    private function createUser(string $roleName, string $email, ?int $programId = null): User
    {
        $role = Role::create(['nama_role' => $roleName]);

        return User::create([
            'username' => $email,
            'email' => $email,
            'password' => 'secure-password',
            'role_id' => $role->id,
            'prodi_id' => $programId,
            'is_active' => true,
        ]);
    }

    private function createProgram(string $code, string $name): ProgramStudi
    {
        return ProgramStudi::create([
            'kode_prodi' => $code,
            'nama_prodi' => $name,
            'jenjang' => 'S1',
        ]);
    }

    private function createPeriod(ProgramStudi $program): PeriodeTracer
    {
        $instrument = InstrumenTemplate::create([
            'nama_template' => 'Instrumen '.$program->kode_prodi,
            'tipe_pemilik' => 'Snapshot',
            'prodi_id' => $program->id,
        ]);

        return PeriodeTracer::create([
            'prodi_id' => $program->id,
            'nama_periode' => 'Periode '.$program->kode_prodi,
            'tahun_periode' => 2026,
            'instrumen_snapshot_id' => $instrument->id,
            'tanggal_mulai' => '2026-01-01',
            'tanggal_selesai' => '2026-12-31',
            'status' => 'Draft',
        ]);
    }

    private function createAlumni(ProgramStudi $program, string $nim, string $name): Alumni
    {
        $user = $this->createUser('Alumni', $nim.'@example.test');

        return Alumni::create([
            'user_id' => $user->id,
            'prodi_id' => $program->id,
            'nim' => $nim,
            'nama_lengkap' => $name,
            'tahun_lulus' => 2025,
        ]);
    }

    private function createResponse(PeriodeTracer $period, Alumni $alumni, string $status): Respons
    {
        return Respons::create([
            'periode_id' => $period->id,
            'alumni_id' => $alumni->id,
            'status_pengisian' => $status,
            'waktu_kirim' => $status === 'Terkirim' ? now() : null,
        ]);
    }
}
