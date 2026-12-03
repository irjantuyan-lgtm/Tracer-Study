<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\ProgramStudi;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

class AdminFakultasProgramStudiController extends Controller
{
    public function index(): JsonResponse
    {
        $user = $this->authenticatedUser();
        $assignedIds = $user->programStudiDikelola()->pluck('program_studi.id');

        return response()->json([
            'status' => 'success',
            'data' => [
                'assigned' => $user->programStudiDikelola()
                    ->orderBy('nama_prodi')
                    ->get(['program_studi.id', 'kode_prodi', 'nama_prodi', 'jenjang']),
                'available' => ProgramStudi::query()
                    ->whereNotIn('id', $assignedIds)
                    ->orderBy('nama_prodi')
                    ->get(['id', 'kode_prodi', 'nama_prodi', 'jenjang']),
            ],
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'prodi_ids' => ['required', 'array', 'min:1'],
            'prodi_ids.*' => ['required', 'integer', 'distinct', 'exists:program_studi,id'],
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $user = $this->authenticatedUser();
        $programIds = array_map('intval', $validator->validated()['prodi_ids']);

        DB::transaction(function () use ($user, $programIds): void {
            $user->programStudiDikelola()->syncWithoutDetaching($programIds);
        });

        foreach ($programIds as $programId) {
            AuditLog::catat('Menambahkan prodi ke cakupan Admin Fakultas', 'program_studi', $programId);
        }

        return response()->json([
            'status' => 'success',
            'message' => 'Program studi berhasil ditambahkan ke cakupan Anda.',
            'data' => $user->programStudiDikelola()->orderBy('nama_prodi')->get(),
        ], 200);
    }

    public function destroy(ProgramStudi $programStudi): JsonResponse
    {
        $user = $this->authenticatedUser();
        $detached = $user->programStudiDikelola()->detach($programStudi->id);

        if ($detached === 0) {
            return response()->json(['message' => 'Program studi tersebut tidak ada dalam cakupan Anda.'], 404);
        }

        AuditLog::catat('Menghapus prodi dari cakupan Admin Fakultas', 'program_studi', $programStudi->id);

        return response()->json([
            'status' => 'success',
            'message' => 'Program studi berhasil dikeluarkan dari cakupan Anda.',
        ]);
    }
}
