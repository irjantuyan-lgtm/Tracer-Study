<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\InstrumenTemplate;
use App\Models\PeriodeTracer;
use App\Models\ProgramStudi;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

class PeriodeTracerController extends Controller
{
    public function index()
    {
        $query = PeriodeTracer::with(['programStudi', 'instrumenSnapshot']);
        $user = Auth::user();

        if ($user && $user->role && $user->role->nama_role === 'Admin Prodi') {
            $query->where('prodi_id', $user->prodi_id);
        }

        $periode = $query->get();

        return response()->json(['status' => 'success', 'data' => $periode], 200);
    }

    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'prodi_id' => 'required|exists:program_studi,id', // Tambahan Validasi Wajib
            'instrumen_snapshot_id' => 'required|exists:instrumen_template,id', // Tambahan Validasi Wajib
            'nama_periode' => 'required|string|max:150',
            'tahun_periode' => 'required|integer',
            'tanggal_mulai' => 'required|date',
            'tanggal_selesai' => 'required|date|after_or_equal:tanggal_mulai',
            'status' => 'required|in:Draft,Aktif,Ditutup,Diarsipkan', // Disesuaikan dengan Enum Database
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $user = Auth::user();
        if ($user && $user->role && $user->role->nama_role === 'Admin Prodi' && (int) $request->prodi_id !== (int) $user->prodi_id) {
            return response()->json(['message' => 'Anda hanya boleh mengelola periode pada program studi Anda sendiri'], 403);
        }

        if ($user && $user->role && $user->role->nama_role === 'Admin Prodi'
            && InstrumenTemplate::whereKey($request->instrumen_snapshot_id)
                ->whereNotNull('prodi_id')
                ->where('prodi_id', '!=', $user->prodi_id)
                ->exists()) {
            return response()->json(['message' => 'Instrumen kuesioner bukan milik program studi Anda'], 403);
        }

        $validated = $validator->validated();
        if (! $this->instrumentMatchesProgram(
            (int) $validated['instrumen_snapshot_id'],
            (int) $validated['prodi_id'],
        )) {
            return response()->json([
                'message' => 'Instrumen kuesioner harus berasal dari program studi yang dipilih.',
            ], 422);
        }

        $periode = DB::transaction(function () use ($validated): PeriodeTracer {
            if ($validated['status'] === 'Aktif') {
                $this->closeActivePeriodsForProgram((int) $validated['prodi_id']);
            }

            return PeriodeTracer::create($validated);
        });

        AuditLog::catat('Membuat periode tracer', 'periode_tracer', $periode->id);

