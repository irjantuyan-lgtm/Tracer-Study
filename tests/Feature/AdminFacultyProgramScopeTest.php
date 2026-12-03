<?php

namespace Tests\Feature;

use App\Models\Alumni;
use App\Models\Dosen;
use App\Models\InstrumenTemplate;
use App\Models\PeriodeTracer;
use App\Models\ProgramStudi;
use App\Models\Respons;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminFacultyProgramScopeTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_fakultas_can_assign_existing_programs_and_cannot_change_master_programs(): void
    {
        $admin = $this->createUser('Admin Fakultas', 'faculty@example.test');
        $firstProgram = $this->createProgram('IF', 'Informatika');
        $secondProgram = $this->createProgram('SI', 'Sistem Informasi');

        $this->actingAs($admin)
            ->getJson('/api/admin-fakultas/program-studi')
            ->assertOk()
            ->assertJsonCount(2, 'data.available')
            ->assertJsonCount(0, 'data.assigned');

        $this->actingAs($admin)
            ->postJson('/api/admin-fakultas/program-studi', [
                'prodi_ids' => [$firstProgram->id],
            ])
            ->assertOk()
            ->assertJsonPath('data.0.id', $firstProgram->id);

        $this->assertDatabaseHas('admin_fakultas_program_studi', [
            'user_id' => $admin->id,
            'prodi_id' => $firstProgram->id,
        ]);

        $this->actingAs($admin)
            ->getJson('/api/program-studi')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $firstProgram->id);

        $this->actingAs($admin)
            ->postJson('/api/admin-fakultas/program-studi', [
                'prodi_ids' => [999999],
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('prodi_ids.0');

        $this->actingAs($admin)
            ->postJson('/api/program-studi', [
                'kode_prodi' => 'TI',
                'nama_prodi' => 'Teknologi Informasi',
                'jenjang' => 'S1',
            ])
            ->assertForbidden();

        $this->actingAs($admin)
            ->deleteJson("/api/admin-fakultas/program-studi/{$firstProgram->id}")
            ->assertOk();

        $this->assertDatabaseMissing('admin_fakultas_program_studi', [
            'user_id' => $admin->id,
            'prodi_id' => $firstProgram->id,
        ]);

        $this->assertModelExists($secondProgram);
    }

    public function test_superadmin_can_create_master_programs(): void
    {
        $superadmin = $this->createUser('Superadmin', 'superadmin@example.test');

        $this->actingAs($superadmin)
            ->postJson('/api/program-studi', [
                'kode_prodi' => 'TI',
                'nama_prodi' => 'Teknologi Informasi',
                'jenjang' => 'S1',
            ])
            ->assertCreated()
            ->assertJsonPath('data.nama_prodi', 'Teknologi Informasi');

        $this->assertDatabaseHas('program_studi', [
            'kode_prodi' => 'TI',
            'nama_prodi' => 'Teknologi Informasi',
        ]);
    }

    public function test_admin_fakultas_data_endpoints_only_return_assigned_program_data(): void
    {
        $admin = $this->createUser('Admin Fakultas', 'faculty@example.test');
        $assignedProgram = $this->createProgram('IF', 'Informatika');
        $unassignedProgram = $this->createProgram('SI', 'Sistem Informasi');
        $admin->programStudiDikelola()->attach($assignedProgram->id);

        $assignedAlumni = $this->createAlumni($assignedProgram, 'IF-001');
        $unassignedAlumni = $this->createAlumni($unassignedProgram, 'SI-001');
        $assignedLecturer = $this->createLecturer($assignedProgram, '123456');
        $unassignedLecturer = $this->createLecturer($unassignedProgram, '654321');
        $assignedPeriod = $this->createPeriod($assignedProgram, 'Periode Informatika');
        $unassignedPeriod = $this->createPeriod($unassignedProgram, 'Periode Sistem Informasi');
        $this->createResponse($assignedPeriod, $assignedAlumni);
        $this->createResponse($unassignedPeriod, $unassignedAlumni);

        $this->actingAs($admin)
            ->getJson('/api/alumni')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $assignedAlumni->id);

        $this->actingAs($admin)
            ->getJson('/api/alumni/'.$unassignedAlumni->id)
            ->assertNotFound();

        $this->actingAs($admin)
            ->getJson('/api/program-studi/'.$unassignedProgram->id)
            ->assertNotFound();

        $this->actingAs($admin)
            ->getJson('/api/dosen')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $assignedLecturer->id);

        $this->actingAs($admin)
            ->getJson('/api/periode')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $assignedPeriod->id);

        $this->actingAs($admin)
            ->getJson('/api/periode/'.$unassignedPeriod->id)
            ->assertNotFound();

        $this->actingAs($admin)
            ->getJson('/api/kuesioner/'.$unassignedPeriod->instrumen_snapshot_id.'/pertanyaan')
            ->assertForbidden();

        $this->actingAs($admin)
            ->getJson('/api/periode/'.$unassignedPeriod->id.'/respons')
            ->assertNotFound()
            ->assertJsonPath('message', 'Periode tidak ditemukan');

        $this->actingAs($admin)
            ->getJson('/api/laporan/progres')
            ->assertOk()
            ->assertJsonCount(1, 'data.per_prodi')
            ->assertJsonPath('data.per_prodi.0.prodi_id', $assignedProgram->id)
            ->assertJsonPath('data.statistik_partisipasi.total_alumni', 1);

        $this->actingAs($admin)
            ->getJson('/api/laporan/progres?prodi_id='.$unassignedProgram->id)
            ->assertNotFound();

        $this->actingAs($admin)
            ->getJson('/api/dashboard/statistik')
            ->assertOk()
            ->assertJsonPath('data.statistik_partisipasi.total_alumni', 1);
    }

    public function test_admin_fakultas_can_create_admin_prodi_only_for_assigned_programs(): void
    {
        $admin = $this->createUser('Admin Fakultas', 'faculty@example.test');
        $assignedProgram = $this->createProgram('IF', 'Informatika');
        $unassignedProgram = $this->createProgram('SI', 'Sistem Informasi');
        $admin->programStudiDikelola()->attach($assignedProgram->id);
        $adminProdiRole = Role::firstOrCreate(['nama_role' => 'Admin Prodi']);
        $this->createUser('Admin Prodi', 'existing-si@example.test', $unassignedProgram->id);

        $this->actingAs($admin)
            ->postJson('/api/users', [
                'username' => 'admin-if@example.test',
                'password' => 'secure-password',
                'role_id' => $adminProdiRole->id,
                'prodi_id' => $assignedProgram->id,
            ])
            ->assertCreated()
            ->assertJsonPath('data.prodi_id', $assignedProgram->id);

        $this->actingAs($admin)
            ->getJson('/api/users')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.username', 'admin-if@example.test');

        $this->actingAs($admin)
            ->postJson('/api/users', [
                'username' => 'admin-si@example.test',
                'password' => 'secure-password',
                'role_id' => $adminProdiRole->id,
                'prodi_id' => $unassignedProgram->id,
            ])
            ->assertForbidden()
            ->assertJsonPath('message', 'Anda hanya dapat membuat Admin Prodi untuk program studi dalam cakupan Anda.');

        $this->assertDatabaseMissing('users', ['username' => 'admin-si@example.test']);
    }

    public function test_admin_prodi_can_only_view_its_program_and_cannot_change_master_programs(): void
    {
        $ownProgram = $this->createProgram('IF', 'Informatika');
        $otherProgram = $this->createProgram('SI', 'Sistem Informasi');
        $admin = $this->createUser('Admin Prodi', 'admin-if@example.test', $ownProgram->id);

        $this->actingAs($admin)
            ->getJson('/api/program-studi')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $ownProgram->id);

        $this->actingAs($admin)
            ->postJson('/api/program-studi', [
                'kode_prodi' => 'TI',
                'nama_prodi' => 'Teknologi Informasi',
                'jenjang' => 'S1',
            ])
            ->assertForbidden();

        $this->actingAs($admin)
            ->postJson('/api/admin-fakultas/program-studi', [
                'prodi_ids' => [$otherProgram->id],
            ])
            ->assertForbidden();
    }

    private function createUser(string $roleName, string $email, ?int $programId = null): User
    {
        $role = Role::firstOrCreate(['nama_role' => $roleName]);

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

    private function createAlumni(ProgramStudi $program, string $nim): Alumni
    {
        $user = $this->createUser('Alumni', $nim.'@example.test', $program->id);

        return Alumni::create([
            'user_id' => $user->id,
            'prodi_id' => $program->id,
            'nim' => $nim,
            'nama_lengkap' => 'Alumni '.$nim,
            'tahun_lulus' => 2025,
        ]);
    }

    private function createLecturer(ProgramStudi $program, string $nidn): Dosen
    {
        return Dosen::create([
            'prodi_id' => $program->id,
            'nidn' => $nidn,
            'nama_lengkap' => 'Dosen '.$nidn,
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
            'tahun_periode' => 2026,
            'instrumen_snapshot_id' => $instrument->id,
            'tanggal_mulai' => today()->toDateString(),
            'tanggal_selesai' => today()->addDay()->toDateString(),
            'status' => 'Aktif',
        ]);
    }

    private function createResponse(PeriodeTracer $period, Alumni $alumni): Respons
    {
        return Respons::create([
            'periode_id' => $period->id,
            'alumni_id' => $alumni->id,
            'status_pengisian' => 'Terkirim',
            'waktu_kirim' => now(),
        ]);
    }
}
