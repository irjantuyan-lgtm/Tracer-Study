<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DemoLoginFallbackTest extends TestCase
{
    use RefreshDatabase;

    public function test_demo_credentials_do_not_create_accounts_or_sample_alumni_on_login(): void
    {
        $this->postJson('/api/login', [
            'login_id' => 'putrayasamd80@gmail.com',
            'password' => '123456',
        ])->assertUnauthorized();

        $this->assertDatabaseCount('users', 0);
        $this->assertDatabaseCount('alumni', 0);
        $this->assertDatabaseCount('roles', 0);
        $this->assertDatabaseCount('program_studi', 0);
    }

    public function test_partial_username_does_not_authenticate_an_account(): void
    {
        $this->postJson('/api/login', [
            'login_id' => 'putrayasa',
            'password' => '123456',
        ])->assertUnauthorized();

        $this->assertDatabaseCount('users', 0);
    }
}