        return response()->json(['status' => 'success', 'message' => 'Periode berhasil dibuat', 'data' => $periode], 201);
    }

    public function show($id)
    {
        $query = PeriodeTracer::with('instrumenSnapshot');
        $user = Auth::user();

        if ($user && $user->role && $user->role->nama_role === 'Admin Prodi') {
            $query->where('prodi_id', $user->prodi_id);
        }

        $periode = $query->find($id);
        if (! $periode) {
            return response()->json(['message' => 'Periode tidak ditemukan'], 404);
        }

        return response()->json(['status' => 'success', 'data' => $periode], 200);
    }

    public function ubahStatus(Request $request, $periode_id)
    {
        $validator = Validator::make($request->all(), [
            'status' => 'required|in:Draft,Aktif,Ditutup,Diarsipkan', // Disesuaikan dengan Enum Database
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $query = PeriodeTracer::query();
        $user = Auth::user();

        if ($user && $user->role && $user->role->nama_role === 'Admin Prodi') {
            $query->where('prodi_id', $user->prodi_id);
        }

        $periode = $query->find($periode_id);
        if (! $periode) {
            return response()->json(['message' => 'Periode tidak ditemukan'], 404);
        }

        DB::transaction(function () use ($periode, $request, $periode_id): void {
            if ($request->status === 'Aktif') {
                $this->closeActivePeriodsForProgram($periode->prodi_id, (int) $periode_id);
            }

            $periode->update(['status' => $request->status]);
        });
        $periode->refresh();

        // Catat perubahan status ke AuditLog
        AuditLog::catat("Mengubah status periode menjadi {$request->status}", 'periode_tracer', $periode->id);

        return response()->json([
            'status' => 'success',
            'message' => "Status periode berhasil diubah menjadi {$request->status}",
            'data' => $periode,
        ], 200);
    }

    // --- METHOD BARU: Untuk mengubah data periode (selain status) ---
    public function update(Request $request, $id)
    {
        $query = PeriodeTracer::query();
        $user = Auth::user();

        if ($user && $user->role && $user->role->nama_role === 'Admin Prodi') {
            $query->where('prodi_id', $user->prodi_id);
        }

        $periode = $query->find($id);
        if (! $periode) {
            return response()->json(['message' => 'Periode tidak ditemukan'], 404);
        }

        $validator = Validator::make($request->all(), [
            'prodi_id' => 'exists:program_studi,id',
            'instrumen_snapshot_id' => 'exists:instrumen_template,id',
            'nama_periode' => 'string|max:150',
            'tahun_periode' => 'integer',
            'tanggal_mulai' => 'date',
            'tanggal_selesai' => 'date|after_or_equal:tanggal_mulai',
            'status' => 'sometimes|required|in:Draft,Aktif,Ditutup,Diarsipkan',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        if ($user && $user->role && $user->role->nama_role === 'Admin Prodi'
            && isset($request->prodi_id)
            && (int) $request->prodi_id !== (int) $user->prodi_id) {
            return response()->json(['message' => 'Anda tidak dapat memindahkan periode ke program studi lain'], 403);
        }

        if ($user && $user->role && $user->role->nama_role === 'Admin Prodi'
            && isset($request->instrumen_snapshot_id)
            && InstrumenTemplate::whereKey($request->instrumen_snapshot_id)
                ->whereNotNull('prodi_id')
                ->where('prodi_id', '!=', $user->prodi_id)
                ->exists()) {
            return response()->json(['message' => 'Instrumen kuesioner bukan milik program studi Anda'], 403);
        }

        $validated = $validator->validated();
        $targetProgramId = (int) ($validated['prodi_id'] ?? $periode->prodi_id);
        $targetInstrumentId = (int) ($validated['instrumen_snapshot_id'] ?? $periode->instrumen_snapshot_id);

        if (! $this->instrumentMatchesProgram($targetInstrumentId, $targetProgramId)) {
            return response()->json([
                'message' => 'Instrumen kuesioner harus berasal dari program studi yang dipilih.',
            ], 422);
        }

        DB::transaction(function () use ($periode, $validated, $targetProgramId): void {
            if (($validated['status'] ?? $periode->status) === 'Aktif') {
                $this->closeActivePeriodsForProgram($targetProgramId, $periode->id);
            }

            $periode->update($validated);
        });
        $periode->refresh();

        // Memanggil fungsi pencatat log
        AuditLog::catat("Mengubah data detail periode '{$periode->nama_periode}'", 'periode_tracer', $periode->id);

        return response()->json([
            'status' => 'success',
            'message' => 'Data periode berhasil diupdate',
            'data' => $periode,
        ], 200);
    }

    // --- METHOD BARU: Untuk menghapus data periode ---
    public function destroy($id)
    {
        $query = PeriodeTracer::query();
        $user = Auth::user();

        if ($user && $user->role && $user->role->nama_role === 'Admin Prodi') {
            $query->where('prodi_id', $user->prodi_id);
        }

        $periode = $query->find($id);
        if (! $periode) {
            return response()->json(['message' => 'Periode tidak ditemukan'], 404);
        }

        if ($periode->respons()->exists()) {
            return response()->json([
                'message' => 'Periode tidak dapat dihapus karena sudah memiliki respons kuesioner. Tutup atau arsipkan periode sebagai gantinya.',
            ], 409);
        }

        $namaPeriode = $periode->nama_periode; // Simpan nama sebelum dihapus untuk log

        // Mencatat aktivitas penghapusan ke log SEBELUM data dihapus dari database
        AuditLog::catat("Menghapus periode '{$namaPeriode}'", 'periode_tracer', $id);

        $periode->delete();

        return response()->json([
            'status' => 'success',
            'message' => 'Periode berhasil dihapus secara permanen',
        ], 200);
    }

    private function instrumentMatchesProgram(int $instrumentId, int $programId): bool
    {
        $instrument = InstrumenTemplate::query()->find($instrumentId);

        return $instrument !== null
            && ($instrument->prodi_id === null || (int) $instrument->prodi_id === $programId);
    }

    private function closeActivePeriodsForProgram(int $programId, ?int $exceptPeriodId = null): void
    {
        ProgramStudi::query()
            ->whereKey($programId)
            ->lockForUpdate()
            ->firstOrFail();

        PeriodeTracer::query()
            ->where('prodi_id', $programId)
            ->where('status', 'Aktif')
            ->when($exceptPeriodId !== null, fn ($query) => $query->where('id', '!=', $exceptPeriodId))
            ->update(['status' => 'Ditutup']);
    }
}
