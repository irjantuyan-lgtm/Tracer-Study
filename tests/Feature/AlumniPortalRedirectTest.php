<?php

namespace Tests\Feature;

use Tests\TestCase;

class AlumniPortalRedirectTest extends TestCase
{
    public function test_alumni_login_url_redirects_to_the_shared_login(): void
    {
        $this->get('/alumni')->assertRedirect('/');
    }

    public function test_nested_alumni_url_redirects_to_the_shared_login(): void
    {
        $this->get('/alumni/dashboard')->assertRedirect('/');
    }
}
