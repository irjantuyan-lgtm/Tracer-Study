<?php

namespace Tests\Feature;

use App\Models\Alumni;
use App\Models\ProgramStudi;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Tests\TestCase;

class AlumniProfileAccessTest extends TestCase
{
    use RefreshDatabase;

    public function test_profile_read_does_not_create_a_synthetic_alumni_record(): void
    {
        $role = Role::create(['nama_role' => 'Alumni']);
        $program = $this->createProgram('IF');
        $user = $this->createUser($role, $program, 'alumni@example.test');

        $this->actingAs($user)->getJson('/api/alumni/profil-saya')
            ->assertNotFound()
            ->assertJsonPath('message', 'Data profil alumni belum tersedia. Silakan hubungi admin.');

        $this->assertDatabaseCount('alumni', 0);
    }

    public function test_profile_update_only_changes_validated_personal_fields(): void
    {
        $role = Role::create(['nama_role' => 'Alumni']);
        $program = $this->createProgram('IF');
        $otherProgram = $this->createProgram('SI');
        $user = $this->createUser($role, $program, 'alumni@example.test');
        $otherUser = $this->createUser($role, $otherProgram, 'other@example.test');
        $profile = Alumni::create([
            'user_id' => $user->id,
            'prodi_id' => $program->id,
            'nim' => 'IF-001',
            'nama_lengkap' => 'Nama Lama',
            'tahun_lulus' => 2024,
        ]);
        Alumni::create([
            'user_id' => $otherUser->id,
            'prodi_id' => $otherProgram->id,
            'nim' => 'SI-001',
            'nama_lengkap' => 'Alumni Lain',
            'tahun_lulus' => 2024,
        ]);

        $this->actingAs($user)->postJson('/api/alumni/profil-saya/update', [
            'nama_lengkap' => 'Nama Baru',
            'alamat' => 'Jl. Alumni No. 10',
            'agama' => 'Islam',
            'detail_lanjut_studi' => 'S2 Ilmu Komputer',
            'user_id' => $otherUser->id,
            'prodi_id' => $otherProgram->id,
            'nim' => 'SI-001',
            'status_alumni' => 'Non-Aktif',
        ])->assertOk()
            ->assertJsonPath('data.nama_lengkap', 'Nama Baru')
            ->assertJsonPath('data.alamat', 'Jl. Alumni No. 10')
            ->assertJsonPath('data.agama', 'Islam')
            ->assertJsonPath('data.status_alumni', 'Aktif')
            ->assertJsonPath('data.detail_lanjut_studi', 'S2 Ilmu Komputer');

        $this->assertDatabaseHas('alumni', [
            'id' => $profile->id,
            'user_id' => $user->id,
            'prodi_id' => $program->id,
            'nim' => 'IF-001',
            'alamat' => 'Jl. Alumni No. 10',
            'agama' => 'Islam',
            'detail_lanjut_studi' => 'S2 Ilmu Komputer',
            'status_alumni' => 'Aktif',
        ]);
    }

    public function test_profile_update_rejects_a_photo_over_two_megabytes_with_422(): void
    {
        $role = Role::create(['nama_role' => 'Alumni']);
        $program = $this->createProgram('IF');
        $user = $this->createUser($role, $program, 'alumni@example.test');
        $profile = Alumni::create([
            'user_id' => $user->id,
            'prodi_id' => $program->id,
            'nim' => 'IF-001',
            'nama_lengkap' => 'Nama Awal',
        ]);

        $this->actingAs($user)->post('/api/alumni/profil-saya/update', [
            'nama_lengkap' => 'Nama Tidak Tersimpan',
            'foto_profil' => UploadedFile::fake()->image('foto-besar.jpg')->size(2049),
        ], ['Accept' => 'application/json'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['foto_profil']);

        $this->assertDatabaseHas('alumni', [
            'id' => $profile->id,
            'nama_lengkap' => 'Nama Awal',
            'foto_profil' => null,
        ]);
    }

    public function test_profile_update_accepts_a_photo_of_exactly_two_megabytes(): void
    {
        $role = Role::create(['nama_role' => 'Alumni']);
        $program = $this->createProgram('IF');
        $user = $this->createUser($role, $program, 'alumni@example.test');
        $profile = Alumni::create([
            'user_id' => $user->id,
            'prodi_id' => $program->id,
            'nim' => 'IF-001',
            'nama_lengkap' => 'Nama Alumni',
        ]);
        $storedPhotoPath = null;

        try {
            $response = $this->actingAs($user)->post('/api/alumni/profil-saya/update', [
                'foto_profil' => UploadedFile::fake()->image('foto-pas.jpg')->size(2048),
            ], ['Accept' => 'application/json']);
            $storedPhotoPath = $response->json('data.foto_profil');

            $response->assertOk()
                ->assertJsonPath('data.nama_lengkap', 'Nama Alumni');
            $this->assertIsString($storedPhotoPath);
            $this->assertFileExists(public_path(ltrim($storedPhotoPath, '/')));
            $this->assertDatabaseHas('alumni', [
                'id' => $profile->id,
                'foto_profil' => $storedPhotoPath,
            ]);
        } finally {
            if (is_string($storedPhotoPath)) {
                $absolutePhotoPath = public_path(ltrim($storedPhotoPath, '/'));
                if (is_file($absolutePhotoPath)) {
                    unlink($absolutePhotoPath);
                }
            }
        }
    }

    private function createProgram(string $code): ProgramStudi
    {
        return ProgramStudi::create([
            'kode_prodi' => $code,
            'nama_prodi' => $code,
            'jenjang' => 'S1',
        ]);
    }

    private function createUser(Role $role, ProgramStudi $program, string $email): User
    {
        return User::create([
            'username' => $email,
            'email' => $email,
            'password' => 'secure-password',
            'role_id' => $role->id,
            'prodi_id' => $program->id,
            'is_active' => true,
        ]);
    }
}
