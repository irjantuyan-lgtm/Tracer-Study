<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

class Role extends Model
{
    protected $table = 'roles';

    protected $fillable = ['nama_role', 'access_rights_initialized'];

    protected function casts(): array
    {
        return [
            'access_rights_initialized' => 'boolean',
        ];
    }

    public function users(): HasMany
    {
        return $this->hasMany(User::class);
    }

    public function permissions(): BelongsToMany
    {
        return $this->belongsToMany(Permission::class, 'role_permissions', 'role_id', 'permission_id');
    }

    /**
     * @return list<string>
     */
    public function permissionNames(): array
    {
        if ($this->nama_role === 'Superadmin') {
            return collect(config('access_rights.permissions', []))
                ->pluck('nama_permission')
                ->all();
        }

        if (! $this->access_rights_initialized) {
            return array_values(array_filter(
                config('access_rights.defaults.'.$this->nama_role, []),
                fn (string $permission): bool => $this->canAssignPermission($permission),
            ));
        }

        return $this->permissions()
            ->orderBy('permissions.id')
            ->pluck('nama_permission')
            ->filter(fn (string $permission): bool => $this->canAssignPermission($permission))
            ->all();
    }

    public function hasPermission(string $permission): bool
    {
        if ($this->nama_role === 'Superadmin') {
            return true;
        }

        if (! $this->canAssignPermission($permission)) {
            return false;
        }

        if (! $this->access_rights_initialized) {
            return in_array($permission, config('access_rights.defaults.'.$this->nama_role, []), true);
        }

        return $this->permissions()
            ->where('nama_permission', $permission)
            ->exists();
    }

    public function canAssignPermission(string $permission): bool
    {
        $allowlist = config('access_rights.role_permission_allowlists.'.$this->nama_role);
        if (is_array($allowlist)) {
            foreach ($allowlist as $pattern) {
                if ($permission === $pattern || Str::is($pattern, $permission)) {
                    return true;
                }
            }

            return false;
        }

        return ! in_array(
            $permission,
            config('access_rights.role_permission_exclusions.'.$this->nama_role, []),
            true,
        );
    }
}
