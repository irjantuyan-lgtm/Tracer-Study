<?php

namespace Tests\Feature;

use App\Models\Permission;
use App\Models\Role;
use Database\Seeders\PermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class PreserveExistingUserManagementPermissionsMigrationTest extends TestCase
{
    use RefreshDatabase;

    public function test_migration_adds_equivalent_permissions_without_overwriting_custom_access(): void
    {
        $this->seed(PermissionSeeder::class);
        $facultyRole = Role::query()->where('nama_role', 'Admin Fakultas')->firstOrFail();
        $programRole = Role::query()->where('nama_role', 'Admin Prodi')->firstOrFail();
        $permissionIds = Permission::query()
            ->whereIn('nama_permission', [
                'users.tambah',
                'users.ubah',
                'users.import',
                'users.status',
                'users.reset_password',
                'alumni.lihat',
            ])
            ->pluck('id', 'nama_permission');
        $facultyRole->permissions()->sync([
            $permissionIds['users.tambah'],
            $permissionIds['users.ubah'],
            $permissionIds['alumni.lihat'],
        ]);
        $programRole->permissions()->sync([
            $permissionIds['users.tambah'],
            $permissionIds['users.ubah'],
        ]);
        $facultyRole->update(['access_rights_initialized' => true]);
        $programRole->update(['access_rights_initialized' => true]);

        $migration = require database_path(
            'migrations/2026_12_14_070716_preserve_existing_user_management_permissions.php',
        );
        $migration->up();
        $migration->up();

        foreach (['users.import', 'users.status', 'users.reset_password', 'alumni.lihat'] as $permissionName) {
            $this->assertDatabaseHas('role_permissions', [
                'role_id' => $facultyRole->id,
                'permission_id' => $permissionIds[$permissionName],
            ]);
        }

        foreach (['users.import', 'users.status', 'users.reset_password'] as $permissionName) {
            $this->assertDatabaseMissing('role_permissions', [
                'role_id' => $programRole->id,
                'permission_id' => $permissionIds[$permissionName],
            ]);
            $this->assertSame(
                1,
                DB::table('role_permissions')
                    ->where('role_id', $facultyRole->id)
                    ->where('permission_id', $permissionIds[$permissionName])
                    ->count(),
            );
        }
    }
}
