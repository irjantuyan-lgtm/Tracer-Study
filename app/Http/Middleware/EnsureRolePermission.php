<?php

namespace App\Http\Middleware;

use App\Http\Controllers\Api\Admin\AdminFakultasProgramStudiController;
use App\Http\Controllers\Api\Admin\AlumniManagementController;
use App\Http\Controllers\Api\Admin\DashboardController;
use App\Http\Controllers\Api\Admin\DosenController;
use App\Http\Controllers\Api\Admin\ExportReportController;
use App\Http\Controllers\Api\Admin\KuesionerController;
use App\Http\Controllers\Api\Admin\PegawaiController;
use App\Http\Controllers\Api\Admin\PeriodeResponsController;
use App\Http\Controllers\Api\Admin\PeriodeTracerController;
use App\Http\Controllers\Api\Admin\PermohonanRevisiController;
use App\Http\Controllers\Api\Admin\ProgramStudiController;
use App\Http\Controllers\Api\Admin\UserController;
use App\Http\Controllers\Api\Alumni\AlumniSettingsController;
use App\Http\Controllers\Api\Alumni\KuesionerSubmissionController;
use App\Http\Controllers\Api\Alumni\PengajuanRevisiController;
use App\Http\Controllers\Api\Alumni\ProfileController;
use App\Http\Controllers\Api\Alumni\RiwayatPekerjaanController;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureRolePermission
{
    private const ACTION_PERMISSIONS = [
        DashboardController::class => [
            'index' => 'dashboard.lihat',
        ],
        ExportReportController::class => [
            'progres' => 'laporan.lihat',
            'cetakPdfProgres' => 'laporan.export',
        ],
        ProgramStudiController::class => [
            'index' => 'prodi.lihat',
            'show' => 'prodi.lihat',
            'store' => 'prodi.tambah',
            'update' => 'prodi.ubah',
            'destroy' => 'prodi.hapus',
        ],
        AdminFakultasProgramStudiController::class => [
            'index' => 'prodi.lihat',
            'store' => 'prodi.cakupan',
            'destroy' => 'prodi.cakupan',
        ],
        DosenController::class => [
            'index' => 'dosen.lihat',
            'show' => 'dosen.lihat',
            'store' => 'dosen.tambah',
            'update' => 'dosen.ubah',
            'destroy' => 'dosen.hapus',
        ],
        PegawaiController::class => [
            'index' => 'pegawai.lihat',
            'show' => 'pegawai.lihat',
            'store' => 'pegawai.tambah',
            'update' => 'pegawai.ubah',
            'destroy' => 'pegawai.hapus',
        ],
        AlumniManagementController::class => [
            'index' => 'alumni.lihat',
            'show' => 'alumni.lihat',
            'store' => 'alumni.tambah',
            'update' => 'alumni.ubah',
            'destroy' => 'alumni.hapus',
            'importExcel' => 'alumni.import',
            'cetakAkunPdf' => 'alumni.export',
        ],
        KuesionerController::class => [
            'index' => 'kuesioner.lihat',
            'store' => 'kuesioner.tambah',
            'update' => 'kuesioner.ubah',
            'destroy' => 'kuesioner.hapus',
            'importSoalExcel' => 'kuesioner.import',
        ],
        PeriodeResponsController::class => [
            'index' => 'kuesioner.lihat',
        ],
        PeriodeTracerController::class => [
            'index' => 'periode.lihat',
            'show' => 'periode.lihat',
            'store' => 'periode.tambah',
            'update' => 'periode.ubah',
            'destroy' => 'periode.hapus',
            'ubahStatus' => 'periode.ubah_status',
        ],
        PermohonanRevisiController::class => [
            'index' => 'kuesioner.lihat',
            'tinjau' => 'kuesioner.revisi',
        ],
        UserController::class => [
            'index' => 'users.lihat',
            'show' => 'users.lihat',
            'store' => 'users.tambah',
            'importRow' => 'users.import',
            'update' => 'users.ubah',
            'updateStatus' => 'users.status',
            'resetPassword' => 'users.reset_password',
            'destroy' => 'users.hapus',
            'export' => 'users.export',
        ],
        AlumniSettingsController::class => [
            'show' => 'alumni.pengaturan.lihat',
            'update' => 'alumni.pengaturan.ubah',
        ],
        ProfileController::class => [
            'show' => 'alumni.profil.lihat',
            'update' => 'alumni.profil.ubah',
        ],
        RiwayatPekerjaanController::class => [
            'index' => 'alumni.pekerjaan.lihat',
            'store' => 'alumni.pekerjaan.tambah',
            'destroy' => 'alumni.pekerjaan.hapus',
        ],
        KuesionerSubmissionController::class => [
            'getSoal' => 'alumni.kuesioner.lihat',
            'getStatusPengisian' => 'alumni.kuesioner.lihat',
            'riwayat' => 'alumni.kuesioner.riwayat',
            'submitJawaban' => 'alumni.kuesioner.submit',
        ],
        PengajuanRevisiController::class => [
            'ajukanRevisi' => 'alumni.kuesioner.revisi',
        ],
    ];

    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        if (! $user || ! $user->role) {
            return response()->json([
                'status' => 'error',
                'message' => 'Akses ditolak. Anda belum login.',
            ], 401);
        }

        if ($user->role->nama_role === 'Superadmin') {
            return $next($request);
        }

        $route = $request->route();
        $controller = $route?->getControllerClass();
        $action = $route?->getActionMethod();
        $permission = $controller && $action
            ? (self::ACTION_PERMISSIONS[$controller][$action] ?? null)
            : null;

        if (! $permission) {
            return response()->json([
                'status' => 'error',
                'message' => 'Izin untuk aksi ini belum terdaftar.',
            ], 403);
        }

        if (! $user->hasPermission($permission)) {
            return response()->json([
                'status' => 'error',
                'message' => 'Akses ditolak. Role Anda tidak memiliki izin untuk aksi ini.',
            ], 403);
        }

        return $next($request);
    }
}
