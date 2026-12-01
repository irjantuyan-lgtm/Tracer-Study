<?php

namespace Tests\Feature;

use App\Models\Alumni;
use App\Models\ProgramStudi;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class PasswordChangeLoginTest extends TestCase
{
    use RefreshDatabase;

    public function test_old_password_and_nim_cannot_be_used_after_password_change(): void
    {
        $role = Role::create(['nama_role' => 'Alumni']);
        $prodi = ProgramStudi::create([
            'kode_prodi' => 'IF',
            'nama_prodi' => 'Informatika',
            'jenjang' => 'S1',
        ]);

        $user = User::create([
            'username' => 'alumni@uhn.ac.id',
            'password' => Hash::make('123456'),
            'role_id' => $role->id,
            'prodi_id' => $prodi->id,
            'is_active' => true,
        ]);

        Alumni::create([
            'user_id' => $user->id,
            'prodi_id' => $prodi->id,
            'nim' => '42100099',
            'nama_lengkap' => 'Alumni Uji',
            'tahun_masuk' => 2020,
            'tahun_lulus' => 2024,
            'email_kontak' => 'alumni@uhn.ac.id',
            'status_alumni' => 'Aktif',
            'is_lanjut_studi' => false,
        ]);

        // 1. Login dengan password awal berhasil
        $loginInitial = $this->postJson('/api/login', [
            'login_id' => 'alumni@uhn.ac.id',
            'password' => '123456',
        ]);
        $loginInitial->assertStatus(200);
        $token = $loginInitial->json('data.access_token');

        // 2. Ubah password ke password baru
        $changeResponse = $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/ubah-password', [
                'password_lama' => '123456',
                'password_baru' => 'sandibaru123',
                'password_baru_confirmation' => 'sandibaru123',
            ]);
        $changeResponse->assertStatus(200);

        // 3. Password lama ('123456') tidak boleh bisa login lagi
        $loginOld = $this->postJson('/api/login', [
            'login_id' => 'alumni@uhn.ac.id',
            'password' => '123456',
        ]);
        $loginOld->assertStatus(401);

        // 4. NIM sebagai password juga tidak boleh bisa login
        $loginNim = $this->postJson('/api/login', [
            'login_id' => 'alumni@uhn.ac.id',
            'password' => '42100099',
        ]);
        $loginNim->assertStatus(401);

        // 5. Login dengan password baru harus berhasil
        $loginNew = $this->postJson('/api/login', [
            'login_id' => 'alumni@uhn.ac.id',
            'password' => 'sandibaru123',
        ]);
        $loginNew->assertStatus(200);
    }
}
