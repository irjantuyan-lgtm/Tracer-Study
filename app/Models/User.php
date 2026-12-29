<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, Notifiable;

    protected $fillable = [
        'username',
        'email',
        'password',
        'role_id',
        'prodi_id',
        'is_active',
        'notifikasi_email',
        'pengingat_kuesioner',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'password' => 'hashed',
            'is_active' => 'boolean',
            'notifikasi_email' => 'boolean',
            'pengingat_kuesioner' => 'boolean',
        ];
    }

    public function role()
    {
        return $this->belongsTo(Role::class);
    }

    /**
     * @return list<string>
     */
    public function permissionNames(): array
    {
        return $this->role?->permissionNames() ?? [];
    }

    public function hasPermission(string $permission): bool
    {
        return $this->role?->hasPermission($permission) ?? false;
    }

    public function programStudi()
    {
        return $this->belongsTo(ProgramStudi::class, 'prodi_id');
    }

    public function programStudiDikelola(): BelongsToMany
    {
        return $this->belongsToMany(
            ProgramStudi::class,
            'admin_fakultas_program_studi',
            'user_id',
            'prodi_id',
        );
    }

    /**
     * @return list<int>|null Null means the user has unrestricted program access.
     */
    public function accessibleProgramStudiIds(): ?array
    {
        return match ($this->role?->nama_role) {
            'Superadmin' => null,
            'Admin Prodi' => $this->prodi_id === null ? [] : [(int) $this->prodi_id],
            'Admin Fakultas' => $this->programStudiDikelola()
                ->pluck('program_studi.id')
                ->map(static fn ($id): int => (int) $id)
                ->all(),
            default => [],
        };
    }

    public function canAccessProgramStudi(int $programId): bool
    {
        $accessibleProgramIds = $this->accessibleProgramStudiIds();

        return $accessibleProgramIds === null
            || in_array($programId, $accessibleProgramIds, true);
    }

    public function dosen()
    {
        return $this->hasOne(Dosen::class);
    }

    public function alumni()
    {
        return $this->hasOne(Alumni::class);
    }
}
