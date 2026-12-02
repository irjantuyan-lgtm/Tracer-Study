<?php

namespace Tests\Feature;

use App\Models\ProgramStudi;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class AlumniCreationPasswordTest extends TestCase
{
    use RefreshDatabase;

    public function test_manual_alumni_creation_requires_a_valid_initial_password(): void
    {
        $admin = $this->createAdmin();
        $program = $this->createProgram();

        $this->actingAs($admin)
            ->postJson('/api/alumni', [
                'prodi_id' => $program->id,
                'nim' => 'TEST-001',
                'nama_lengkap' => 'Alumni Test',
                'tahun_lulus' => 2024,
                'email' => 'alumni@example.test',
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('password');

        $this->assertDatabaseCount('alumni', 0);
    }

    public function test_manual_alumni_creation_hashes_the_provided_initial_password(): void
    {
        $admin = $this->createAdmin();
        $program = $this->createProgram();
        Role::create(['nama_role' => 'Alumni']);
        $initialPassword = 'safe-initial-password';

        $this->actingAs($admin)
            ->postJson('/api/alumni', [
                'prodi_id' => $program->id,
                'nim' => 'TEST-002',
                'nama_lengkap' => 'Alumni Test',
                'tahun_lulus' => 2024,
                'email' => 'new-alumni@example.test',
                'password' => $initialPassword,
            ])
            ->assertCreated();

        $user = User::query()->where('username', 'new-alumni@example.test')->firstOrFail();
        $this->assertTrue(Hash::check($initialPassword, $user->password));
    }

    private function createAdmin(): User
    {
        $role = Role::create(['nama_role' => 'Superadmin']);

        return User::create([
            'username' => 'admin@example.test',
            'email' => 'admin@example.test',
            'password' => 'secure-password',
            'role_id' => $role->id,
            'is_active' => true,
        ]);
    }

    private function createProgram(): ProgramStudi
    {
        return ProgramStudi::create([
            'kode_prodi' => 'TEST',
            'nama_prodi' => 'Prodi Test',
            'jenjang' => 'S1',
        ]);
    }
}
