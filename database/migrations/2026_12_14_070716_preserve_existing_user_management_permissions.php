<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $permissions = [
            'users.import' => ['grup' => 'Manajemen User', 'label' => 'Impor akun pengguna'],
            'users.status' => ['grup' => 'Manajemen User', 'label' => 'Ubah status akun'],
            'users.reset_password' => ['grup' => 'Manajemen User', 'label' => 'Reset kata sandi akun'],
        ];
        $permissionIds = [];

        foreach ($permissions as $name => $metadata) {
            $permissionId = DB::table('permissions')
                ->where('nama_permission', $name)
                ->value('id');

            if ($permissionId === null) {
                $permissionId = DB::table('permissions')->insertGetId([
                    'nama_permission' => $name,
                    ...$metadata,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            } else {
                DB::table('permissions')
                    ->where('id', $permissionId)
                    ->update($metadata);
            }

            $permissionIds[$name] = (int) $permissionId;
        }

        $facultyRoleId = DB::table('roles')
            ->where('nama_role', 'Admin Fakultas')
            ->value('id');

        if ($facultyRoleId === null) {
            return;
        }

        $legacyPermissions = [
            'users.tambah' => 'users.import',
            'users.ubah' => ['users.status', 'users.reset_password'],
        ];

        foreach ($legacyPermissions as $legacyName => $newNames) {
            $legacyPermissionId = DB::table('permissions')
                ->where('nama_permission', $legacyName)
                ->value('id');

            if ($legacyPermissionId === null || ! DB::table('role_permissions')
                ->where('role_id', $facultyRoleId)
                ->where('permission_id', $legacyPermissionId)
                ->exists()) {
                continue;
            }

            foreach ((array) $newNames as $newName) {
                if (! DB::table('role_permissions')
                    ->where('role_id', $facultyRoleId)
                    ->where('permission_id', $permissionIds[$newName])
                    ->exists()) {
                    DB::table('role_permissions')->insert([
                        'role_id' => $facultyRoleId,
                        'permission_id' => $permissionIds[$newName],
                    ]);
                }
            }
        }
    }

    public function down(): void
    {
        // Keep additive permission records and grants that may have been customized after deployment.
    }
};
