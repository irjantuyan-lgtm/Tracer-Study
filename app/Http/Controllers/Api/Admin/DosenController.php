<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Dosen;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class DosenController extends Controller
{
    public function index()
    {
        $query = Dosen::with('programStudi');
        $user = $this->authenticatedUser();

        $accessibleProgramIds = $user?->accessibleProgramStudiIds();
        if ($accessibleProgramIds !== null) {
            $query->whereIn('prodi_id', $accessibleProgramIds);
        }

        return response()->json(['status' => 'success', 'data' => $query->get()], 200);
    }

    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'prodi_id' => 'required|exists:program_studi,id',
            'nidn' => 'required|unique:dosen,nidn',
            'nama_lengkap' => 'required|string|max:150',
            'email' => 'nullable|email|max:100',
            'no_telepon' => 'nullable|string|max:20',
            'status_dosen' => 'nullable|in:Aktif,Non-Aktif',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $user = $this->authenticatedUser();
        if ($user && ! $user->canAccessProgramStudi((int) $request->prodi_id)) {
            return response()->json(['message' => 'Anda hanya boleh menambah dosen pada program studi dalam cakupan Anda.'], 403);
        }

        $dosen = Dosen::create($validator->validated());
        AuditLog::catat('Menambah dosen', 'dosen', $dosen->id);

        return response()->json(['status' => 'success', 'message' => 'Dosen berhasil ditambahkan', 'data' => $dosen], 201);
    }

    // METHOD BARU: Untuk melihat detail satu dosen
    public function show($id)
    {
        $query = Dosen::with('programStudi');
        $user = $this->authenticatedUser();

        $accessibleProgramIds = $user?->accessibleProgramStudiIds();
        if ($accessibleProgramIds !== null) {
            $query->whereIn('prodi_id', $accessibleProgramIds);
        }

        $dosen = $query->find($id);
        if (! $dosen) {
            return response()->json(['message' => 'Dosen tidak ditemukan'], 404);
        }

        return response()->json(['status' => 'success', 'data' => $dosen], 200);
    }

    // METHOD BARU: Untuk mengubah data dosen
    public function update(Request $request, $id)
    {
        $user = $this->authenticatedUser();
        $query = Dosen::query();
        $accessibleProgramIds = $user->accessibleProgramStudiIds();
        if ($accessibleProgramIds !== null) {
            $query->whereIn('prodi_id', $accessibleProgramIds);
        }

        $dosen = $query->find($id);
        if (! $dosen) {
            return response()->json(['message' => 'Dosen tidak ditemukan'], 404);
        }

        $validator = Validator::make($request->all(), [
            'prodi_id' => 'exists:program_studi,id',
            'nidn' => 'unique:dosen,nidn,'.$id,
            'nama_lengkap' => 'string|max:150',
            'email' => 'nullable|email|max:100',
            'no_telepon' => 'nullable|string|max:20',
            'status_dosen' => 'nullable|in:Aktif,Non-Aktif',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        if (isset($request->prodi_id)
            && ! $user->canAccessProgramStudi((int) $request->prodi_id)) {
            return response()->json(['message' => 'Anda tidak dapat memindahkan dosen ke program studi di luar cakupan Anda.'], 403);
        }

        $dosen->update($validator->validated());
        AuditLog::catat('Mengubah dosen', 'dosen', $dosen->id);

        return response()->json(['status' => 'success', 'message' => 'Dosen berhasil diupdate', 'data' => $dosen], 200);
    }

    // METHOD BARU: Untuk menghapus data dosen
    public function destroy($id)
    {
        $user = $this->authenticatedUser();
        $query = Dosen::query();
        $accessibleProgramIds = $user->accessibleProgramStudiIds();
        if ($accessibleProgramIds !== null) {
            $query->whereIn('prodi_id', $accessibleProgramIds);
        }

        $dosen = $query->find($id);
        if (! $dosen) {
            return response()->json(['message' => 'Dosen tidak ditemukan'], 404);
        }

        $dosen->delete();
        AuditLog::catat('Menghapus dosen', 'dosen', (int) $id);

        return response()->json(['status' => 'success', 'message' => 'Dosen berhasil dihapus'], 200);
    }
}
