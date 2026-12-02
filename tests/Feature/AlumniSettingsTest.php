<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AlumniSettingsTest extends TestCase
{
    use RefreshDatabase;

    public function test_alumni_can_persist_notification_preferences(): void
    {
        $role = Role::create(['nama_role' => 'Alumni']);
        $user = User::create([
            'username' => 'alumni@example.test',
            'email' => 'alumni@example.test',
            'password' => 'secure-password',
            'role_id' => $role->id,
            'is_active' => true,
        ]);

        $this->actingAs($user)->getJson('/api/alumni/settings')
            ->assertOk()
            ->assertJsonPath('data.notifikasi_email', true)
            ->assertJsonPath('data.pengingat_kuesioner', true);

        $this->actingAs($user)->putJson('/api/alumni/settings', [
            'notifikasi_email' => false,
            'pengingat_kuesioner' => true,
        ])->assertOk()
            ->assertJsonPath('data.notifikasi_email', false)
            ->assertJsonPath('data.pengingat_kuesioner', true);

        $this->assertDatabaseHas('users', [
            'id' => $user->id,
            'notifikasi_email' => false,
            'pengingat_kuesioner' => true,
        ]);
    }

    public function test_invalid_notification_preference_is_rejected_without_saving(): void
    {
        $role = Role::create(['nama_role' => 'Alumni']);
        $user = User::create([
            'username' => 'alumni@example.test',
            'email' => 'alumni@example.test',
            'password' => 'secure-password',
            'role_id' => $role->id,
            'is_active' => true,
        ]);

        $this->actingAs($user)->putJson('/api/alumni/settings', [
            'notifikasi_email' => 'maybe',
            'pengingat_kuesioner' => false,
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('notifikasi_email');

        $this->assertDatabaseHas('users', [
            'id' => $user->id,
            'notifikasi_email' => true,
            'pengingat_kuesioner' => true,
        ]);
    }
}
