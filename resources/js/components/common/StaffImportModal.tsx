import { ChangeEvent, DragEvent, useEffect, useRef, useState } from "react";
import { ApiError } from "../../services/api";
import { importDosen, ImportResult, TEMPLATE_FILENAME } from "../../services/dosen";
import { Button } from "./Button";
import { Icon } from "./Icon";

export function StaffImportModal({
  onClose,
  onImported,
  notify,
}: {
  onClose: () => void;
  onImported: () => void;
  notify: (message: string) => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<ImportResult | null>(null);

  const selectFile = (selected?: File) => {
    setError("");
    setResult(null);
    if (!selected) return;
    if (!/\.(xlsx|xls|csv)$/i.test(selected.name)) {
      setFile(null);
      setError("Pilih berkas .xlsx, .xls, atau .csv.");
      return;
    }
    if (selected.size > 2 * 1024 * 1024) {
      setFile(null);
      setError("Ukuran berkas maksimal 2 MB.");
      return;
    }
    setFile(selected);
  };

  const onFileChange = (event: ChangeEvent<HTMLInputElement>) => selectFile(event.target.files?.[0]);
  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    selectFile(event.dataTransfer.files[0]);
  };

  const submit = async () => {
    if (!file || uploading) return;
    setUploading(true);
    setError("");
    setProgress(0);
    try {
      const response = await importDosen(file, setProgress);
      setResult(response.data);
      onImported();
      notify(response.message || `Impor selesai: ${response.data.berhasil} berhasil, ${response.data.gagal} gagal.`);
      if (response.data.gagal === 0) onClose();
    } catch (importError: unknown) {
      const message = importError instanceof ApiError
        ? importError.message
        : importError instanceof Error
          ? importError.message
          : "Gagal mengimpor data.";
      setError(message);
      notify(message);
    } finally {
      setUploading(false);
    }
  };

  const downloadErrors = () => {
    if (!result) return;
    const csvRows = [
      ["Baris", "NIDN", "Pesan"],
      ...result.errors.map((item) => [String(item.baris), item.nidn, item.pesan]),
    ];
    const csv = "\uFEFF" + csvRows
      .map((row) => row.map((value) => `"${value.replace(/"/g, '""')}"`).join(","))
      .join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "Laporan_Error_Impor_Dosen_Pegawai.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const close = () => {
    if (!uploading) onClose();
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  });

  return (
    <div className="modal-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget) close();
    }}>
      <section className="modal staff-import-modal" role="dialog" aria-modal="true" aria-labelledby="staff-import-title">
        <header className="modal-head">
          <div>
            <p className="eyebrow">DATA SUMBER DAYA</p>
            <h2 id="staff-import-title">Impor Data</h2>
          </div>
          <button type="button" aria-label="Tutup impor" onClick={close} disabled={uploading}><Icon name="close" size={18} /></button>
        </header>
        <div className="modal-body-scroll">
          {!result && (
            <>
              <div
                className={`staff-dropzone ${file ? "has-file" : ""}`}
                role="button"
                tabIndex={0}
                onClick={() => fileInput.current?.click()}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") fileInput.current?.click();
                }}
                onDragOver={(event) => event.preventDefault()}
                onDrop={onDrop}
              >
                <Icon name="upload" size={28} />
                <strong>{file ? file.name : "Seret berkas ke sini atau pilih berkas"}</strong>
                <span>Format .xlsx, .xls, atau .csv · Maksimal 2 MB</span>
                <input ref={fileInput} type="file" accept=".xlsx,.xls,.csv" hidden onChange={onFileChange} />
              </div>
              <p className="muted staff-template-note">Belum punya template? Unduh lewat tombol Unduh Template di halaman ini ({TEMPLATE_FILENAME}).</p>
              {uploading && (
                <div className="staff-progress" aria-label={`Progres unggah ${progress}%`}>
                  <div><span style={{ width: `${progress}%` }} /></div>
                  <small>{progress}%</small>
                </div>
              )}
              {error && <p className="form-error" role="alert">{error}</p>}
              <div className="modal-footer">
                <Button variant="secondary" disabled={uploading} onClick={close}>Batal</Button>
                <Button icon="upload" disabled={!file || uploading} onClick={() => void submit()}>
                  {uploading ? "Mengimpor..." : "Impor Data"}
                </Button>
              </div>
            </>
          )}
          {result && (
            <div className="staff-import-result">
              <div className="staff-import-stats">
                <div><strong>{result.berhasil}</strong><span>Berhasil</span></div>
                <div><strong>{result.gagal}</strong><span>Gagal</span></div>
              </div>
              {result.errors.length > 0 ? (
                <>
                  <h3>Baris yang gagal diimpor</h3>
                  <div className="table-scroll">
                    <table>
                      <thead><tr><th>Baris</th><th>NIDN</th><th>Pesan</th></tr></thead>
                      <tbody>{result.errors.map((item, index) => (
                        <tr key={`${item.baris}-${index}`}><td>{item.baris}</td><td>{item.nidn || "-"}</td><td>{item.pesan}</td></tr>
                      ))}</tbody>
                    </table>
                  </div>
                  <Button variant="secondary" icon="download" onClick={downloadErrors}>Unduh laporan error</Button>
                </>
              ) : <p>Semua data berhasil diimpor.</p>}
              <div className="modal-footer">
                <Button onClick={onClose}>Selesai</Button>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
