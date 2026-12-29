<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Permission;
use App\Models\Role;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class AccessRightsController extends Controller
{
    public function index(): JsonResponse
    {
        $catalogPermissionNames = collect(config('access_rights.permissions', []))
            ->pluck('nama_permission')
            ->all();
        $permissions = Permission::query()
            ->whereIn('nama_permission', $catalogPermissionNames)
            ->orderBy('id')
            ->get(['id', 'nama_permission', 'grup', 'label']);
        $permissionIdsByName = $permissions->pluck('id', 'nama_permission');
        $roles = Role::query()->orderBy('id')->get(['id', 'nama_role', 'access_rights_initialized']);
        $matrix = [];
        $lockedMatrix = [];

        foreach ($roles as $role) {
            $lockedMatrix[(string) $role->id] = $permissions
                ->filter(fn (Permission $permission): bool => ! $role->canAssignPermission($permission->nama_permission))
                ->pluck('id')
                ->all();

            if ($role->nama_role === 'Superadmin') {
                $matrix[(string) $role->id] = $permissions->pluck('id')->all();

                continue;
            }

            $permissionNames = $role->access_rights_initialized
                ? $role->permissions()->pluck('nama_permission')->all()
                : config('access_rights.defaults.'.$role->nama_role, []);

            $matrix[(string) $role->id] = collect($permissionNames)
                ->filter(fn (string $permissionName): bool => $role->canAssignPermission($permissionName))
                ->map(fn (string $permissionName): ?int => $permissionIdsByName[$permissionName] ?? null)
                ->filter()
                ->values()
                ->all();
        }

        return response()->json([
            'status' => 'success',
            'data' => [
                'roles' => $roles->map(fn (Role $role): array => [
                    'id' => $role->id,
                    'nama_role' => $role->nama_role,
                ])->all(),
                'permissions' => $permissions,
                'matriks' => $matrix,
                'terkunci' => $lockedMatrix,
            ],
        ]);
    }

    public function update(Request $request, int $roleId): JsonResponse
    {
        $role = Role::query()->findOrFail($roleId);
        if ($role->nama_role === 'Superadmin') {
            return response()->json([
                'status' => 'error',
                'message' => 'Hak akses Superadmin tidak dapat diubah.',
            ], 403);
        }

        $catalogPermissionIds = Permission::query()
            ->whereIn(
                'nama_permission',
                collect(config('access_rights.permissions', []))->pluck('nama_permission'),
            )
            ->pluck('id')
            ->all();
        $validated = $request->validate([
            'permission_ids' => ['present', 'array'],
            'permission_ids.*' => ['integer', 'distinct', Rule::in($catalogPermissionIds)],
        ]);
        $permissionNames = Permission::query()
            ->whereIn('id', $validated['permission_ids'])
            ->pluck('nama_permission');
        $restrictedPermissions = $permissionNames
            ->reject(fn (string $permissionName): bool => $role->canAssignPermission($permissionName));

        if ($restrictedPermissions->isNotEmpty()) {
            return response()->json([
                'message' => 'Sebagian izin tidak dapat diberikan kepada role ini.',
                'errors' => [
                    'permission_ids' => ['Role ini tidak dapat menerima: '.$restrictedPermissions->implode(', ').'.'],
                ],
            ], 422);
        }

        DB::transaction(function () use ($role, $validated): void {
            $role->permissions()->sync($validated['permission_ids']);
            $role->update(['access_rights_initialized' => true]);
        });

        return response()->json([
            'status' => 'success',
            'message' => 'Hak akses role berhasil disimpan.',
            'data' => [
                'role_id' => $role->id,
                'permission_ids' => $role->permissions()->orderBy('permissions.id')->pluck('permissions.id')->all(),
            ],
        ]);
    }
}
