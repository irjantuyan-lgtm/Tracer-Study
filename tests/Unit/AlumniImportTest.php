<?php

namespace Tests\Unit;

use App\Imports\AlumniImport;
use PHPUnit\Framework\TestCase;

class AlumniImportTest extends TestCase
{
    public function test_it_skips_rows_outside_the_admin_program_study(): void
    {
        $import = new AlumniImport(12);

        self::assertNull($import->model(['prodi_id' => 13]));
        self::assertSame(1, $import->getSkippedCount());
        self::assertSame(0, $import->getImportedCount());
    }
}
