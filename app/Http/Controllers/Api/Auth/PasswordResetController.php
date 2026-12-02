<?php

namespace App\Http\Controllers\Api\Auth;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

class PasswordResetController extends Controller
{
    private const RECOVERABLE_ROLES = ['Admin Fakultas', 'Admin Prodi', 'Alumni'];

    public function kirimTautanReset(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email'],
        ]);

        if (config('mail.default') === 'log') {
            return response()->json([
                'status' => 'error',
                'message' => 'Pengiriman email belum dikonfigurasi. Atur MAIL_MAILER dan kredensial penyedia email terlebih dahulu.',
            ], 503);
        }

        $user = User::query()
            ->where('email', $validated['email'])
            ->where('is_active', true)
            ->whereHas('role', function ($query): void {
                $query->whereIn('nama_role', self::RECOVERABLE_ROLES);
            })
            ->first();

        if ($user) {
            Password::broker()->sendResetLink(['email' => $user->email]);
        }

        return response()->json([
            'status' => 'success',
            'message' => 'Jika email sesuai dengan akun yang dapat dipulihkan, tautan reset akan dikirim.',
        ]);
    }

    public function resetPassword(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email'],
            'token' => ['required', 'string'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        $eligibleUser = User::query()
            ->where('email', $validated['email'])
            ->where('is_active', true)
            ->whereHas('role', function ($query): void {
                $query->whereIn('nama_role', self::RECOVERABLE_ROLES);
            })
            ->exists();

        if (! $eligibleUser) {
            return response()->json([
                'status' => 'error',
                'message' => 'Tautan reset tidak valid atau sudah kedaluwarsa.',
            ], 422);
        }

        $status = Password::broker()->reset($validated, function (User $user, string $password): void {
            $user->forceFill([
                'password' => $password,
                'remember_token' => Str::random(60),
            ])->save();

            $user->tokens()->delete();
            AuditLog::catat('Reset password melalui email', 'users', $user->id, $user->id);
        });

        if ($status !== Password::PASSWORD_RESET) {
            return response()->json([
                'status' => 'error',
                'message' => 'Tautan reset tidak valid atau sudah kedaluwarsa.',
            ], 422);
        }

        return response()->json([
            'status' => 'success',
            'message' => 'Password berhasil direset. Silakan masuk dengan password baru.',
        ]);
    }

    // Fungsi untuk user mengganti passwordnya sendiri saat sedang login
    public function ubahPassword(Request $request)
    {
        // Validasi input
        $validator = Validator::make($request->all(), [
            'password_lama' => 'required|string',
            'password_baru' => 'required|string|min:6|confirmed', // 'confirmed' berarti wajib ada input 'password_baru_confirmation' di frontend
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        /** @var User $user */
        $user = Auth::user();

        // Cek apakah password lama yang dimasukkan benar
        if (! Hash::check($request->password_lama, $user->password)) {
            return response()->json([
                'status' => 'error',
                'message' => 'Password lama yang Anda masukkan salah!',
            ], 400);
        }

        // Jika benar, update dengan password baru
        $user->update([
            'password' => Hash::make($request->password_baru),
        ]);

        AuditLog::catat('Mengubah password', 'users', $user->id);

        return response()->json([
            'status' => 'success',
            'message' => 'Password berhasil diperbarui! Silakan gunakan password baru pada login berikutnya.',
        ], 200);
    }
}
