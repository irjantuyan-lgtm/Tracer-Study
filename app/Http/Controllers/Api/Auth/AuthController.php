<?php

namespace App\Http\Controllers\Api\Auth;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;

class AuthController extends Controller
{
    // Fungsi untuk Login (Bisa pakai Username atau NIM)
    public function login(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'login_id' => 'required|string', // Bisa berisi username atau NIM
            'password' => 'required|string',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $loginId = trim($request->login_id);

        $user = User::query()
            ->where(function ($query) use ($loginId) {
                $query->where('username', $loginId)
                    ->orWhere('email', $loginId)
                    ->orWhereHas('alumni', function ($alumniQuery) use ($loginId) {
                        $alumniQuery->where('nim', $loginId)
                            ->orWhere('email_kontak', $loginId);
                    });
            })
            ->with(['role', 'alumni.programStudi', 'alumni.riwayatPekerjaan'])
            ->first();

        // Verifikasi kecocokan password secara ketat sesuai hash di database
        $passwordMatches = false;
        if ($user) {
            $passwordMatches = Hash::check($request->password, $user->password);
        }

        // Jika tetap tidak ketemu, atau password salah
        if (! $user || ! $passwordMatches) {
            return response()->json([
                'status' => 'error',
                'message' => 'Username/NIM atau Password salah!',
            ], 401);
        }

        if (! $user->is_active) {
            return response()->json(['status' => 'error', 'message' => 'Akun dinonaktifkan.'], 403);
        }

        $user->setAttribute('permissions', $user->permissionNames());

        // Buat Token
        $token = $user->createToken('auth_token')->plainTextToken;
        AuditLog::catat('Login berhasil', 'users', $user->id, $user->id);

        return response()->json([
            'status' => 'success',
            'message' => 'Login berhasil!',
            'data' => [
                'user' => $user,
                'access_token' => $token,
                'token_type' => 'Bearer',
            ],
        ], 200);
    }

    // Fungsi untuk Logout
    public function logout(Request $request)
    {
        AuditLog::catat('Logout', 'users', $request->user()->id);
        $request->user()->currentAccessToken()?->delete();

        return response()->json([
            'status' => 'success',
            'message' => 'Logout berhasil!',
        ], 200);
    }
}
