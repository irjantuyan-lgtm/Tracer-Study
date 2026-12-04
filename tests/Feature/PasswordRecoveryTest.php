<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\User;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

class PasswordRecoveryTest extends TestCase
{
    use RefreshDatabase;

    public function test_reset_link_is_not_reported_as_sent_when_mail_is_only_logged(): void
    {
        Config::set('mail.default', 'log');

        $this->postJson('/api/forgot-password', [
            'email' => 'alumni@example.test',
        ])->assertServiceUnavailable()
            ->assertJsonPath('message', 'Pengiriman email belum dikonfigurasi. Atur MAIL_MAILER dan kredensial penyedia email terlebih dahulu.');
    }

    public function test_reset_links_are_sent_to_all_allowed_roles(): void
    {
        Notification::fake();
        $users = [
            $this->createUser('Admin Fakultas', 'fakultas@example.test'),
            $this->createUser('Admin Prodi', 'prodi@example.test'),
            $this->createUser('Alumni', 'alumni@example.test'),
        ];

        foreach ($users as $user) {
            $response = $this->postJson('/api/forgot-password', [
                'email' => $user->email,
            ]);

            $response->assertOk()
                ->assertJsonPath('status', 'success')
                ->assertJsonPath('message', 'Jika email sesuai dengan akun yang dapat dipulihkan, tautan reset akan dikirim.');
            Notification::assertSentTo($user, ResetPassword::class);
        }
    }

    public function test_reset_link_is_not_sent_to_superadmin(): void
    {
        Notification::fake();
        $user = $this->createUser('Superadmin', 'root@example.test');

        $response = $this->postJson('/api/forgot-password', [
            'email' => $user->email,
        ]);

        $response->assertOk();
        Notification::assertNothingSent();
    }

    public function test_valid_reset_token_changes_password_and_is_consumed(): void
    {
        Notification::fake();
        $user = $this->createUser('Alumni', 'alumni@example.test');
        $this->postJson('/api/forgot-password', ['email' => $user->email])->assertOk();
        $token = Notification::sent($user, ResetPassword::class)->first()->token;

        $response = $this->postJson('/api/reset-password', [
            'email' => $user->email,
            'token' => $token,
            'password' => 'new-secure-password',
            'password_confirmation' => 'new-secure-password',
        ]);

        $response->assertOk()
            ->assertJsonPath('status', 'success');
        self::assertTrue(Hash::check('new-secure-password', $user->fresh()->password));
        $this->assertDatabaseMissing('password_reset_tokens', ['email' => $user->email]);
    }

    public function test_reset_token_expires_after_five_minutes(): void
    {
        Notification::fake();
        $user = $this->createUser('Alumni', 'alumni@example.test');
        $requestedAt = now();
        $this->travelTo($requestedAt);

        $this->postJson('/api/forgot-password', ['email' => $user->email])->assertOk();
        $token = Notification::sent($user, ResetPassword::class)->first()->token;
        $this->travelTo($requestedAt->copy()->addMinutes(5)->addSecond());

        $response = $this->postJson('/api/reset-password', [
            'email' => $user->email,
            'token' => $token,
            'password' => 'new-secure-password',
            'password_confirmation' => 'new-secure-password',
        ]);

        $response->assertUnprocessable()
            ->assertJsonPath('message', 'Tautan reset tidak valid atau sudah kedaluwarsa.');
        self::assertTrue(Hash::check('old-secure-password', $user->fresh()->password));
    }

    public function test_reset_token_remains_valid_before_five_minutes(): void
    {
        Notification::fake();
        $user = $this->createUser('Alumni', 'alumni@example.test');
        $requestedAt = now();
        $this->travelTo($requestedAt);

        $this->postJson('/api/forgot-password', ['email' => $user->email])->assertOk();
        $token = Notification::sent($user, ResetPassword::class)->first()->token;
        $this->travelTo($requestedAt->copy()->addMinutes(4)->addSeconds(59));

        $response = $this->postJson('/api/reset-password', [
            'email' => $user->email,
            'token' => $token,
            'password' => 'new-secure-password',
            'password_confirmation' => 'new-secure-password',
        ]);

        $response->assertOk()
            ->assertJsonPath('status', 'success');
        self::assertTrue(Hash::check('new-secure-password', $user->fresh()->password));
    }

    private function createUser(string $roleName, string $email): User
    {
        $role = Role::create(['nama_role' => $roleName]);

        return User::create([
            'username' => $email,
            'email' => $email,
            'password' => 'old-secure-password',
            'role_id' => $role->id,
            'is_active' => true,
        ]);
    }
}
