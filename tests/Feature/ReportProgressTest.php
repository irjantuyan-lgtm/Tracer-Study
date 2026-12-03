<?php

namespace Tests\Feature;

use App\Models\Alumni;
use App\Models\InstrumenTemplate;
use App\Models\PeriodeTracer;
use App\Models\ProgramStudi;
use App\Models\Respons;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ReportProgressTest extends TestCase
{
    use RefreshDatabase;

    public function test_report_counts_submitted_responses_for_the_selected_period_and_program(): void
    {
        $adminRole = Role::create(['nama_role' => 'Admin Fakultas']);
        $admin = User::create([
            'username' => 'admin@example.test',
            'email' => 'admin@example.test',
            'password' => 'secure-password',
            'role_id' => $adminRole->id,
            'is_active' => true,
        ]);
        $alumniRole = Role::create(['nama_role' => 'Alumni']);
        $program = $this->createProgram('IF', 'Informatika');
        $otherProgram = $this->createProgram('SI', 'Sistem Informasi');
        $admin->programStudiDikelola()->attach($program->id);
        $period = $this->createPeriod($program, 'Periode Informatika');
        $otherPeriod = $this->createPeriod($otherProgram, 'Periode Sistem Informasi');

        $submitted = $this->createAlumni($alumniRole, $program, 'IF-001');
        $draft = $this->createAlumni($alumniRole, $program, 'IF-002');
        $otherProgramAlumni = $this->createAlumni($alumniRole, $otherProgram, 'SI-001');
        $this->createResponse($period, $submitted, 'Terkirim');
        $this->createResponse($period, $draft, 'Draft');
        $this->createResponse($otherPeriod, $otherProgramAlumni, 'Terkirim');

        $this->actingAs($admin)->getJson(
            "/api/laporan/progres?periode_id={$period->id}&prodi_id={$program->id}",
        )->assertOk()
            ->assertJsonPath('data.periode_aktif', 'Periode Informatika')
            ->assertJsonPath('data.program_studi', 'Informatika')
            ->assertJsonPath('data.statistik_partisipasi.total_alumni', 2)
            ->assertJsonPath('data.statistik_partisipasi.sudah_mengisi', 1)
            ->assertJsonPath('data.statistik_partisipasi.belum_mengisi', 1)
            ->assertJsonPath('data.per_prodi.0.persentase_selesai', 50);
    }

    private function createProgram(string $code, string $name): ProgramStudi
    {
        return ProgramStudi::create([
            'kode_prodi' => $code,
            'nama_prodi' => $name,
            'jenjang' => 'S1',
        ]);
    }

    private function createPeriod(ProgramStudi $program, string $name): PeriodeTracer
    {
        $instrument = InstrumenTemplate::create([
            'nama_template' => $name,
            'tipe_pemilik' => 'Snapshot',
            'prodi_id' => $program->id,
        ]);

        return PeriodeTracer::create([
            'prodi_id' => $program->id,
            'nama_periode' => $name,
            'tahun_periode' => 2025,
            'instrumen_snapshot_id' => $instrument->id,
            'tanggal_mulai' => '2025-01-01',
            'tanggal_selesai' => '2025-12-31',
            'status' => 'Aktif',
        ]);
    }

    private function createAlumni(Role $role, ProgramStudi $program, string $nim): Alumni
    {
        $user = User::create([
            'username' => "{$nim}@example.test",
            'email' => "{$nim}@example.test",
            'password' => 'secure-password',
            'role_id' => $role->id,
            'prodi_id' => $program->id,
            'is_active' => true,
        ]);

        return Alumni::create([
            'user_id' => $user->id,
            'prodi_id' => $program->id,
            'nim' => $nim,
            'nama_lengkap' => "Alumni {$nim}",
            'tahun_lulus' => 2024,
        ]);
    }

    private function createResponse(PeriodeTracer $period, Alumni $alumni, string $status): void
    {
        Respons::create([
            'periode_id' => $period->id,
            'alumni_id' => $alumni->id,
            'status_pengisian' => $status,
        ]);
    }
}
