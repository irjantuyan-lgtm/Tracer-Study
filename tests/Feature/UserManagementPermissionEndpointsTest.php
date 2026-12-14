<?php

namespace Tests\Feature;

use App\Models\Permission;
use App\Models\ProgramStudi;
use App\Models\Role;
use App\Models\User;
use Database\Seeders\PermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class UserManagementPermissionEndpointsTest extends TestCase
{
    use RefreshDatabase;

    public function test_management_endpoints_require_their_specific_permissions(): void
    {
        $program = $this->createProgram('IF', 'Informatika');
        $adminFakultas = $this->createAdminFakultas($program, ['users.tambah', 'users.ubah']);
        $target = $this->createAdminProdi($program, 'target-admin@example.test');

        $this->actingAs($adminFakultas)
            ->postJson('/api/users/import-row', [
                'username' => 'imported-admin@example.test',
                'password' => 'secure-password',
                'role_id' => Role::query()->where('nama_role', 'Admin Prodi')->value('id'),
                'prodi_id' => $program->id,
            ])
            ->assertForbidden();

        $this->actingAs($adminFakultas)
            ->get('/api/users/export')
            ->assertForbidden();

        $this->actingAs($adminFakultas)
            ->putJson("/api/users/{$target->id}/status", ['is_active' => false])
            ->assertForbidden();

        $this->actingAs($adminFakultas)
            ->putJson("/api/users/{$target->id}/reset-password", [
                'password' => 'new-password',
                'password_confirmation' => 'new-password',
            ])
            ->assertForbidden();

        $this->assertDatabaseMissing('users', ['username' => 'imported-admin@example.test']);
        $this->assertTrue($target->fresh()->is_active);
        $this->assertTrue(Hash::check('secure-password', $target->fresh()->password));
    }

    public function test_import_permission_creates_an_admin_prodi_within_scope(): void
    {
        $program = $this->createProgram('IF', 'Informatika');
        $adminFakultas = $this->createAdminFakultas($program, ['users.import']);

        $this->actingAs($adminFakultas)
            ->postJson('/api/users/import-row', [
                'username' => 'imported-admin@example.test',
                'password' => 'secure-password',
                'role_id' => Role::query()->where('nama_role', 'Admin Prodi')->value('id'),
                'prodi_id' => $program->id,
            ])
            ->assertCreated();

        $this->assertDatabaseHas('users', [
            'username' => 'imported-admin@example.test',
            'role_id' => Role::query()->where('nama_role', 'Admin Prodi')->value('id'),
            'prodi_id' => $program->id,
        ]);
    }

    public function test_export_permission_returns_only_matching_scoped_users(): void
    {
        $program = $this->createProgram('IF', 'Informatika');
        $otherProgram = $this->createProgram('SI', 'Sistem Informasi');
        $adminFakultas = $this->createAdminFakultas($program, ['users.export']);
        $matchingUser = $this->createAdminProdi($program, 'target-admin@example.test');
        $outsideScopeUser = $this->createAdminProdi($otherProgram, 'target-outside@example.test');
        $adminProdiRoleId = Role::query()->where('nama_role', 'Admin Prodi')->value('id');

        $response = $this->actingAs($adminFakultas)
            ->get("/api/users/export?role_id={$adminProdiRoleId}&prodi_id={$program->id}&search=target");

        $response->assertOk()
            ->assertDownload('Data_Manajemen_User.csv')
            ->assertStreamed();

        $csv = $response->streamedContent();
        $this->assertStringContainsString($matchingUser->username, $csv);
        $this->assertStringNotContainsString($outsideScopeUser->username, $csv);
    }

    public function test_status_permission_updates_account_and_revokes_its_tokens(): void
    {
        $program = $this->createProgram('IF', 'Informatika');
        $adminFakultas = $this->createAdminFakultas($program, ['users.status']);
        $target = $this->createAdminProdi($program, 'target-admin@example.test');
        $token = $target->createToken('test-token');

        $this->actingAs($adminFakultas)
            ->putJson("/api/users/{$target->id}/status", ['is_active' => false])
            ->assertOk()
            ->assertJsonPath('data.is_active', false);

        $this->assertDatabaseHas('users', ['id' => $target->id, 'is_active' => false]);
        $this->assertDatabaseMissing('personal_access_tokens', ['id' => $token->accessToken->id]);
    }

    public function test_reset_password_permission_validates_confirmation_and_revokes_tokens(): void
    {
        $program = $this->createProgram('IF', 'Informatika');
        $adminFakultas = $this->createAdminFakultas($program, ['users.reset_password']);
        $target = $this->createAdminProdi($program, 'target-admin@example.test');
        $token = $target->createToken('test-token');

        $this->actingAs($adminFakultas)
            ->putJson("/api/users/{$target->id}/reset-password", [
                'password' => 'new-password',
                'password_confirmation' => 'different-password',
            ])
            ->assertInvalid(['password']);

        $this->assertTrue(Hash::check('secure-password', $target->fresh()->password));
        $this->assertDatabaseHas('personal_access_tokens', ['id' => $token->accessToken->id]);

        $this->actingAs($adminFakultas)
            ->putJson("/api/users/{$target->id}/reset-password", [
                'password' => 'new-password',
                'password_confirmation' => 'new-password',
            ])
            ->assertOk();

        $this->assertTrue(Hash::check('new-password', $target->fresh()->password));
        $this->assertDatabaseMissing('personal_access_tokens', ['id' => $token->accessToken->id]);
    }

    /**
     * @param  array<int, string>  $permissionNames
     */
    private function createAdminFakultas(ProgramStudi $program, array $permissionNames): User
    {
        $this->seed(PermissionSeeder::class);
        $role = Role::query()->where('nama_role', 'Admin Fakultas')->firstOrFail();
        $role->permissions()->sync(
            Permission::query()
                ->whereIn('nama_permission', $permissionNames)
                ->pluck('id')
                ->all(),
        );
        $role->update(['access_rights_initialized' => true]);

        $adminFakultas = User::create([
            'username' => 'admin-fakultas@example.test',
            'email' => 'admin-fakultas@example.test',
            'password' => 'secure-password',
            'role_id' => $role->id,
            'is_active' => true,
        ]);
        $adminFakultas->programStudiDikelola()->attach($program->id);

        return $adminFakultas;
    }

    private function createAdminProdi(ProgramStudi $program, string $email): User
    {
        $role = Role::query()->where('nama_role', 'Admin Prodi')->firstOrFail();

        return User::create([
            'username' => $email,
            'email' => $email,
            'password' => 'secure-password',
            'role_id' => $role->id,
            'prodi_id' => $program->id,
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
