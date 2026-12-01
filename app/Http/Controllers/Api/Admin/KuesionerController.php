<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\InstrumenTemplate;
use App\Models\Pertanyaan;
use App\Imports\PertanyaanImport;
use Maatwebsite\Excel\Facades\Excel;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\Rule;
use App\Models\AuditLog;
use Exception;

class KuesionerController extends Controller
{
    public function index($instrumen_id)
    {
        $instrumen = $this->findAllowedInstrument($instrumen_id);
        if ($instrumen instanceof \Illuminate\Http\JsonResponse) {
            return $instrumen;
        }

        return response()->json([
            'status' => 'success',
            'data' => $instrumen->pertanyaan,
        ]);
    }

    public function store(Request $request, $instrumen_id)
    {
        $instrumen = $this->findAllowedInstrument($instrumen_id);
        if ($instrumen instanceof \Illuminate\Http\JsonResponse) {
            return $instrumen;
        }

        $validator = Validator::make($request->all(), [
            'teks_pertanyaan' => ['required', 'string'],
            'tipe_jawaban' => ['required', 'string', 'max:50'],
            'pilihan_jawaban' => ['nullable', 'array'],
            'pilihan_jawaban.*' => ['string', 'max:255'],
            'is_wajib' => ['required', 'boolean'],
            'urutan' => [
                'required',
                'integer',
                'min:1',
                Rule::unique('pertanyaan', 'urutan')->where('instrumen_id', $instrumen->id),
            ],
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $pertanyaan = $instrumen->pertanyaan()->create($validator->validated());
        AuditLog::catat('Menambah pertanyaan kuesioner', 'pertanyaan', $pertanyaan->id);

        return response()->json(['status' => 'success', 'data' => $pertanyaan], 201);
    }

    public function update(Request $request, $pertanyaan_id)
    {
        $pertanyaan = Pertanyaan::with('instrumen')->find($pertanyaan_id);
        if (!$pertanyaan) {
            return response()->json(['message' => 'Pertanyaan tidak ditemukan'], 404);
        }

        $accessResponse = $this->authorizeInstrument($pertanyaan->instrumen);
        if ($accessResponse) {
            return $accessResponse;
        }

        $validator = Validator::make($request->all(), [
            'teks_pertanyaan' => ['sometimes', 'required', 'string'],
            'tipe_jawaban' => ['sometimes', 'required', 'string', 'max:50'],
            'pilihan_jawaban' => ['nullable', 'array'],
            'pilihan_jawaban.*' => ['string', 'max:255'],
            'is_wajib' => ['sometimes', 'required', 'boolean'],
            'urutan' => [
                'sometimes',
                'required',
                'integer',
                'min:1',
                Rule::unique('pertanyaan', 'urutan')
                    ->where('instrumen_id', $pertanyaan->instrumen_id)
                    ->ignore($pertanyaan->id),
            ],
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $pertanyaan->update($validator->validated());
        AuditLog::catat('Mengubah pertanyaan kuesioner', 'pertanyaan', $pertanyaan->id);

        return response()->json(['status' => 'success', 'data' => $pertanyaan], 200);
    }

    public function destroy($pertanyaan_id)
    {
        $pertanyaan = Pertanyaan::with('instrumen')->find($pertanyaan_id);
        if (!$pertanyaan) {
            return response()->json(['message' => 'Pertanyaan tidak ditemukan'], 404);
        }

        $accessResponse = $this->authorizeInstrument($pertanyaan->instrumen);
        if ($accessResponse) {
            return $accessResponse;
        }

        if ($pertanyaan->jawabanDetail()->exists()) {
            return response()->json(['message' => 'Pertanyaan sudah memiliki jawaban dan tidak dapat dihapus.'], 409);
        }

        $id = $pertanyaan->id;
        $pertanyaan->delete();
        AuditLog::catat('Menghapus pertanyaan kuesioner', 'pertanyaan', $id);

        return response()->json(['status' => 'success', 'message' => 'Pertanyaan berhasil dihapus.']);
    }

    private function findAllowedInstrument($instrumenId)
    {
        $instrumen = InstrumenTemplate::find($instrumenId);
        if (!$instrumen) {
            return response()->json(['message' => 'Instrumen kuesioner tidak ditemukan'], 404);
        }

        $accessResponse = $this->authorizeInstrument($instrumen);
        return $accessResponse ?? $instrumen;
    }

    private function authorizeInstrument(InstrumenTemplate $instrumen): ?\Illuminate\Http\JsonResponse
    {
        $user = Auth::user();
        if ($user && $user->role && $user->role->nama_role === 'Admin Prodi'
            && (int) $instrumen->prodi_id !== (int) $user->prodi_id) {
            return response()->json(['message' => 'Anda tidak berhak mengelola instrumen program studi lain'], 403);
        }

        return null;
    }

    // Fungsi untuk mengunggah dan mengimpor file Excel
    public function importSoalExcel(Request $request, $instrumen_id)
    {
        // 1. Cek apakah ID instrumen (kuesioner) valid
        $instrumen = InstrumenTemplate::find($instrumen_id);
        if (!$instrumen) {
            return response()->json(['message' => 'Instrumen kuesioner tidak ditemukan'], 404);
        }

        $user = Auth::user();
        if ($user && $user->role && $user->role->nama_role === 'Admin Prodi'
            && (int) $instrumen->prodi_id !== (int) $user->prodi_id) {
            return response()->json(['message' => 'Anda tidak berhak mengubah instrumen program studi lain'], 403);
        }

        // 2. Validasi file yang diupload (wajib ada, format excel/csv, max 2MB)
        $validator = Validator::make($request->all(), [
            'file_excel' => 'required|mimes:xlsx,xls,csv|max:2048'
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        try {
            // 3. Eksekusi proses import menggunakan class PertanyaanImport yang kita buat tadi
            Excel::import(new PertanyaanImport($instrumen_id), $request->file('file_excel'));
            AuditLog::catat('Import pertanyaan kuesioner', 'instrumen_template', (int) $instrumen_id);

            return response()->json([
                'status' => 'success',
                'message' => 'Data pertanyaan kuesioner berhasil diimpor dari Excel!'
            ], 200);

        } catch (Exception $e) {
            // Jika ada error saat membaca excel, tangkap di sini
            return response()->json([
                'status' => 'error',
                'message' => 'Gagal mengimpor data. Pastikan format Excel sesuai template.',
                'error_detail' => $e->getMessage()
            ], 500);
        }
    }
}