<?php

namespace Tests\Feature;

use App\Models\Alumni;
use App\Models\ProgramStudi;
use App\Models\RiwayatPekerjaan;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AlumniEmploymentHistoryTest extends TestCase
{
    use RefreshDatabase;

    public function test_alumni_can_manage_up_to_two_work_history_records_and_order_is_reused_after_delete(): void
    {
        $alumniUser = $this->createAlumniUser('alumni@example.test', 'IF-001');

        $firstResponse = $this->actingAs($alumniUser['user'])->postJson('/api/alumni/pekerjaan', [
            'status_pekerjaan' => 'Swasta',
            'nama_instansi_perusahaan' => 'Perusahaan Satu',
            'jabatan' => 'Analis',
        ]);
        $firstResponse->assertCreated();
        $firstJobId = $firstResponse->json('data.id');

        $secondResponse = $this->postJson('/api/alumni/pekerjaan', [
            'status_pekerjaan' => 'ASN',
            'nama_instansi_perusahaan' => 'Instansi Dua',
        ]);
        $secondResponse->assertCreated();
        $secondJobId = $secondResponse->json('data.id');

        $this->postJson('/api/alumni/pekerjaan', [
            'status_pekerjaan' => 'Wiraswasta',
            'nama_instansi_perusahaan' => 'Usaha Tiga',
        ])->assertStatus(409)
            ->assertJsonPath('message', 'Maksimal hanya bisa menambahkan 2 riwayat pekerjaan');

        $this->deleteJson("/api/alumni/pekerjaan/{$firstJobId}")->assertOk();

        $this->assertDatabaseHas('riwayat_pekerjaan', [
            'id' => $secondJobId,
            'urutan_data' => 1,
        ]);
        $this->assertDatabaseCount('riwayat_pekerjaan', 1);
    }

    public function test_alumni_cannot_delete_another_alumnis_work_history(): void
    {
        $owner = $this->createAlumniUser('owner@example.test', 'IF-001');
        $other = $this->createAlumniUser('other@example.test', 'IF-002');
        $job = RiwayatPekerjaan::create([
            'alumni_id' => $other['profile']->id,
            'status_pekerjaan' => 'Wiraswasta',
            'nama_instansi_perusahaan' => 'Usaha Alumni Lain',
            'urutan_data' => 1,
        ]);

        $this->actingAs($owner['user'])
            ->deleteJson("/api/alumni/pekerjaan/{$job->id}")
            ->assertNotFound();

        $this->assertDatabaseHas('riwayat_pekerjaan', ['id' => $job->id]);
    }

    /**
     * @return array{user: User, profile: Alumni}
     */
    private function createAlumniUser(string $email, string $nim): array
    {
        $role = Role::firstOrCreate(['nama_role' => 'Alumni']);
        $program = ProgramStudi::create([
            'kode_prodi' => $nim,
            'nama_prodi' => $nim,
            'jenjang' => 'S1',
        ]);
        $user = User::create([
            'username' => $email,
            'email' => $email,
            'password' => 'secure-password',
            'role_id' => $role->id,
            'is_active' => true,
        ]);
        $profile = Alumni::create([
            'user_id' => $user->id,
            'prodi_id' => $program->id,
            'nim' => $nim,
            'nama_lengkap' => "Alumni {$nim}",
            'tahun_lulus' => 2024,
        ]);

        return compact('user', 'profile');
    }
}
