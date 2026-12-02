<?php

namespace App\Http\Controllers\Api\Alumni;

use App\Http\Controllers\Controller;
use App\Models\Alumni;
use App\Models\AuditLog;
use App\Models\RiwayatPekerjaan;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

class RiwayatPekerjaanController extends Controller
{
    public function index(): JsonResponse
    {
        $alumni = Alumni::query()->where('user_id', Auth::id())->first();
        if (! $alumni) {
            return response()->json(['message' => 'Data alumni tidak ditemukan'], 404);
        }

        $riwayat = $alumni->riwayatPekerjaan()
            ->orderBy('urutan_data')
            ->orderBy('id')
            ->get();

        return response()->json(['status' => 'success', 'data' => $riwayat]);
    }

    public function store(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'status_pekerjaan' => ['required', 'in:Swasta,Wiraswasta,ASN'],
            'nama_instansi_perusahaan' => ['required', 'string', 'max:150'],
            'jabatan' => ['nullable', 'string', 'max:100'],
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $alumni = Alumni::query()->where('user_id', Auth::id())->first();
        if (! $alumni) {
            return response()->json(['status' => 'error', 'message' => 'Profil alumni tidak ditemukan'], 404);
        }

        $pekerjaan = DB::transaction(function () use ($alumni, $validator): ?RiwayatPekerjaan {
            $lockedAlumni = Alumni::query()->lockForUpdate()->findOrFail($alumni->id);
            $riwayat = $lockedAlumni->riwayatPekerjaan();
            $jumlahData = $riwayat->count();

            if ($jumlahData >= 2) {
                return null;
            }

            return $riwayat->create([
                ...$validator->validated(),
                'urutan_data' => $jumlahData + 1,
            ]);
        });

        if (! $pekerjaan) {
            return response()->json([
                'status' => 'error',
                'message' => 'Maksimal hanya bisa menambahkan 2 riwayat pekerjaan',
            ], 409);
        }

        AuditLog::catat('Menambahkan riwayat pekerjaan', 'riwayat_pekerjaan', $pekerjaan->id);

        return response()->json([
            'status' => 'success',
            'message' => 'Riwayat pekerjaan ditambahkan',
            'data' => $pekerjaan,
        ], 201);
    }

    public function destroy(int $id): JsonResponse
    {
        $deleted = DB::transaction(function () use ($id): bool {
            $alumni = Alumni::query()
                ->where('user_id', Auth::id())
                ->lockForUpdate()
                ->first();

            if (! $alumni) {
                return false;
            }

            $pekerjaan = $alumni->riwayatPekerjaan()->find($id);
            if (! $pekerjaan) {
                return false;
            }

            $pekerjaan->delete();

            $alumni->riwayatPekerjaan()
                ->orderBy('urutan_data')
                ->orderBy('id')
                ->get()
                ->values()
                ->each(function (RiwayatPekerjaan $item, int $index): void {
                    $item->update(['urutan_data' => $index + 1]);
                });

            return true;
        });

        if (! $deleted) {
            return response()->json(['message' => 'Data tidak ditemukan atau bukan milik Anda'], 404);
        }

        AuditLog::catat('Menghapus riwayat pekerjaan', 'riwayat_pekerjaan', $id);

        return response()->json(['status' => 'success', 'message' => 'Riwayat pekerjaan dihapus']);
    }
}
