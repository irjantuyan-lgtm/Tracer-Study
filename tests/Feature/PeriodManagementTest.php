<?php

namespace Tests\Feature;

use App\Models\InstrumenTemplate;
use App\Models\PeriodeTracer;
use App\Models\ProgramStudi;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Tests\TestCase;

class PeriodManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_it_rejects_an_instrument_from_another_program_without_closing_the_existing_period(): void
    {
        $admin = $this->createAdmin();
        $firstProgram = $this->createProgram('IF', 'Informatika');
        $secondProgram = $this->createProgram('SI', 'Sistem Informasi');
        $validInstrument = $this->createInstrument($firstProgram, 'Instrumen Informatika');
        $foreignInstrument = $this->createInstrument($secondProgram, 'Instrumen Sistem Informasi');
        $existingPeriod = $this->createPeriod($firstProgram, $validInstrument, 'Periode saat ini', 'Aktif');

        $this->actingAs($admin)
            ->postJson('/api/periode', [
                'prodi_id' => $firstProgram->id,
                'instrumen_snapshot_id' => $foreignInstrument->id,
                'nama_periode' => 'Periode baru',
                'tahun_periode' => 2026,
                'tanggal_mulai' => '2026-01-01',
                'tanggal_selesai' => '2026-12-31',
                'status' => 'Aktif',
            ])
            ->assertUnprocessable()
            ->assertJsonPath('message', 'Instrumen kuesioner harus berasal dari program studi yang dipilih.');

        $this->assertSame('Aktif', $existingPeriod->fresh()->status);
        $this->assertDatabaseCount('periode_tracer', 1);
    }

    public function test_updating_a_period_to_active_closes_the_other_active_period_for_its_program(): void
    {
        $admin = $this->createAdmin();
        $program = $this->createProgram('IF', 'Informatika');
        $instrument = $this->createInstrument($program, 'Instrumen Informatika');
        $currentPeriod = $this->createPeriod($program, $instrument, 'Periode berjalan', 'Aktif');
        $draftPeriod = $this->createPeriod($program, $instrument, 'Periode draft', 'Draft');

        $this->actingAs($admin)
            ->putJson("/api/periode/{$draftPeriod->id}", ['status' => 'Aktif'])
            ->assertOk()
            ->assertJsonPath('data.status', 'Aktif');

        $this->assertSame('Ditutup', $currentPeriod->fresh()->status);
        $this->assertSame('Aktif', $draftPeriod->fresh()->status);
    }

    public function test_status_endpoint_rejects_reactivating_a_closed_period_with_conflict(): void
    {
        $admin = $this->createAdmin();
        $program = $this->createProgram('IF', 'Informatika');
        $instrument = $this->createInstrument($program, 'Instrumen Informatika');
        $closedPeriod = $this->createPeriod($program, $instrument, 'Periode tertutup', 'Ditutup');

        $this->actingAs($admin)
            ->postJson("/api/periode/{$closedPeriod->id}/ubah-status", ['status' => 'Aktif'])
            ->assertConflict()
            ->assertJsonPath('message', 'Periode yang sudah ditutup tidak dapat diubah statusnya lagi.');

        $this->assertSame('Ditutup', $closedPeriod->fresh()->status);
    }

    public function test_update_endpoint_rejects_changing_the_status_of_a_closed_period_with_conflict(): void
    {
        $admin = $this->createAdmin();
        $program = $this->createProgram('IF', 'Informatika');
        $instrument = $this->createInstrument($program, 'Instrumen Informatika');
        $closedPeriod = $this->createPeriod($program, $instrument, 'Periode tertutup', 'Ditutup');

        $this->actingAs($admin)
            ->putJson("/api/periode/{$closedPeriod->id}", ['status' => 'Diarsipkan'])
            ->assertConflict()
            ->assertJsonPath('message', 'Periode yang sudah ditutup tidak dapat diubah statusnya lagi.');

        $this->assertSame('Ditutup', $closedPeriod->fresh()->status);
    }

    public function test_archived_period_can_be_reactivated_using_the_status_endpoint(): void
    {
        $admin = $this->createAdmin();
        $program = $this->createProgram('IF', 'Informatika');
        $instrument = $this->createInstrument($program, 'Instrumen Informatika');
        $archivedPeriod = $this->createPeriod($program, $instrument, 'Periode arsip', 'Diarsipkan');

        $this->actingAs($admin)
            ->postJson("/api/periode/{$archivedPeriod->id}/ubah-status", ['status' => 'Aktif'])
            ->assertOk()
            ->assertJsonPath('data.status', 'Aktif');

        $this->assertSame('Aktif', $archivedPeriod->fresh()->status);
    }

    public function test_creating_a_period_can_import_questions_into_its_new_instrument_snapshot(): void
    {
        $admin = $this->createAdmin();
        $program = $this->createProgram('IF', 'Informatika');
        $file = UploadedFile::fake()->createWithContent(
            'pertanyaan.csv',
            "urutan,teks_pertanyaan,tipe_jawaban,pilihan_jawaban,wajib_diisi\n1,\"Apa pekerjaan Anda?\",isian_singkat,,Ya\n",
        );

        $response = $this->actingAs($admin)
            ->post('/api/periode', [
                'prodi_id' => $program->id,
                'nama_periode' => 'Tracer Study 2026',
                'tahun_periode' => 2026,
                'tanggal_mulai' => '2026-01-01',
                'tanggal_selesai' => '2026-12-31',
                'status' => 'Draft',
                'file_excel' => $file,
            ], ['Accept' => 'application/json']);

        $response->assertCreated()
            ->assertJsonPath('message', 'Periode dan pertanyaan berhasil dibuat.');

        $period = PeriodeTracer::query()->firstOrFail();
        $this->assertDatabaseHas('instrumen_template', [
            'id' => $period->instrumen_snapshot_id,
            'nama_template' => 'Tracer Study 2026',
            'tipe_pemilik' => 'Snapshot',
            'prodi_id' => $program->id,
        ]);
        $this->assertDatabaseHas('pertanyaan', [
            'instrumen_id' => $period->instrumen_snapshot_id,
            'teks_pertanyaan' => 'Apa pekerjaan Anda?',
            'urutan' => 1,
        ]);
    }

    private function createAdmin(): User
    {
        $role = Role::create(['nama_role' => 'Superadmin']);

        return User::create([
            'username' => 'admin@example.test',
            'email' => 'admin@example.test',
            'password' => 'secure-password',
            'role_id' => $role->id,
            'is_active' => true,
        ]);
    }

    private function createProgram(string $code, string $name): ProgramStudi
    {
        return ProgramStudi::create([
            'kode_prodi' => $code,
            'nama_prodi' => $name,
            'jenjang' => 'S1',
        ]);
    }

    private function createInstrument(ProgramStudi $program, string $name): InstrumenTemplate
    {
        return InstrumenTemplate::create([
            'nama_template' => $name,
            'tipe_pemilik' => 'Snapshot',
            'prodi_id' => $program->id,
        ]);
    }

    private function createPeriod(
        ProgramStudi $program,
        InstrumenTemplate $instrument,
        string $name,
        string $status,
    ): PeriodeTracer {
        return PeriodeTracer::create([
            'prodi_id' => $program->id,
            'nama_periode' => $name,
            'tahun_periode' => 2026,
            'instrumen_snapshot_id' => $instrument->id,
            'tanggal_mulai' => '2026-01-01',
            'tanggal_selesai' => '2026-12-31',
            'status' => $status,
        ]);
    }
}
