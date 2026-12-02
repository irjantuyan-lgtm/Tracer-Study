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

class DashboardProgressTest extends TestCase
{
    use RefreshDatabase;

    public function test_dashboard_counts_submissions_only_for_the_latest_open_period_per_program(): void
    {
        $this->travelTo('2026-12-02');

        $superadminRole = Role::create(['nama_role' => 'Superadmin']);
        $admin = User::create([
            'username' => 'admin@example.test',
            'email' => 'admin@example.test',
            'password' => 'secure-password',
            'role_id' => $superadminRole->id,
            'is_active' => true,
        ]);
        $alumniRole = Role::create(['nama_role' => 'Alumni']);
        $firstProgram = $this->createProgram('IF', 'Informatika');
        $secondProgram = $this->createProgram('SI', 'Sistem Informasi');
        $thirdProgram = $this->createProgram('TI', 'Teknik Industri');
        $oldPeriod = $this->createPeriod($firstProgram, 'Periode lama', '2026-01-01');
        $latestPeriod = $this->createPeriod($firstProgram, 'Periode terbaru', '2026-06-01');
        $secondProgramPeriod = $this->createPeriod($secondProgram, 'Periode SI', '2026-03-01');

        $firstAlumni = $this->createAlumni($alumniRole, $firstProgram, 'IF-001');
        $secondAlumni = $this->createAlumni($alumniRole, $firstProgram, 'IF-002');
        $thirdAlumni = $this->createAlumni($alumniRole, $secondProgram, 'SI-001');
        $this->createAlumni($alumniRole, $thirdProgram, 'TI-001');

        $this->createResponse($oldPeriod, $secondAlumni);
        $this->createResponse($latestPeriod, $firstAlumni);
        $this->createResponse($secondProgramPeriod, $thirdAlumni);

        $this->actingAs($admin)
            ->getJson('/api/dashboard/statistik')
            ->assertOk()
            ->assertJsonPath('data.statistik_partisipasi.total_alumni', 4)
            ->assertJsonPath('data.statistik_partisipasi.total_peserta_periode', 3)
            ->assertJsonPath('data.statistik_partisipasi.sudah_mengisi', 2)
            ->assertJsonPath('data.statistik_partisipasi.belum_mengisi', 1)
            ->assertJsonPath('data.statistik_partisipasi.persentase_selesai', 66.7);
    }

    public function test_dashboard_shows_registered_alumni_when_there_is_no_open_period(): void
    {
        $this->travelTo('2026-12-02');

        $superadminRole = Role::create(['nama_role' => 'Superadmin']);
        $admin = User::create([
            'username' => 'admin@example.test',
            'email' => 'admin@example.test',
            'password' => 'secure-password',
            'role_id' => $superadminRole->id,
            'is_active' => true,
        ]);
        $alumniRole = Role::create(['nama_role' => 'Alumni']);
        $program = $this->createProgram('IF', 'Informatika');
        $instrument = InstrumenTemplate::create([
            'nama_template' => 'Tracer Study 2024–2025',
            'tipe_pemilik' => 'Snapshot',
            'prodi_id' => $program->id,
        ]);
        PeriodeTracer::create([
            'prodi_id' => $program->id,
            'nama_periode' => 'Tracer Study 2024–2025',
            'tahun_periode' => 2024,
            'instrumen_snapshot_id' => $instrument->id,
            'tanggal_mulai' => '2024-01-01',
            'tanggal_selesai' => '2025-12-31',
            'status' => 'Aktif',
        ]);
        $this->createAlumni($alumniRole, $program, 'IF-001');
        $this->createAlumni($alumniRole, $program, 'IF-002');

        $this->actingAs($admin)
            ->getJson('/api/dashboard/statistik')
            ->assertOk()
            ->assertJsonPath('data.periode_aktif', 'Tidak ada periode aktif')
            ->assertJsonPath('data.statistik_partisipasi.total_alumni', 2)
            ->assertJsonPath('data.statistik_partisipasi.total_peserta_periode', 0)
            ->assertJsonPath('data.statistik_partisipasi.sudah_mengisi', 0)
            ->assertJsonPath('data.statistik_partisipasi.belum_mengisi', 0)
            ->assertJsonPath('data.statistik_partisipasi.persentase_selesai', 0);
    }

    private function createProgram(string $code, string $name): ProgramStudi
    {
        return ProgramStudi::create([
            'kode_prodi' => $code,
            'nama_prodi' => $name,
            'jenjang' => 'S1',
        ]);
    }

    private function createPeriod(ProgramStudi $program, string $name, string $startDate): PeriodeTracer
    {
        $instrument = InstrumenTemplate::create([
            'nama_template' => $name,
            'tipe_pemilik' => 'Snapshot',
            'prodi_id' => $program->id,
        ]);

        return PeriodeTracer::create([
            'prodi_id' => $program->id,
            'nama_periode' => $name,
            'tahun_periode' => 2026,
            'instrumen_snapshot_id' => $instrument->id,
            'tanggal_mulai' => $startDate,
            'tanggal_selesai' => '2026-12-31',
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

    private function createResponse(PeriodeTracer $period, Alumni $alumni): void
    {
        Respons::create([
            'periode_id' => $period->id,
            'alumni_id' => $alumni->id,
            'status_pengisian' => 'Terkirim',
        ]);
    }
}
