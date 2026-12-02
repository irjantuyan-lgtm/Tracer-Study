<?php

namespace Tests\Feature;

use App\Models\Pegawai;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PegawaiManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_create_update_and_delete_an_employee(): void
    {
        $admin = $this->createAdmin();

        $response = $this->actingAs($admin)->postJson('/api/pegawai', [
            'nip' => 'PGW-1001',
            'nama_lengkap' => 'Rina Pegawai',
            'unit_kerja' => 'Administrasi Akademik',
            'status_pegawai' => 'Aktif',
        ]);

        $response->assertCreated()
            ->assertJsonPath('data.nip', 'PGW-1001');
        $this->assertDatabaseHas('pegawais', [
            'nip' => 'PGW-1001',
            'unit_kerja' => 'Administrasi Akademik',
        ]);

        $pegawai = Pegawai::query()->where('nip', 'PGW-1001')->firstOrFail();
        $this->actingAs($admin)->putJson("/api/pegawai/{$pegawai->id}", [
            'unit_kerja' => 'Keuangan',
            'status_pegawai' => 'Non-Aktif',
        ])->assertOk()
            ->assertJsonPath('data.unit_kerja', 'Keuangan');

        $this->actingAs($admin)->deleteJson("/api/pegawai/{$pegawai->id}")
            ->assertOk();
        $this->assertDatabaseMissing('pegawais', ['id' => $pegawai->id]);
    }

    public function test_duplicate_employee_identifiers_are_rejected(): void
    {
        $admin = $this->createAdmin();
        Pegawai::factory()->create(['nip' => 'PGW-2001']);

        $this->actingAs($admin)->postJson('/api/pegawai', [
            'nip' => 'PGW-2001',
            'nama_lengkap' => 'Pegawai Baru',
            'unit_kerja' => 'Laboratorium',
            'status_pegawai' => 'Aktif',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('nip');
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
}
