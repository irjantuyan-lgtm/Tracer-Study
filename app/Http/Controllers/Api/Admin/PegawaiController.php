<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Pegawai;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class PegawaiController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json([
            'status' => 'success',
            'data' => Pegawai::query()->orderBy('nama_lengkap')->get(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'nip' => ['required', 'string', 'max:30', 'unique:pegawais,nip'],
            'nama_lengkap' => ['required', 'string', 'max:150'],
            'unit_kerja' => ['required', 'string', 'max:150'],
            'status_pegawai' => ['required', Rule::in(['Aktif', 'Non-Aktif'])],
        ]);

        $pegawai = Pegawai::create($validated);
        AuditLog::catat('Menambah pegawai', 'pegawais', $pegawai->id);

        return response()->json([
            'status' => 'success',
            'message' => 'Pegawai berhasil ditambahkan.',
            'data' => $pegawai,
        ], 201);
    }

    public function show(Pegawai $pegawai): JsonResponse
    {
        return response()->json(['status' => 'success', 'data' => $pegawai]);
    }

    public function update(Request $request, Pegawai $pegawai): JsonResponse
    {
        $validated = $request->validate([
            'nip' => ['sometimes', 'required', 'string', 'max:30', Rule::unique('pegawais', 'nip')->ignore($pegawai->id)],
            'nama_lengkap' => ['sometimes', 'required', 'string', 'max:150'],
            'unit_kerja' => ['sometimes', 'required', 'string', 'max:150'],
            'status_pegawai' => ['sometimes', 'required', Rule::in(['Aktif', 'Non-Aktif'])],
        ]);

        $pegawai->update($validated);
        AuditLog::catat('Mengubah data pegawai', 'pegawais', $pegawai->id);

        return response()->json([
            'status' => 'success',
            'message' => 'Data pegawai berhasil diperbarui.',
            'data' => $pegawai->fresh(),
        ]);
    }

    public function destroy(Pegawai $pegawai): JsonResponse
    {
        $id = $pegawai->id;
        $pegawai->delete();
        AuditLog::catat('Menghapus data pegawai', 'pegawais', $id);

        return response()->json([
            'status' => 'success',
            'message' => 'Data pegawai berhasil dihapus.',
        ]);
    }
}
