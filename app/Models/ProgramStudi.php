<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class ProgramStudi extends Model
{
    protected $table = 'program_studi';

    protected $fillable = ['kode_prodi', 'nama_prodi', 'jenjang'];

    public function adminFakultas(): BelongsToMany
    {
        return $this->belongsToMany(
            User::class,
            'admin_fakultas_program_studi',
            'prodi_id',
            'user_id',
        );
    }

    public function users()
    {
        return $this->hasMany(User::class, 'prodi_id');
    }

    public function dosen()
    {
        return $this->hasMany(Dosen::class, 'prodi_id');
    }

    public function alumni()
    {
        return $this->hasMany(Alumni::class, 'prodi_id');
    }
}
