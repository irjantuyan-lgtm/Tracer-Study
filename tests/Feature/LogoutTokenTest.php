<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class LogoutTokenTest extends TestCase
{
    use RefreshDatabase;

    public function test_logout_revokes_the_current_personal_access_token(): void
    {
        $role = Role::create(['nama_role' => 'Superadmin']);
        $user = User::create([
            'username' => 'admin@example.test',
            'email' => 'admin@example.test',
            'password' => 'secure-password',
            'role_id' => $role->id,
            'is_active' => true,
        ]);
        $token = $user->createToken('test-token');
        $tokenId = $token->accessToken->id;

        $this->withToken($token->plainTextToken)
            ->postJson('/api/logout')
            ->assertOk()
            ->assertJsonPath('status', 'success');

        $this->assertDatabaseMissing('personal_access_tokens', ['id' => $tokenId]);
    }
}
