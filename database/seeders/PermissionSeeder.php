<?php

namespace Database\Seeders;

use App\Models\Permission;
use App\Models\Role;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class PermissionSeeder extends Seeder
{
    public function run(): void
    {
        DB::transaction(function (): void {
            foreach (['Superadmin', 'Admin Fakultas', 'Admin Prodi', 'Alumni'] as $roleName) {
                Role::firstOrCreate(['nama_role' => $roleName]);
            }

            $permissionIds = [];
            foreach (config('access_rights.permissions', []) as $permissionData) {
                $permission = Permission::updateOrCreate(
                    ['nama_permission' => $permissionData['nama_permission']],
                    [
                        'grup' => $permissionData['grup'],
                        'label' => $permissionData['label'],
                    ],
                );
                $permissionIds[$permission->nama_permission] = $permission->id;
            }

            foreach (['Superadmin', ...array_keys(config('access_rights.defaults', []))] as $roleName) {
                $role = Role::query()->where('nama_role', $roleName)->firstOrFail();
                if ($role->access_rights_initialized) {
                    continue;
                }

                $permissionNames = $roleName === 'Superadmin'
                    ? array_keys($permissionIds)
                    : config('access_rights.defaults.'.$roleName, []);

                $role->permissions()->sync(
                    collect($permissionNames)
                        ->map(fn (string $permissionName): ?int => $permissionIds[$permissionName] ?? null)
                        ->filter()
                        ->all(),
                );
                $role->update(['access_rights_initialized' => true]);
            }
        });
    }
}
