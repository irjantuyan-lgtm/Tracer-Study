<?php

namespace Tests\Feature;

use App\Models\Alumni;
use App\Models\ProgramStudi;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class UserManagementAuthorizationTest extends TestCase
{
    use RefreshDatabase;

    public function test_superadmin_cannot_create_another_superadmin(): void
    {
        $superadmin = $this->createUser('Superadmin', 'superadmin@example.test');
        $superadminRole = Role::where('nama_role', 'Superadmin')->firstOrFail();

        $this->actingAs($superadmin)
            ->postJson('/api/users', [
                'username' => 'new-superadmin@example.test',
                'email' => 'new-superadmin@example.test',
                'password' => 'secure-password',
                'role_id' => $superadminRole->id,
            ])
            ->assertForbidden()
            ->assertJsonPath('message', 'Anda tidak berhak membuat akun dengan role tersebut.');

        $this->assertDatabaseMissing('users', ['username' => 'new-superadmin@example.test']);
    }

    public function test_superadmin_can_assign_a_program_to_a_new_admin_prodi(): void
    {
        $superadmin = $this->createUser('Superadmin', 'superadmin@example.test');
        $program = $this->createProgram('IF', 'Informatika');
        $adminProdiRole = Role::create(['nama_role' => 'Admin Prodi']);

        $this->actingAs($superadmin)
            ->postJson('/api/users', [
                'username' => 'admin-if@example.test',
                'email' => 'admin-if@example.test',
                'password' => 'secure-password',
                'role_id' => $adminProdiRole->id,
                'prodi_id' => $program->id,
            ])
            ->assertCreated()
            ->assertJsonPath('data.prodi_id', $program->id)
            ->assertJsonPath('data.program_studi.nama_prodi', 'Informatika');

        $this->assertDatabaseHas('users', [
            'username' => 'admin-if@example.test',
            'role_id' => $adminProdiRole->id,
            'prodi_id' => $program->id,
        ]);
    }

    public function test_admin_fakultas_can_create_only_admin_prodi_accounts(): void
    {
        $adminFakultas = $this->createUser('Admin Fakultas', 'faculty@example.test');
        $program = $this->createProgram('IF', 'Informatika');
        $adminFakultas->programStudiDikelola()->attach($program->id);
        $adminProdiRole = Role::create(['nama_role' => 'Admin Prodi']);
        $adminFakultasRole = Role::where('nama_role', 'Admin Fakultas')->firstOrFail();

        $this->actingAs($adminFakultas)
            ->postJson('/api/users', [
                'username' => 'admin-if@example.test',
                'password' => 'secure-password',
                'role_id' => $adminProdiRole->id,
                'prodi_id' => $program->id,
            ])
            ->assertCreated();

        $this->actingAs($adminFakultas)
            ->postJson('/api/users', [
                'username' => 'another-faculty@example.test',
                'password' => 'secure-password',
                'role_id' => $adminFakultasRole->id,
            ])
            ->assertForbidden();

        $this->assertDatabaseMissing('users', ['username' => 'another-faculty@example.test']);
    }

    public function test_admin_prodi_role_requires_a_program_assignment(): void
    {
        $superadmin = $this->createUser('Superadmin', 'superadmin@example.test');
        $adminProdiRole = Role::create(['nama_role' => 'Admin Prodi']);

        $this->actingAs($superadmin)
            ->postJson('/api/users', [
                'username' => 'admin-if@example.test',
                'password' => 'secure-password',
                'role_id' => $adminProdiRole->id,
            ])
            ->assertUnprocessable()
            ->assertJsonPath('errors.prodi_id.0', 'Pilih program studi untuk akun Admin Prodi.');
    }

    public function test_superadmin_cannot_promote_another_account_to_superadmin(): void
    {
        $superadmin = $this->createUser('Superadmin', 'superadmin@example.test');
        $adminProdiRole = Role::create(['nama_role' => 'Admin Prodi']);
        $superadminRole = Role::where('nama_role', 'Superadmin')->firstOrFail();
        $program = $this->createProgram('IF', 'Informatika');
        $adminProdi = User::create([
            'username' => 'admin-if@example.test',
            'email' => 'admin-if@example.test',
            'password' => 'secure-password',
            'role_id' => $adminProdiRole->id,
            'prodi_id' => $program->id,
            'is_active' => true,
        ]);

        $this->actingAs($superadmin)
            ->putJson("/api/users/{$adminProdi->id}", ['role_id' => $superadminRole->id])
            ->assertForbidden()
            ->assertJsonPath('message', 'Anda tidak berhak menetapkan role tersebut.');

        $this->assertSame($adminProdiRole->id, $adminProdi->fresh()->role_id);
    }

    public function test_admin_prodi_creates_alumni_accounts_for_its_assigned_program(): void
    {
        $program = $this->createProgram('IF', 'Informatika');
        $otherProgram = $this->createProgram('SI', 'Sistem Informasi');
        $adminProdi = $this->createUser('Admin Prodi', 'admin-if@example.test', $program->id);
        Role::firstOrCreate(['nama_role' => 'Alumni']);

        $this->actingAs($adminProdi)
            ->postJson('/api/alumni', [
                'prodi_id' => $program->id,
                'nim' => 'IF-001',
                'nama_lengkap' => 'Alumni Informatika',
                'tahun_lulus' => 2025,
                'email' => 'alumni-if@example.test',
                'password' => 'secure-password',
            ])
            ->assertCreated();

        $alumni = Alumni::where('nim', 'IF-001')->firstOrFail();
        $this->assertDatabaseHas('users', [
            'id' => $alumni->user_id,
            'role_id' => Role::where('nama_role', 'Alumni')->value('id'),
            'prodi_id' => $program->id,
        ]);

        $this->actingAs($adminProdi)
            ->postJson('/api/alumni', [
                'prodi_id' => $otherProgram->id,
                'nim' => 'SI-001',
                'nama_lengkap' => 'Alumni Sistem Informasi',
                'tahun_lulus' => 2025,
                'email' => 'alumni-si@example.test',
                'password' => 'secure-password',
            ])
            ->assertForbidden();

        $this->assertDatabaseMissing('alumni', ['nim' => 'SI-001']);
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
}
