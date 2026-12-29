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
use Symfony\Component\HttpFoundation\StreamedResponse;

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
            'username' => 'required|string|max:255|unique:users,username',
            'email' => 'nullable|email|unique:users,email',
            'password' => 'required|min:6',
            'role_id' => 'required|exists:roles,id',
            'is_active' => 'boolean',
            'prodi_id' => 'nullable|integer|exists:program_studi,id',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        return $this->createUser($validator->validated());
    }

    public function importRow(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'username' => ['required', 'string', 'max:255', 'unique:users,username'],
            'password' => ['required', 'string', 'min:6'],
            'role_id' => ['required', 'exists:roles,id'],
            'is_active' => ['sometimes', 'boolean'],
            'prodi_id' => ['nullable', 'integer', 'exists:program_studi,id'],
        ]);

        return $this->createUser($validated);
    }

    public function export(Request $request): StreamedResponse
    {
        $filters = $request->validate([
            'role_id' => ['nullable', 'integer', 'exists:roles,id'],
            'prodi_id' => ['nullable', 'integer', 'exists:program_studi,id'],
            'search' => ['nullable', 'string', 'max:255'],
        ]);
        $users = $this->manageableUsersQuery()
            ->with(['alumni', 'dosen'])
            ->when(
                $filters['role_id'] ?? null,
                fn (Builder $query, int $roleId): Builder => $query->where('role_id', $roleId),
            )
            ->when(
                $filters['prodi_id'] ?? null,
                fn (Builder $query, int $programId): Builder => $query->where('prodi_id', $programId),
            )
            ->when($filters['search'] ?? null, function (Builder $query, string $search): Builder {
                return $query->where(function (Builder $query) use ($search): void {
                    $query->where('username', 'like', '%'.$search.'%')
                        ->orWhereHas('alumni', fn (Builder $alumniQuery) => $alumniQuery
                            ->where('nama_lengkap', 'like', '%'.$search.'%'))
                        ->orWhereHas('dosen', fn (Builder $dosenQuery) => $dosenQuery
                            ->where('nama_lengkap', 'like', '%'.$search.'%'));
                });
            })
            ->orderBy('username')
            ->get();

        return response()->streamDownload(function () use ($users): void {
            $output = fopen('php://output', 'w');
            if ($output === false) {
                throw new \RuntimeException('Tidak dapat menyiapkan file ekspor pengguna.');
            }

            fwrite($output, "\xEF\xBB\xBF");
            fputcsv($output, ['Nama', 'Username', 'Role', 'Prodi', 'Jabatan', 'Status'], ',', '"', '');
            foreach ($users as $user) {
                fputcsv($output, [
                    $this->safeCsvValue($user->alumni?->nama_lengkap ?? $user->dosen?->nama_lengkap ?? ''),
                    $this->safeCsvValue($user->username),
                    $this->safeCsvValue($user->role?->nama_role ?? ''),
                    $this->safeCsvValue($user->programStudi?->nama_prodi ?? ''),
                    $this->safeCsvValue($user->dosen?->jabatan ?? ''),
                    $user->is_active ? 'Aktif' : 'Nonaktif',
                ], ',', '"', '');
            }

            fclose($output);
        }, 'Data_Manajemen_User.csv', [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    public function updateStatus(Request $request, int $id): JsonResponse
    {
        $user = $this->manageableUsersQuery()->find($id);
        if (! $user) {
            return response()->json(['message' => 'User tidak ditemukan'], 404);
        }

        $validated = $request->validate([
            'is_active' => ['required', 'boolean'],
        ]);

        $user->update($validated);
        if (! $validated['is_active']) {
            $user->tokens()->delete();
        }
        AuditLog::catat(
            $validated['is_active'] ? 'Mengaktifkan akun user' : 'Menonaktifkan akun user',
            'users',
            $user->id,
        );

        return response()->json([
            'status' => 'success',
            'message' => $validated['is_active'] ? 'Akun berhasil diaktifkan.' : 'Akun berhasil dinonaktifkan.',
            'data' => $user->fresh()->load(['role', 'programStudi']),
        ]);
    }

    public function resetPassword(Request $request, int $id): JsonResponse
    {
        $user = $this->manageableUsersQuery()->find($id);
        if (! $user) {
            return response()->json(['message' => 'User tidak ditemukan'], 404);
        }

        $validated = $request->validate([
            'password' => ['required', 'string', 'min:6', 'confirmed'],
        ]);

        $user->update(['password' => Hash::make($validated['password'])]);
        $user->tokens()->delete();
        AuditLog::catat('Mereset kata sandi user', 'users', $user->id);

        return response()->json([
            'status' => 'success',
            'message' => 'Kata sandi berhasil direset. User perlu login kembali.',
        ]);
    }

    private function createUser(array $data): JsonResponse
    {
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
        $data['password'] = Hash::make($data['password']);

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
            'role_id' => 'exists:roles,id',
            'prodi_id' => 'sometimes|nullable|integer|exists:program_studi,id',
            'password' => 'prohibited',
            'is_active' => 'prohibited',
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

    private function safeCsvValue(string $value): string
    {
        return preg_match('/^[=+\-@\t\r]/', $value) === 1 ? "'".$value : $value;
    }
}
