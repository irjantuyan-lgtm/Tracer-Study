import { ChangeEvent, DragEvent, useEffect, useRef, useState } from "react";
import { ApiError } from "../../services/api";
import { importUsers, UserImportResult } from "../../services/userImport";
import { UserRoleOption } from "../../services/user";
import { Button } from "./Button";
import { Icon } from "./Icon";

const USER_TEMPLATE_NAME = "Template_Import_User.csv";
const USER_TEMPLATE_CONTENT = "username,password,role,prodi_id,is_active\r\n";

export function UserImportModal({
  roles,
  onClose,
  onImported,
  notify,
}: {
  roles: UserRoleOption[];
  onClose: () => void;
  onImported: () => void;
  notify: (message: string) => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<UserImportResult | null>(null);

  const close = () => {
    if (!importing) onClose();
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  });

  const chooseFile = (selected?: File) => {
    setError("");
    setResult(null);
    if (!selected) return;
    if (!/\.(xlsx|csv)$/i.test(selected.name)) {
      setFile(null);
      setError("Pilih berkas .xlsx atau .csv. Format .xls lama belum didukung.");
      return;
    }
    if (selected.size > 2 * 1024 * 1024) {
      setFile(null);
      setError("Ukuran berkas maksimal 2 MB.");
      return;
    }
    setFile(selected);
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    chooseFile(event.target.files?.[0]);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    chooseFile(event.dataTransfer.files[0]);
  };

  const downloadTemplate = () => {
    const blob = new Blob([USER_TEMPLATE_CONTENT], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = USER_TEMPLATE_NAME;
    link.click();
    URL.revokeObjectURL(url);
  };

  const startImport = async () => {
    if (!file || importing) return;
    setImporting(true);
    setError("");
    setProgress(0);
    try {
      const imported = await importUsers(file, roles, setProgress);
      setResult(imported);
      if (imported.berhasil > 0) onImported();
      notify(`Impor user selesai: ${imported.berhasil} berhasil, ${imported.gagal} gagal.`);
    } catch (importError: unknown) {
      const message = importError instanceof ApiError
        ? importError.message
        : importError instanceof Error
          ? importError.message
          : "Gagal mengimpor user.";
      setError(message);
      notify(message);
    } finally {
      setImporting(false);
    }
  };

  const downloadErrors = () => {
    if (!result) return;
    const rows = [
      ["Baris", "Username", "Pesan"],
      ...result.errors.map((item) => [String(item.baris), item.username, item.pesan]),
    ];
    const csv = "\uFEFF" + rows
      .map((row) => row.map((value) => `"${value.replace(/"/g, '""')}"`).join(","))
      .join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "Laporan_Error_Import_User.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="modal-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget) close();
    }}>
      <section className="modal staff-import-modal" role="dialog" aria-modal="true" aria-labelledby="user-import-title">
        <header className="modal-head">
          <div>
            <p className="eyebrow">KONTROL AKSES</p>
            <h2 id="user-import-title">Impor User dari Excel</h2>
          </div>
          <button type="button" aria-label="Tutup impor user" onClick={close} disabled={importing}>
            <Icon name="close" size={18} />
          </button>
        </header>
        <div className="modal-body-scroll">
          {!result ? (
            <>
              <button type="button" className="template-link user-template-button" onClick={downloadTemplate}>
                Unduh contoh kolom ({USER_TEMPLATE_NAME})
              </button>
              <p className="muted user-import-help">
                Kolom wajib: <strong>username, password, role</strong>. Kolom opsional: <strong>prodi_id, is_active</strong>.
                Gunakan nama role seperti Admin Prodi. Untuk Admin Prodi, prodi_id wajib diisi; password minimal 6 karakter.
              </p>
              <div
                className={`staff-dropzone ${file ? "has-file" : ""}`}
                role="button"
                tabIndex={0}
                onClick={() => fileInput.current?.click()}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") fileInput.current?.click();
                }}
                onDragOver={(event) => event.preventDefault()}
                onDrop={handleDrop}
              >
                <Icon name="upload" size={28} />
                <strong>{file ? file.name : "Seret berkas ke sini atau pilih berkas"}</strong>
                <span>Format .xlsx atau .csv · Maksimal 2 MB</span>
                <input ref={fileInput} type="file" accept=".xlsx,.csv" hidden onChange={handleFileChange} />
              </div>
              {importing && (
                <div className="staff-progress" aria-label={`Progres impor ${progress}%`}>
                  <div><span style={{ width: `${progress}%` }} /></div>
                  <small>{progress}%</small>
                </div>
              )}
              {error && <p className="form-error" role="alert">{error}</p>}
              <div className="modal-footer">
                <Button variant="secondary" disabled={importing} onClick={close}>Batal</Button>
                <Button icon="upload" disabled={!file || importing} onClick={() => void startImport()}>
                  {importing ? "Mengimpor..." : "Impor User"}
                </Button>
              </div>
            </>
          ) : (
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
                      <thead><tr><th>Baris</th><th>Username</th><th>Pesan</th></tr></thead>
                      <tbody>
                        {result.errors.map((item, index) => (
                          <tr key={`${item.baris}-${index}`}>
                            <td>{item.baris}</td><td>{item.username || "-"}</td><td>{item.pesan}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <Button variant="secondary" icon="download" onClick={downloadErrors}>Unduh laporan error</Button>
                </>
              ) : <p>Semua akun berhasil dibuat.</p>}
              <div className="modal-footer"><Button onClick={onClose}>Selesai</Button></div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
