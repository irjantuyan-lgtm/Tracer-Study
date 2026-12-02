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

class AlumniHistoryTest extends TestCase
{
    use RefreshDatabase;

    public function test_history_returns_only_the_authenticated_alumnis_saved_responses(): void
    {
        $role = Role::create(['nama_role' => 'Alumni']);
        $program = ProgramStudi::create([
            'kode_prodi' => 'IF',
            'nama_prodi' => 'Informatika',
            'jenjang' => 'S1',
        ]);
        $alumniUser = $this->createUser($role, 'alumni@example.test');
        $otherUser = $this->createUser($role, 'other@example.test');
        $alumni = $this->createAlumni($alumniUser, $program, 'IF-001');
        $otherAlumni = $this->createAlumni($otherUser, $program, 'IF-002');
        $instrument = InstrumenTemplate::create([
            'nama_template' => 'Instrumen tracer',
            'tipe_pemilik' => 'Snapshot',
            'prodi_id' => $program->id,
        ]);
        $period = PeriodeTracer::create([
            'prodi_id' => $program->id,
            'nama_periode' => 'Periode tracer',
            'tahun_periode' => 2025,
            'instrumen_snapshot_id' => $instrument->id,
            'tanggal_mulai' => '2025-01-01',
            'tanggal_selesai' => '2025-12-31',
            'status' => 'Ditutup',
        ]);
        $question = Pertanyaan::create([
            'instrumen_id' => $instrument->id,
            'teks_pertanyaan' => 'Bagaimana pekerjaan Anda?',
            'tipe_jawaban' => 'isian_singkat',
            'is_wajib' => true,
            'urutan' => 1,
        ]);
        $response = $this->createResponse($period, $alumni);
        $this->createResponse($period, $otherAlumni);
        JawabanDetail::create([
            'respons_id' => $response->id,
            'pertanyaan_id' => $question->id,
            'teks_jawaban' => 'Bekerja sebagai developer',
        ]);

        $this->actingAs($alumniUser)
            ->getJson('/api/alumni/kuesioner/riwayat')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $response->id)
            ->assertJsonPath('data.0.periode.id', $period->id)
            ->assertJsonPath('data.0.jawaban_details.0.teks_jawaban', 'Bekerja sebagai developer');
    }

    private function createUser(Role $role, string $email): User
    {
        return User::create([
            'username' => $email,
            'email' => $email,
            'password' => 'secure-password',
            'role_id' => $role->id,
            'is_active' => true,
        ]);
    }

    private function createAlumni(User $user, ProgramStudi $program, string $nim): Alumni
    {
        return Alumni::create([
            'user_id' => $user->id,
            'prodi_id' => $program->id,
            'nim' => $nim,
            'nama_lengkap' => "Alumni {$nim}",
            'tahun_lulus' => 2024,
        ]);
    }

    private function createResponse(PeriodeTracer $period, Alumni $alumni): Respons
    {
        return Respons::create([
            'periode_id' => $period->id,
            'alumni_id' => $alumni->id,
            'status_pengisian' => 'Terkirim',
        ]);
    }
}
