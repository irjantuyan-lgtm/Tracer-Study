<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;

class UserController extends Controller
{
    public function index(): JsonResponse
    {
        $users = $this->manageableUsersQuery()->get();

        return response()->json(['status' => 'success', 'data' => $users], 200);
    }

    public function store(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'username' => 'required|unique:users,username',
            'email' => 'nullable|email|unique:users,email',
            'password' => 'required|min:6',
            'role_id' => 'required|exists:roles,id',
            'is_active' => 'boolean',
            'prodi_id' => 'nullable|integer|exists:program_studi,id',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $data = $validator->validated();
        $role = Role::findOrFail($data['role_id']);
        if (! in_array($role->nama_role, $this->manageableRoleNames(), true)) {
            return response()->json(['message' => 'Anda tidak berhak membuat akun dengan role tersebut.'], 403);
        }

        if ($role->nama_role === 'Admin Prodi' && empty($data['prodi_id'])) {
            return response()->json([
                'errors' => ['prodi_id' => ['Pilih program studi untuk akun Admin Prodi.']],
            ], 422);
        }

        $authUser = $this->authenticatedUser();
        if ($role->nama_role === 'Admin Prodi'
            && $authUser?->role?->nama_role === 'Admin Fakultas'
            && ! $authUser->canAccessProgramStudi((int) $data['prodi_id'])) {
            return response()->json([
                'message' => 'Anda hanya dapat membuat Admin Prodi untuk program studi dalam cakupan Anda.',
            ], 403);
        }

        if ($role->nama_role !== 'Admin Prodi') {
            $data['prodi_id'] = null;
        }

        if (empty($data['email']) && filter_var($data['username'], FILTER_VALIDATE_EMAIL)) {
            $data['email'] = $data['username'];
        }
        $data['password'] = Hash::make($request->password);

        $user = User::create($data);
        AuditLog::catat('Menambah user', 'users', $user->id);

        return response()->json([
            'status' => 'success',
            'message' => 'User berhasil dibuat',
            'data' => $user->load(['role', 'programStudi']),
        ], 201);
    }

    public function show(int $id): JsonResponse
    {
        $user = $this->manageableUsersQuery()->find($id);
        if (! $user) {
            return response()->json(['message' => 'User tidak ditemukan'], 404);
        }

        return response()->json(['status' => 'success', 'data' => $user], 200);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $user = $this->manageableUsersQuery()->find($id);
        if (! $user) {
            return response()->json(['message' => 'User tidak ditemukan'], 404);
        }

        $validator = Validator::make($request->all(), [
            'username' => 'unique:users,username,'.$id,
            'email' => 'nullable|email|unique:users,email,'.$id,
            'password' => 'nullable|min:6',
            'role_id' => 'exists:roles,id',
            'is_active' => 'boolean',
            'prodi_id' => 'sometimes|nullable|integer|exists:program_studi,id',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $data = $validator->validated();
        $role = Role::findOrFail($data['role_id'] ?? $user->role_id);
        if (! in_array($role->nama_role, $this->manageableRoleNames(), true)) {
            return response()->json(['message' => 'Anda tidak berhak menetapkan role tersebut.'], 403);
        }

        if ($role->nama_role === 'Admin Prodi') {
            $data['prodi_id'] = $data['prodi_id'] ?? $user->prodi_id;
            if (empty($data['prodi_id'])) {
                return response()->json([
                    'errors' => ['prodi_id' => ['Pilih program studi untuk akun Admin Prodi.']],
                ], 422);
            }
        } else {
            $data['prodi_id'] = null;
        }

        if (! array_key_exists('email', $data)
            && isset($data['username'])
            && filter_var($data['username'], FILTER_VALIDATE_EMAIL)) {
            $data['email'] = $data['username'];
        }
        // Jika password diisi, berarti mau ganti password. Jika kosong, abaikan.
        if ($request->filled('password')) {
            $data['password'] = Hash::make($request->password);
        } else {
            unset($data['password']);
        }

        $user->update($data);
        AuditLog::catat('Mengubah user', 'users', $user->id);

        return response()->json([
            'status' => 'success',
            'message' => 'Data User berhasil diupdate',
            'data' => $user->fresh()->load(['role', 'programStudi']),
        ], 200);
    }

    public function destroy(int $id): JsonResponse
    {
        $user = $this->manageableUsersQuery()->find($id);
        if (! $user) {
            return response()->json(['message' => 'User tidak ditemukan'], 404);
        }

        // Mencegah admin menghapus dirinya sendiri
        if (Auth::id() == $id) {
            return response()->json(['status' => 'error', 'message' => 'Anda tidak bisa menghapus akun Anda sendiri!'], 403);
        }

        $user->delete();
        AuditLog::catat('Menghapus user', 'users', (int) $id);

        return response()->json(['status' => 'success', 'message' => 'User berhasil dihapus'], 200);
    }

    /**
     * @return array<int, string>
     */
    private function manageableRoleNames(): array
    {
        return match ($this->authenticatedUser()?->role?->nama_role) {
            'Superadmin' => ['Admin Fakultas', 'Admin Prodi'],
            'Admin Fakultas' => ['Admin Prodi'],
            default => [],
        };
    }

    private function manageableUsersQuery(): Builder
    {
        $query = User::query()
            ->with(['role', 'programStudi'])
            ->whereHas('role', fn (Builder $query) => $query->whereIn(
                'nama_role',
                $this->manageableRoleNames(),
            ));

        $user = $this->authenticatedUser();
        if ($user?->role?->nama_role === 'Admin Fakultas') {
            $query->whereIn('prodi_id', $user->accessibleProgramStudiIds() ?? []);
        }

        return $query;
    }
}
