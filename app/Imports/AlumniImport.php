<?php

namespace App\Imports;

use App\Models\Alumni;
use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;
use Maatwebsite\Excel\Concerns\ToModel;
use Maatwebsite\Excel\Concerns\WithHeadingRow;
use Throwable;

class AlumniImport implements ToModel, WithHeadingRow
{
    protected int $imported = 0;

    protected int $skipped = 0;

    /**
     * @var array<int, string>
     */
    protected array $errors = [];

    public function __construct(private readonly ?int $prodiId = null) {}

    public function getImportedCount(): int
    {
        return $this->imported;
    }

    public function getSkippedCount(): int
    {
        return $this->skipped;
    }

    /**
     * @return array<int, string>
     */
    public function getErrors(): array
    {
        return $this->errors;
    }

    /**
     * @return Model|null
     */
    public function model(array $row)
    {
        $validator = Validator::make($row, [
            'prodi_id' => ['required', 'integer', 'exists:program_studi,id'],
            'nim' => ['required', 'string', 'max:20'],
            'nama_lengkap' => ['required', 'string', 'max:150'],
            'tahun_lulus' => ['required', 'integer', 'min:1900', 'max:'.(now()->year + 1)],
            'email' => ['required', 'email', 'max:100'],
            'password' => ['required', 'string', 'min:8'],
        ]);

        if ($validator->fails()) {
            $this->skip('Data alumni tidak lengkap atau tidak valid.');

            return null;
        }

        $validated = $validator->validated();

        if ($this->prodiId !== null && (int) $validated['prodi_id'] !== $this->prodiId) {
            $this->skip('Alumni berada di luar program studi yang dapat Anda kelola.');

            return null;
        }

        $userExists = User::query()
            ->where('username', $validated['email'])
            ->orWhere('email', $validated['email'])
            ->exists();
        $alumniExists = Alumni::query()->where('nim', $validated['nim'])->exists();

        if ($userExists || $alumniExists) {
            $this->skip('Email atau NIM sudah terdaftar.');

            return null;
        }

        try {
            DB::transaction(function () use ($validated): void {
                $roleAlumni = Role::query()->where('nama_role', 'Alumni')->firstOrFail();

                $user = User::create([
                    'username' => $validated['email'],
                    'email' => $validated['email'],
                    'password' => Hash::make($validated['password']),
                    'role_id' => $roleAlumni->id,
                    'is_active' => true,
                ]);

                Alumni::create([
                    'user_id' => $user->id,
                    'prodi_id' => $validated['prodi_id'],
                    'nim' => $validated['nim'],
                    'nama_lengkap' => $validated['nama_lengkap'],
                    'tahun_lulus' => $validated['tahun_lulus'],
                    'email_kontak' => $validated['email'],
                ]);
            });

            $this->imported++;

            return null;
        } catch (Throwable $exception) {
            report($exception);
            $this->skip('Data alumni gagal disimpan karena terjadi kesalahan.');

            return null;
        }
    }

    private function skip(string $message): void
    {
        $this->skipped++;

        if (count($this->errors) < 50) {
            $this->errors[] = $message;
        }
    }
}
