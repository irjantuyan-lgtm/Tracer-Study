<?php

namespace Tests\Feature;

use App\Imports\AlumniImport;
use App\Models\ProgramStudi;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AlumniImportTest extends TestCase
{
    use RefreshDatabase;

    public function test_it_skips_rows_outside_the_admin_program_study(): void
    {
        $allowedProgram = $this->createProgram('IF');
        $otherProgram = $this->createProgram('SI');
        $import = new AlumniImport($allowedProgram->id);

        self::assertNull($import->model([
            'prodi_id' => $otherProgram->id,
            'nim' => 'SI-001',
            'nama_lengkap' => 'Alumni Sistem Informasi',
            'tahun_lulus' => 2024,
            'email' => 'alumni@example.test',
            'password' => 'safe-password',
        ]));
        self::assertSame(1, $import->getSkippedCount());
        self::assertSame(0, $import->getImportedCount());
    }

    private function createProgram(string $code): ProgramStudi
    {
        return ProgramStudi::create([
            'kode_prodi' => $code,
            'nama_prodi' => $code,
            'jenjang' => 'S1',
        ]);
    }
}
