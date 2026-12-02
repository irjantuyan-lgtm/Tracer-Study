<?php

namespace App\Http\Controllers\Api\Alumni;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AlumniSettingsController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        return response()->json([
            'status' => 'success',
            'data' => $request->user()->fresh()->only(['notifikasi_email', 'pengingat_kuesioner']),
        ]);
    }

    public function update(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'notifikasi_email' => ['required', 'boolean'],
            'pengingat_kuesioner' => ['required', 'boolean'],
        ]);

        $user = $request->user();
        $user->update($validated);
        AuditLog::catat('Memperbarui preferensi alumni', 'users', $user->id);

        return response()->json([
            'status' => 'success',
            'message' => 'Preferensi berhasil disimpan.',
            'data' => $user->only(['notifikasi_email', 'pengingat_kuesioner']),
        ]);
    }
}
