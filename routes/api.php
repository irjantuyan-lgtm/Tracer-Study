<?php

use App\Http\Controllers\Api\Admin\AccessRightsController;
use App\Http\Controllers\Api\Admin\AdminFakultasProgramStudiController;
use App\Http\Controllers\Api\Admin\AlumniManagementController;
use App\Http\Controllers\Api\Admin\AuditLogController;
// Import Auth Controller
use App\Http\Controllers\Api\Admin\DashboardController;
use App\Http\Controllers\Api\Admin\DosenController;
// Import Controllers dari folder Admin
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
use App\Http\Controllers\Api\Alumni\RiwayatPekerjaanController; // <-- Tambahan Controller Audit Log
// Import Controllers dari folder Alumni
use App\Http\Controllers\Api\Auth\AuthController;
use App\Http\Controllers\Api\Auth\PasswordResetController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| 1. PUBLIC ROUTES (Tanpa Login)
|--------------------------------------------------------------------------
*/
Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:5,1');
Route::post('/forgot-password', [PasswordResetController::class, 'kirimTautanReset'])->middleware('throttle:5,1');
Route::post('/reset-password', [PasswordResetController::class, 'resetPassword'])->middleware('throttle:5,1');

/*
|--------------------------------------------------------------------------
| 2. PROTECTED ROUTES (Wajib Login menggunakan Token)
|--------------------------------------------------------------------------
*/
Route::middleware('auth:sanctum')->group(function () {

    // ==========================================
    // A. UMUM (Semua Role Bisa Akses)
    // ==========================================
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::post('/ubah-password', [PasswordResetController::class, 'ubahPassword']);
    Route::get('/user', function (Request $request) {
        $user = $request->user()->load(['role', 'programStudi', 'dosen', 'alumni.programStudi', 'alumni.riwayatPekerjaan']);
        $user->setAttribute('permissions', $user->permissionNames());

        return $user;
    });

    // ==========================================
    // B. KHUSUS SUPERADMIN (Hak Akses Tertinggi)
    // ==========================================
    Route::middleware('role:Superadmin')->group(function () {
        Route::get('/audit-logs', [AuditLogController::class, 'index']);
        Route::get('/admin/hak-akses', [AccessRightsController::class, 'index'])
            ->name('admin.hak-akses.index');
        Route::put('/admin/hak-akses/{roleId}', [AccessRightsController::class, 'update'])
            ->whereNumber('roleId')
            ->name('admin.hak-akses.update');
    });

    Route::middleware(['role:Superadmin,Admin Fakultas', 'permission'])->group(function () {
        Route::get('/users/export', [UserController::class, 'export'])
            ->name('users.export');
        Route::post('/users/import-row', [UserController::class, 'importRow'])
            ->name('users.import');
        Route::put('/users/{id}/status', [UserController::class, 'updateStatus'])
            ->whereNumber('id')
            ->name('users.status');
        Route::put('/users/{id}/reset-password', [UserController::class, 'resetPassword'])
            ->whereNumber('id')
            ->name('users.reset-password');
        Route::apiResource('users', UserController::class);
    });

    Route::middleware(['role:Admin Fakultas', 'permission'])->prefix('admin-fakultas')->name('admin-fakultas.')->group(function () {
        Route::get('/program-studi', [AdminFakultasProgramStudiController::class, 'index'])
            ->name('program-studi.index');
        Route::post('/program-studi', [AdminFakultasProgramStudiController::class, 'store'])
            ->name('program-studi.store');
        Route::delete('/program-studi/{programStudi}', [AdminFakultasProgramStudiController::class, 'destroy'])
            ->name('program-studi.destroy');
    });

    // ==========================================
    // C. AREA ADMIN (Superadmin, Admin Fakultas, Admin Prodi)
    // ==========================================
    Route::middleware(['role:Superadmin,Admin Fakultas,Admin Prodi', 'permission'])->group(function () {

        // --- Dashboard & Laporan ---
        Route::get('/dashboard/statistik', [DashboardController::class, 'index']);
        Route::get('/laporan/progres', [ExportReportController::class, 'progres']);
        Route::get('/laporan/cetak-progres', [ExportReportController::class, 'cetakPdfProgres']);

        // --- Master Data ---
        Route::apiResource('program-studi', ProgramStudiController::class);
        Route::apiResource('dosen', DosenController::class);
        Route::apiResource('pegawai', PegawaiController::class);

        // --- Manajemen Alumni ---
        Route::post('/alumni/import-excel', [AlumniManagementController::class, 'importExcel']);
        Route::get('/alumni/cetak-akun', [AlumniManagementController::class, 'cetakAkunPdf']); // <-- Rute baru cetak PDF akun
        // Catatan: Route tambah riwayat pekerjaan via admin sudah dihapus karena menyebabkan error sesuai hasil audit

        // --- Kuesioner & Manajemen Periode ---
        Route::get('/kuesioner/{instrumen_id}/pertanyaan', [KuesionerController::class, 'index']);
        Route::post('/kuesioner/{instrumen_id}/pertanyaan', [KuesionerController::class, 'store']);
        Route::put('/pertanyaan/{pertanyaan_id}', [KuesionerController::class, 'update']);
        Route::delete('/pertanyaan/{pertanyaan_id}', [KuesionerController::class, 'destroy']);
        Route::post('/kuesioner/{instrumen_id}/import-soal', [KuesionerController::class, 'importSoalExcel']);
        Route::get('/periode/{periode_id}/respons', [PeriodeResponsController::class, 'index']);
        Route::apiResource('periode', PeriodeTracerController::class);
        Route::post('/periode/{periode_id}/ubah-status', [PeriodeTracerController::class, 'ubahStatus']);

        // --- Permohonan Revisi Kuesioner ---
        Route::get('/permohonan-revisi', [PermohonanRevisiController::class, 'index']);
        Route::post('/permohonan-revisi/{id}/tinjau', [PermohonanRevisiController::class, 'tinjau']);
    });

    // ==========================================
    // D. KHUSUS ALUMNI
    // ==========================================
    Route::middleware(['role:Alumni', 'permission'])->group(function () {

        Route::get('/alumni/settings', [AlumniSettingsController::class, 'show']);
        Route::put('/alumni/settings', [AlumniSettingsController::class, 'update']);

        // Profil
        Route::get('/alumni/profil-saya', [ProfileController::class, 'show']);
        Route::post('/alumni/profil-saya/update', [ProfileController::class, 'update']);
        Route::delete('/alumni/profil-saya/foto', [ProfileController::class, 'destroyPhoto']);

        // Riwayat Pekerjaan
        Route::get('/alumni/pekerjaan', [RiwayatPekerjaanController::class, 'index']);
        Route::post('/alumni/pekerjaan', [RiwayatPekerjaanController::class, 'store']);
        Route::delete('/alumni/pekerjaan/{id}', [RiwayatPekerjaanController::class, 'destroy']);

        // Pengisian Kuesioner Tracer Study
        Route::get('/alumni/kuesioner/soal', [KuesionerSubmissionController::class, 'getSoal']);
        Route::get('/alumni/kuesioner/status', [KuesionerSubmissionController::class, 'getStatusPengisian']);
        Route::get('/alumni/kuesioner/riwayat', [KuesionerSubmissionController::class, 'riwayat']);
        Route::post('/alumni/kuesioner/submit', [KuesionerSubmissionController::class, 'submitJawaban']);

        // Pengajuan Revisi Kuesioner
        Route::post('/alumni/kuesioner/ajukan-revisi', [PengajuanRevisiController::class, 'ajukanRevisi']);
    });

    Route::middleware(['role:Superadmin,Admin Fakultas,Admin Prodi', 'permission'])->group(function () {
        Route::apiResource('alumni', AlumniManagementController::class);
    });
});
