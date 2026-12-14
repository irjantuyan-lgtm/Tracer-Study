<?php

namespace Tests\Feature;

use App\Models\Permission;
use App\Models\ProgramStudi;
use App\Models\Role;
use App\Models\User;
use Database\Seeders\PermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class RolePermissionsTest extends TestCase
{
    use RefreshDatabase;

    public function test_superadmin_can_read_permission_matrix(): void
    {
        $this->seed(PermissionSeeder::class);
        $superadmin = $this->createUser('Superadmin', 'superadmin@example.test');

        $this->actingAs($superadmin)
            ->getJson('/api/admin/hak-akses')
            ->assertOk()
            ->assertJsonFragment([
                'nama_permission' => 'alumni.lihat',
                'grup' => 'Alumni',
                'label' => 'Lihat data alumni',
            ])
            ->assertJsonPath('data.roles.0.nama_role', 'Superadmin');
    }

    public function test_non_superadmin_cannot_view_or_change_role_permissions(): void
    {
        $this->seed(PermissionSeeder::class);
        $adminProdi = $this->createUser('Admin Prodi', 'admin-prodi@example.test');
        $role = Role::query()->where('nama_role', 'Admin Fakultas')->firstOrFail();

        $this->actingAs($adminProdi)
            ->getJson('/api/admin/hak-akses')
            ->assertForbidden();

        $this->actingAs($adminProdi->fresh())
            ->putJson("/api/admin/hak-akses/{$role->id}", ['permission_ids' => []])
            ->assertForbidden();
    }

    public function test_login_and_current_user_endpoint_return_server_permissions(): void
    {
        $this->seed(PermissionSeeder::class);
        $adminProdi = $this->createUser('Admin Prodi', 'admin-prodi@example.test');

        $login = $this->postJson('/api/login', [
            'login_id' => 'admin-prodi@example.test',
            'password' => 'secure-password',
        ])
            ->assertOk()
            ->assertJsonFragment(['permissions' => $adminProdi->permissionNames()]);

        $token = $login->json('data.access_token');

        $this->withToken($token)
            ->getJson('/api/user')
            ->assertOk()
            ->assertJsonFragment(['permissions' => $adminProdi->permissionNames()]);
    }

    public function test_superadmin_can_update_a_role_and_revoked_permission_blocks_api_access(): void
    {
        $this->seed(PermissionSeeder::class);
        $program = ProgramStudi::create([
            'kode_prodi' => 'IF',
            'nama_prodi' => 'Informatika',
            'jenjang' => 'S1',
        ]);
        $adminProdi = $this->createUser('Admin Prodi', 'admin-prodi@example.test', $program->id);
        $superadmin = $this->createUser('Superadmin', 'superadmin@example.test');
        $role = Role::query()->where('nama_role', 'Admin Prodi')->firstOrFail();
        $alumniReadPermission = Permission::query()
            ->where('nama_permission', 'alumni.lihat')
            ->firstOrFail();
        $permissionIds = $role->permissions()
            ->where('permissions.id', '!=', $alumniReadPermission->id)
            ->pluck('permissions.id')
            ->all();

        $this->actingAs($adminProdi)
            ->getJson('/api/alumni')
            ->assertOk();

        $this->actingAs($superadmin)
            ->putJson("/api/admin/hak-akses/{$role->id}", ['permission_ids' => $permissionIds])
            ->assertOk()
            ->assertJsonPath('data.role_id', $role->id);

        $this->assertDatabaseMissing('role_permissions', [
            'role_id' => $role->id,
            'permission_id' => $alumniReadPermission->id,
        ]);

        $this->actingAs($adminProdi->fresh())
            ->getJson('/api/alumni')
            ->assertForbidden();
    }

    public function test_superadmin_permissions_are_immutable_and_unknown_permissions_are_rejected(): void
    {
        $this->seed(PermissionSeeder::class);
        $superadmin = $this->createUser('Superadmin', 'superadmin@example.test');
        $adminProdiRole = Role::query()->where('nama_role', 'Admin Prodi')->firstOrFail();
        $superadminRole = Role::query()->where('nama_role', 'Superadmin')->firstOrFail();

        $this->actingAs($superadmin)
            ->putJson("/api/admin/hak-akses/{$superadminRole->id}", ['permission_ids' => []])
            ->assertForbidden();

        $this->actingAs($superadmin->fresh())
            ->putJson("/api/admin/hak-akses/{$adminProdiRole->id}", ['permission_ids' => [999999]])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('permission_ids.0');
    }

    public function test_role_cannot_be_granted_permissions_outside_its_available_routes(): void
    {
        $this->seed(PermissionSeeder::class);
        $superadmin = $this->createUser('Superadmin', 'superadmin@example.test');
        $adminProdiRole = Role::query()->where('nama_role', 'Admin Prodi')->firstOrFail();
        $userManagementPermission = Permission::query()
            ->where('nama_permission', 'users.lihat')
            ->firstOrFail();

        $this->actingAs($superadmin)
            ->putJson("/api/admin/hak-akses/{$adminProdiRole->id}", [
                'permission_ids' => [$userManagementPermission->id],
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('permission_ids');
    }

    private function createUser(string $roleName, string $email, ?int $programId = null): User
    {
        $role = Role::query()->where('nama_role', $roleName)->firstOrFail();

        return User::create([
            'username' => $email,
            'email' => $email,
            'password' => 'secure-password',
            'role_id' => $role->id,
            'prodi_id' => $programId,
            'is_active' => true,
        ]);
    }
}
