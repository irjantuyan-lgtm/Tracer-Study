<?php

namespace Tests\Feature;

use App\Models\AuditLog;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AuditLogTimezoneTest extends TestCase
{
    use RefreshDatabase;

    public function test_dashboard_serializes_audit_log_time_as_utc_with_timezone_information(): void
    {
        $this->travelTo('2026-12-02 04:00:00');

        $role = Role::create(['nama_role' => 'Superadmin']);
        $user = User::create([
            'username' => 'admin@example.test',
            'email' => 'admin@example.test',
            'password' => 'secure-password',
            'role_id' => $role->id,
            'is_active' => true,
        ]);
        AuditLog::create([
            'user_id' => $user->id,
            'aksi' => 'Login berhasil',
            'tabel_referensi' => 'users',
            'id_referensi' => $user->id,
            'waktu_aktivitas' => '2026-12-02 03:33:00',
        ]);

        $this->actingAs($user)
            ->getJson('/api/dashboard/statistik')
            ->assertOk()
            ->assertJsonPath('data.aktivitas_terbaru.0.waktu', '2026-12-02T03:33:00.000000Z');
    }
}
