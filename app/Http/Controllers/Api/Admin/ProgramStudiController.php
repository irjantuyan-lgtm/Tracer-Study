<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\ProgramStudi;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

class ProgramStudiController extends Controller
{
    public function index(): JsonResponse
    {
        /** @var User $user */
        $user = $this->authenticatedUser();
        $accessibleProgramIds = $user->accessibleProgramStudiIds();
        $query = ProgramStudi::query()->orderBy('nama_prodi');

        if ($accessibleProgramIds !== null) {
            $query->whereIn('id', $accessibleProgramIds);
        }

        return response()->json(['status' => 'success', 'data' => $query->get()], 200);
    }

    public function store(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $this->authenticatedUser();

        if ($user->role?->nama_role !== 'Superadmin') {
            return response()->json(['message' => 'Hanya Superadmin yang dapat membuat program studi.'], 403);
        }

        $validator = Validator::make($request->all(), [
            'kode_prodi' => 'required|unique:program_studi,kode_prodi',
            'nama_prodi' => 'required|string|max:150',
            'jenjang' => 'required|string|max:50',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $prodi = ProgramStudi::create($validator->validated());
        AuditLog::catat('Menambah program studi', 'program_studi', $prodi->id);

        return response()->json(['status' => 'success', 'message' => 'Prodi berhasil ditambahkan', 'data' => $prodi], 201);
    }

    public function show(int $id): JsonResponse
    {
        /** @var User $user */
        $user = $this->authenticatedUser();

        $accessibleProgramIds = $user->accessibleProgramStudiIds();
        $query = ProgramStudi::query();
        if ($accessibleProgramIds !== null) {
            $query->whereIn('id', $accessibleProgramIds);
        }

        $prodi = $query->find($id);
        if (! $prodi) {
            return response()->json(['message' => 'Program Studi tidak ditemukan'], 404);
        }

        return response()->json(['status' => 'success', 'data' => $prodi], 200);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        /** @var User $user */
        $user = $this->authenticatedUser();

        if ($user->role?->nama_role !== 'Superadmin') {
            return response()->json(['message' => 'Hanya Superadmin yang dapat mengubah program studi.'], 403);
        }

        $prodi = ProgramStudi::find($id);
        if (! $prodi) {
            return response()->json(['message' => 'Program Studi tidak ditemukan'], 404);
        }

        $validator = Validator::make($request->all(), [
            'kode_prodi' => 'unique:program_studi,kode_prodi,'.$id,
            'nama_prodi' => 'string|max:150',
            'jenjang' => 'string|max:50',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $prodi->update($validator->validated());
        AuditLog::catat('Mengubah program studi', 'program_studi', $prodi->id);

        return response()->json(['status' => 'success', 'message' => 'Prodi berhasil diupdate', 'data' => $prodi], 200);
    }

    public function destroy(int $id): JsonResponse
    {
        /** @var User $user */
        $user = $this->authenticatedUser();

        if ($user->role?->nama_role !== 'Superadmin') {
            return response()->json(['message' => 'Hanya Superadmin yang dapat menghapus program studi.'], 403);
        }

        $prodi = ProgramStudi::find($id);
        if (! $prodi) {
            return response()->json(['message' => 'Program Studi tidak ditemukan'], 404);
        }

        $hasRelatedData = $prodi->alumni()->exists()
            || $prodi->dosen()->exists()
            || $prodi->users()->exists()
            || DB::table('periode_tracer')->where('prodi_id', $prodi->id)->exists()
            || DB::table('instrumen_template')->where('prodi_id', $prodi->id)->exists();

        if ($hasRelatedData) {
            return response()->json([
                'message' => 'Program studi tidak dapat dihapus karena masih memiliki data terkait.',
            ], 409);
        }

        $prodi->delete();
        AuditLog::catat('Menghapus program studi', 'program_studi', (int) $id);

        return response()->json(['status' => 'success', 'message' => 'Prodi berhasil dihapus'], 200);
    }
}
