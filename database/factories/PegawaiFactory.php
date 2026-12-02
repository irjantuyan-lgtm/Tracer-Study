<?php

namespace Database\Factories;

use App\Models\Pegawai;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Pegawai>
 */
class PegawaiFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'nip' => fake()->unique()->numerify('PGW-####'),
            'nama_lengkap' => fake()->name(),
            'unit_kerja' => fake()->jobTitle(),
            'status_pegawai' => 'Aktif',
        ];
    }
}
