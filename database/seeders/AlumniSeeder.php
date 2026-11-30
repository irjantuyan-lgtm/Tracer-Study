<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\User;
use App\Models\Role;
use App\Models\ProgramStudi;
use App\Models\Alumni;
use App\Models\RiwayatPekerjaan;
use Illuminate\Support\Facades\Hash;

class AlumniSeeder extends Seeder
{
    public function run(): void
    {
        // 1. Ambil Role Alumni
        $alumniRole = Role::where('nama_role', 'Alumni')->first();
        if (!$alumniRole) {
            $alumniRole = Role::create(['nama_role' => 'Alumni']);
        }

        // 2. Ambil Prodi Informatika
        $prodi = ProgramStudi::where('kode_prodi', 'IF')->first() 
                 ?? ProgramStudi::first();

        if (!$prodi) {
            $prodi = ProgramStudi::create([
                'kode_prodi' => 'IF',
                'nama_prodi' => 'Informatika',
                'jenjang' => 'S1'
            ]);
        }

        // 3. User & Alumni 1: Dewa Aditya (NIM: 42100001, Email: dewa.aditya@email.com, PW: 123456)
        $userDewa = User::where('username', 'alumni')
            ->orWhere('username', 'dewa.aditya@email.com')
            ->first();

        if ($userDewa) {
            $userDewa->update([
                'password' => Hash::make('123456'),
                'role_id' => $alumniRole->id,
                'prodi_id' => $prodi->id,
                'is_active' => true,
            ]);
        } else {
            $userDewa = User::create([
                'username' => 'dewa.aditya@email.com',
                'password' => Hash::make('123456'),
                'role_id' => $alumniRole->id,
                'prodi_id' => $prodi->id,
                'is_active' => true,
            ]);
        }

        $alumniDewa = Alumni::firstOrCreate(
            ['nim' => '42100001'],
            [
                'user_id' => $userDewa->id,
                'prodi_id' => $prodi->id,
                'nama_lengkap' => 'Dewa Gedhe Putra Aditya',
                'tahun_masuk' => 2020,
                'tahun_lulus' => 2024,
                'email_kontak' => 'dewa.aditya@email.com',
                'no_telepon' => '083870807947',
                'status_alumni' => 'Aktif',
                'akun_ig' => '@dewaaditya',
                'akun_tiktok' => '@dewa.belajar',
                'akun_linkedin' => 'linkedin.com/in/dewaaditya',
                'is_lanjut_studi' => false,
            ]
        );
        if (!$alumniDewa->user_id) {
            $alumniDewa->update(['user_id' => $userDewa->id]);
        }

        RiwayatPekerjaan::firstOrCreate(
            [
                'alumni_id' => $alumniDewa->id,
                'urutan_data' => 1,
            ],
            [
                'status_pekerjaan' => 'Swasta',
                'nama_instansi_perusahaan' => 'PT Nusantara Digital',
                'jabatan' => 'Frontend Developer',
            ]
        );

        RiwayatPekerjaan::firstOrCreate(
            [
                'alumni_id' => $alumniDewa->id,
                'urutan_data' => 2,
            ],
            [
                'status_pekerjaan' => 'Wiraswasta',
                'nama_instansi_perusahaan' => 'Studio Kreasi Bali',
                'jabatan' => 'Web Designer',
            ]
        );

        // 4. User & Alumni 2: Nadia Sari (NIM: 421190018, Email: nadiasari@gmail.com, PW: 123456)
        $userNadia = User::where('username', 'nadiasari')
            ->orWhere('username', 'nadiasari@gmail.com')
            ->first();

        if ($userNadia) {
            $userNadia->update([
                'password' => Hash::make('123456'),
                'role_id' => $alumniRole->id,
                'prodi_id' => $prodi->id,
                'is_active' => true,
            ]);
        } else {
            $userNadia = User::create([
                'username' => 'nadiasari@gmail.com',
                'password' => Hash::make('123456'),
                'role_id' => $alumniRole->id,
                'prodi_id' => $prodi->id,
                'is_active' => true,
            ]);
        }

        $alumniNadia = Alumni::firstOrCreate(
            ['nim' => '421190018'],
            [
                'user_id' => $userNadia->id,
                'prodi_id' => $prodi->id,
                'nama_lengkap' => 'Nadia Sari',
                'tahun_masuk' => 2019,
                'tahun_lulus' => 2023,
                'email_kontak' => 'nadiasari@gmail.com',
                'no_telepon' => '081263217789',
                'status_alumni' => 'Aktif',
                'akun_ig' => '@nadiasari_',
                'akun_tiktok' => '@nadia.tech',
                'akun_linkedin' => 'linkedin.com/in/nadiasari',
                'is_lanjut_studi' => false,
            ]
        );
        if (!$alumniNadia->user_id) {
            $alumniNadia->update(['user_id' => $userNadia->id]);
        }

        RiwayatPekerjaan::firstOrCreate(
            [
                'alumni_id' => $alumniNadia->id,
                'urutan_data' => 1,
            ],
            [
                'status_pekerjaan' => 'Swasta',
                'nama_instansi_perusahaan' => 'PT Bank Mestika Dharma Tbk',
                'jabatan' => 'Software Engineer',
            ]
        );

        // 5. User Akun yang sudah dibuat di Superadmin (misal: putrayasamd80@gmail.com)
        $userCustom = User::where('username', 'putrayasamd80@gmail.com')->first();
        if ($userCustom) {
            $userCustom->update([
                'password' => Hash::make('123456'),
                'role_id' => $alumniRole->id,
                'prodi_id' => $prodi->id,
                'is_active' => true,
            ]);
        } else {
            $userCustom = User::create([
                'username' => 'putrayasamd80@gmail.com',
                'password' => Hash::make('123456'),
                'role_id' => $alumniRole->id,
                'prodi_id' => $prodi->id,
                'is_active' => true,
            ]);
        }

            $alumniCustom = Alumni::firstOrCreate(
                ['user_id' => $userCustom->id],
                [
                    'prodi_id' => $prodi->id,
                    'nim' => '42100002',
                    'nama_lengkap' => 'Putra Yasa',
                    'tahun_masuk' => 2020,
                    'tahun_lulus' => 2024,
                    'email_kontak' => 'putrayasamd80@gmail.com',
                    'no_telepon' => '083870807947',
                    'status_alumni' => 'Aktif',
                    'akun_ig' => '@putrayasa',
                    'akun_linkedin' => 'linkedin.com/in/putrayasa',
                    'is_lanjut_studi' => false,
                ]
            );

            RiwayatPekerjaan::firstOrCreate(
                [
                    'alumni_id' => $alumniCustom->id,
                    'urutan_data' => 1,
                ],
                [
                    'status_pekerjaan' => 'Swasta',
                    'nama_instansi_perusahaan' => 'PT Teknologi Digital Nusantara',
                    'jabatan' => 'Fullstack Developer',
                ]
            );
    }
}
