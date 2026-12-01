import { FormEvent, ReactNode, useEffect, useState } from "react";
import {
  AlumniApiItem,
  DosenApiItem,
  PeriodeApiItem,
  ProdiApiItem,
  Role,
  UserApiItem,
} from "../../types";
import { Icon } from "./Icon";
import { Button } from "./Button";

interface ProdiOption {
  id: number;
  nama_prodi: string;
}

export interface ModalProps {
  title: string;
  type?: string;
  alumni?: AlumniApiItem;
  periode?: PeriodeApiItem;
  dosen?: DosenApiItem;
  prodi?: ProdiApiItem;
  userItem?: UserApiItem;
  directoryType?: "lecturers" | "employees" | "programs";
  instrumenId?: number;
  onSuccess?: () => void;
  close?: () => void;
  notify?: (s: string) => void;
  role?: Role;
  isOpen?: boolean;
  onClose?: () => void;
  children?: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
}

export function Modal({
  title,
  type,
  alumni,
  periode,
  dosen,
  prodi,
  userItem,
  directoryType,
  instrumenId,
  onSuccess,
  close,
  notify,
  role = "super",
  isOpen,
  onClose,
  children,
  footer,
}: ModalProps) {
  const handleClose = onClose || close || (() => { });
  const [prodiList, setProdiList] = useState<ProdiOption[]>([]);

  // Alumni state
  const [namaLengkap, setNamaLengkap] = useState(alumni?.nama_lengkap || "");
  const [nim, setNim] = useState(alumni?.nim || "");
  const [email, setEmail] = useState(alumni?.email_kontak || "");
  const [tahunLulus, setTahunLulus] = useState(
    alumni?.tahun_lulus ? String(alumni.tahun_lulus) : String(new Date().getFullYear()),
  );
  const [prodiId, setProdiId] = useState(
    alumni?.prodi_id ? String(alumni.prodi_id) : "",
  );
  const [fotoProfil, setFotoProfil] = useState<File | null>(null);
  const [importFile, setImportFile] = useState<File | null>(null);

  // Periode / Questionnaire state
  const [namaPeriode, setNamaPeriode] = useState(periode?.nama_periode || "");
  const [tahunPeriode, setTahunPeriode] = useState(
    periode?.tahun_periode ? String(periode.tahun_periode) : String(new Date().getFullYear()),
  );
  const [tanggalMulai, setTanggalMulai] = useState(periode?.tanggal_mulai || "");
  const [tanggalSelesai, setTanggalSelesai] = useState(periode?.tanggal_selesai || "");
  const [periodeStatus, setPeriodeStatus] = useState(periode?.status || "Draft");
  const [instrumenSnapshotId, setInstrumenSnapshotId] = useState(
    periode?.instrumen_snapshot_id ? String(periode.instrumen_snapshot_id) : "1",
  );

  // Directory (Dosen / Prodi) state
  const [dirName, setDirName] = useState("");
  const [dirCode, setDirCode] = useState("");
  const [dirJenjang, setDirJenjang] = useState("S1");

  // User state
  const [username, setUsername] = useState(userItem?.username || "");
  const [userRoleId, setUserRoleId] = useState(
    userItem?.role_id ? String(userItem.role_id) : "2",
  );
  const [userIsActive, setUserIsActive] = useState(
    userItem ? Boolean(userItem.is_active) : true,
  );
  const [userPassword, setUserPassword] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    setFormError("");
    const needsProdi =
      type === "alumni" ||
      type === "questionnaire" ||
      (type === "directory" && directoryType === "lecturers");

    if (type === "alumni") {
      setNamaLengkap(alumni?.nama_lengkap || "");
      setNim(alumni?.nim || "");
      setEmail(alumni?.email_kontak || "");
      setTahunLulus(
        alumni?.tahun_lulus ? String(alumni.tahun_lulus) : String(new Date().getFullYear()),
      );
      setProdiId(alumni?.prodi_id ? String(alumni.prodi_id) : "");
      setFotoProfil(null);
    }

    if (type === "questionnaire") {
      setNamaPeriode(periode?.nama_periode || "");
      setTahunPeriode(
        periode?.tahun_periode ? String(periode.tahun_periode) : String(new Date().getFullYear()),
      );
      setTanggalMulai(periode?.tanggal_mulai || "");
      setTanggalSelesai(periode?.tanggal_selesai || "");
      setPeriodeStatus(periode?.status || "Draft");
      setInstrumenSnapshotId(
        periode?.instrumen_snapshot_id ? String(periode.instrumen_snapshot_id) : "1",
      );
      setProdiId(periode?.prodi_id ? String(periode.prodi_id) : "");
    }

    if (type === "directory") {
      if (directoryType === "lecturers") {
        setDirName(dosen?.nama_lengkap || "");
        setDirCode(dosen?.nidn || "");
        setProdiId(dosen?.prodi_id ? String(dosen.prodi_id) : "");
      } else if (directoryType === "programs") {
        setDirName(prodi?.nama_prodi || "");
        setDirCode(prodi?.kode_prodi || "");
        setDirJenjang(prodi?.jenjang || "S1");
      }
    }

    if (type === "user") {
      setUsername(userItem?.username || "");
      setUserRoleId(userItem?.role_id ? String(userItem.role_id) : "2");
      setUserIsActive(userItem ? Boolean(userItem.is_active) : true);
      setUserPassword("");
    }

    if (type === "import") {
      setImportFile(null);
    }

    if (!needsProdi) return;

    const token = localStorage.getItem("token");
    fetch("/api/program-studi", {
      headers: {
        Accept: "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    })
      .then((res) => res.json())
    .then((json) => {
      if (json.status === "success" && Array.isArray(json.data)) {
        setProdiList(json.data);
        const currentProdiId =
          type === "alumni"
            ? alumni?.prodi_id
            : type === "questionnaire"
              ? periode?.prodi_id
              : dosen?.prodi_id;
        if (!currentProdiId && json.data.length > 0) {
          setProdiId(String(json.data[0].id));
        }
      }
    })
    .catch(() => { });
}, [type, alumni, periode, dosen, prodi, userItem, directoryType]);

if (isOpen !== undefined && !isOpen) {
  return null;
}

// Jika modal berupa dialog konfirmasi / children custom
if (children) {
  return (
    <div className="modal-backdrop" onMouseDown={handleClose}>
      <div
        className="modal"
        style={{ maxWidth: "560px", width: "100%" }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <p className="eyebrow">KONFIRMASI</p>
            <h2>{title}</h2>
          </div>
<<<<<<< HEAD
          <button type="button" onClick={handleClose}>
            <Icon name="close" />
          </button>
=======
          <div style={{ padding: "8px 0 16px", color: "var(--ink-700)" }}>
            {children}
          </div>
          {footer && (
            <div className="modal-actions">
              {footer}
            </div>
          )}
>>>>>>> e2306fe7e8cdf8052a6859a50345a3e5e170265c
        </div>
        <div style={{ padding: "16px 24px", color: "var(--ink-700)" }}>
          {children}
        </div>
        {footer && (
          <div className="modal-actions" style={{ marginTop: "8px" }}>
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

// Jika modal formulir dari Figma Make
const isEdit = title.startsWith("Edit");

const extractError = (json: any, fallback: string) => {
  const firstError = json?.errors
    ? Object.values(json.errors as Record<string, string[]>).flat()[0]
    : null;
  return firstError || json?.message || fallback;
};

const submit = async (e: FormEvent) => {
  e.preventDefault();
  const token = localStorage.getItem("token");
  const jsonHeaders = {
    "Content-Type": "application/json",
    Accept: "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  // ── Import Excel (Alumni atau Soal Kuesioner) ──────────────────
  if (type === "import") {
    if (!importFile) {
      setFormError("Pilih file Excel terlebih dahulu");
      return;
    }
    setSubmitting(true);
    setFormError("");
    try {
      const fd = new FormData();
      fd.append("file_excel", importFile);
      const endpoint = instrumenId
        ? `/api/kuesioner/${instrumenId}/import-soal`
        : "/api/alumni/import-excel";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          Accept: "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) {
        setFormError(extractError(json, "Gagal mengimpor data"));
        return;
      }
      onSuccess?.();
      notify?.(
        instrumenId
          ? json.message || "Pertanyaan kuesioner berhasil diimpor"
          : `Import selesai: ${json.imported ?? 0} data berhasil, ${json.skipped ?? 0} dilewati`,
      );
      handleClose();
    } catch {
      setFormError("Gagal terhubung ke server");
    } finally {
      setSubmitting(false);
      <input type="file" accept=".xlsx,.xls"
        onChange={(e) => setImportFile(e.target.files?.[0] || null)}
      />
    }
    return;
  }

  // ── CRUD Periode / Kuesioner ───────────────────────────────────
  if (type === "questionnaire") {
    setSubmitting(true);
    setFormError("");
    try {
      const isUpdate = Boolean(isEdit && periode);
      const url = isUpdate ? `/api/periode/${periode!.id}` : "/api/periode";
      const res = await fetch(url, {
        method: isUpdate ? "PUT" : "POST",
        headers: jsonHeaders,
        body: JSON.stringify({
          prodi_id: Number(prodiId),
          instrumen_snapshot_id: Number(instrumenSnapshotId) || 1,
          nama_periode: namaPeriode,
          tahun_periode: Number(tahunPeriode),
          tanggal_mulai: tanggalMulai,
          tanggal_selesai: tanggalSelesai,
          status: periodeStatus,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFormError(extractError(json, "Gagal menyimpan periode kuesioner"));
        return;
      }
      onSuccess?.();
      notify?.(json.message || `${title} berhasil disimpan`);
      handleClose();
    } catch {
      setFormError("Gagal terhubung ke server");
    } finally {
      setSubmitting(false);
    }
    return;
  }

  // ── CRUD Directory (Dosen & Program Studi) ─────────────────────
  if (type === "directory") {
    if (directoryType === "employees") {
      handleClose();
      notify?.("Endpoint data pegawai belum tersedia di backend");
      return;
    }
    setSubmitting(true);
    setFormError("");
    try {
      let url = "";
      let method: "POST" | "PUT" = "POST";
      let payload: Record<string, unknown> = {};

      if (directoryType === "lecturers") {
        const isUpdate = Boolean(isEdit && dosen);
        url = isUpdate ? `/api/dosen/${dosen!.id}` : "/api/dosen";
        method = isUpdate ? "PUT" : "POST";
        payload = {
          prodi_id: Number(prodiId),
          nidn: dirCode,
          nama_lengkap: dirName,
        };
      } else {
        const isUpdate = Boolean(isEdit && prodi);
        url = isUpdate ? `/api/program-studi/${prodi!.id}` : "/api/program-studi";
        method = isUpdate ? "PUT" : "POST";
        payload = {
          kode_prodi: dirCode,
          nama_prodi: dirName,
          jenjang: dirJenjang,
        };
      }

      const res = await fetch(url, {
        method,
        headers: jsonHeaders,
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setFormError(extractError(json, "Gagal menyimpan data"));
        return;
      }
      onSuccess?.();
      notify?.(json.message || `${title} berhasil disimpan`);
      handleClose();
    } catch {
      setFormError("Gagal terhubung ke server");
    } finally {
      setSubmitting(false);
    }
    return;
  }

  // ── CRUD Users ─────────────────────────────────────────────────
  if (type === "user") {
    setSubmitting(true);
    setFormError("");
    try {
      const isUpdate = Boolean(isEdit && userItem);
      const url = isUpdate ? `/api/users/${userItem!.id}` : "/api/users";
      const payload: Record<string, unknown> = {
        username,
        role_id: Number(userRoleId),
        is_active: userIsActive,
      };
      if (userPassword.trim()) {
        payload.password = userPassword;
      }
      const res = await fetch(url, {
        method: isUpdate ? "PUT" : "POST",
        headers: jsonHeaders,
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setFormError(extractError(json, "Gagal menyimpan user"));
        return;
      }
      onSuccess?.();
      notify?.(json.message || `${title} berhasil disimpan`);
      handleClose();
    } catch {
      setFormError("Gagal terhubung ke server");
    } finally {
      setSubmitting(false);
    }
    return;
  }

  // ── Tipe lain (question detail) ────────────────────────────────
  if (type !== "alumni") {
    handleClose();
    if (notify) notify(`${title} berhasil disimpan`);
    return;
  }

  setSubmitting(true);
  setFormError("");

  try {
    const formData = new FormData();
    formData.append("nama_lengkap", namaLengkap);
    formData.append("nim", nim);
    formData.append("email", email);
    formData.append("tahun_lulus", tahunLulus);
    formData.append("prodi_id", prodiId);
    if (fotoProfil) {
      formData.append("foto_profil", fotoProfil);
    }
    if (isEdit && alumni) {
      formData.append("_method", "PUT");
    }

    const url = isEdit && alumni ? `/api/alumni/${alumni.id}` : "/api/alumni";
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Accept: "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: formData,
    });

    const json = await res.json();
    if (!res.ok) {
      setFormError(extractError(json, "Gagal menyimpan data alumni"));
      return;
    }

    onSuccess?.();
    notify?.(json.message || `${title} berhasil disimpan`);
    handleClose();
  } catch {
    setFormError("Gagal terhubung ke server");
  } finally {
    setSubmitting(false);
  }
};

return (
  <div className="modal-backdrop" onMouseDown={handleClose}>
    <form
      className="modal"
      onSubmit={submit}
      onMouseDown={(e) => e.stopPropagation()}
    >
      <div className="modal-head">
        <div>
          <p className="eyebrow">
            {type === "import"
              ? "IMPORT DATA"
              : isEdit
                ? "FORMULIR EDIT"
                : "FORMULIR BARU"}
          </p>
          <h2>{title}</h2>
        </div>
        <button type="button" onClick={handleClose}>
          <Icon name="close" />
        </button>
      </div>
      {type === "import" ? (
        <div className="upload-box">
          <span>
            <Icon name="upload" size={24} />
          </span>
          <strong>Pilih file Excel</strong>
          <p>Format .xlsx atau .xls, maksimal 10 MB</p>
          <input
            type="file"
            accept=".xlsx,.xls"
            required
            onChange={(e) => setImportFile(e.target.files?.[0] || null)}
          />
          {formError && (
            <p style={{ color: "#dc2626", fontSize: "0.85rem", margin: "4px 0 0" }}>
              {formError}
            </p>
          )}
          <button
            type="button"
            className="template-link"
            onClick={() => notify && notify("Hubungi admin untuk mendapatkan template")}
          >
            Unduh template Excel
          </button>
        </div>
<<<<<<< HEAD
      ) : type === "user" ? (
        <>
          {formError && (
            <p style={{ color: "#dc2626", fontSize: "0.9rem", marginBottom: "8px" }}>
              {formError}
            </p>
          )}
          <label>
            Username (Email / NIM / Username)
=======
        <div className="modal-body-scroll">
        {type === "import" ? (
          <div className="upload-box">
            <span>
              <Icon name="upload" size={24} />
            </span>
            <strong>Pilih file Excel</strong>
            <p>Format .xlsx atau .xls, maksimal 10 MB</p>
>>>>>>> e2306fe7e8cdf8052a6859a50345a3e5e170265c
            <input
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="nama@uhn.ac.id atau username"
              autoFocus
            />
          </label>
          <div className="field-row">
            <label>
              Role akun
              <select
                value={userRoleId}
                onChange={(e) => setUserRoleId(e.target.value)}
              >
                {role === "super" && (
                  <>
                    <option value="1">Superadmin</option>
                    <option value="2">Admin Fakultas</option>
                    <option value="3">Admin Prodi</option>
                    <option value="4">Alumni</option>
                  </>
                )}
                {role === "faculty" && <option value="3">Admin Prodi</option>}
                {role === "program" && <option value="4">Alumni</option>}
              </select>
            </label>
            <label>
              Status
              <select
                value={userIsActive ? "1" : "0"}
                onChange={(e) => setUserIsActive(e.target.value === "1")}
              >
                <option value="1">Aktif</option>
                <option value="0">Nonaktif</option>
              </select>
            </label>
          </div>
          <label>
            {isEdit ? "Password baru (kosongkan jika tidak diubah)" : "Password"}
            <input
              required={!isEdit}
              type="password"
              minLength={6}
              value={userPassword}
              onChange={(e) => setUserPassword(e.target.value)}
              placeholder={isEdit ? "Kosongkan jika tetap" : "Minimal 6 karakter"}
            />
          </label>
        </>
      ) : type === "directory" ? (
        <>
          {formError && (
            <p style={{ color: "#dc2626", fontSize: "0.9rem", marginBottom: "8px" }}>
              {formError}
            </p>
          )}
          <label>
            {directoryType === "programs"
              ? "Nama Program Studi"
              : directoryType === "lecturers"
                ? "Nama Lengkap Dosen"
                : "Nama Pegawai"}
            <input
              required
              value={dirName}
              onChange={(e) => setDirName(e.target.value)}
              placeholder="Masukkan nama"
              autoFocus
            />
          </label>
          <div className="field-row">
            <label>
              {directoryType === "programs"
                ? "Kode Prodi"
                : directoryType === "lecturers"
                  ? "NIDN"
                  : "NIP Pegawai"}
              <input
                required
                value={dirCode}
                onChange={(e) => setDirCode(e.target.value)}
                placeholder={
                  directoryType === "programs" ? "Contoh: IF-S1" : "Contoh: 08123456"
                }
              />
            </label>
            {directoryType === "programs" ? (
              <label>
                Jenjang
                <select
                  value={dirJenjang}
                  onChange={(e) => setDirJenjang(e.target.value)}
                >
                  <option value="S1">S1</option>
                  <option value="S2">S2</option>
                  <option value="S3">S3</option>
                  <option value="D3">D3</option>
                  <option value="D4">D4</option>
                </select>
              </label>
            ) : (
              <label>
                Status
                <select defaultValue="Aktif">
                  <option>Aktif</option>
                  <option>Nonaktif</option>
                </select>
              </label>
            )}
          </div>
          {directoryType === "lecturers" && (
            <label>
              Program Studi (Homebase)
              <select
                required
                value={prodiId}
                onChange={(e) => setProdiId(e.target.value)}
              >
                {prodiList.length === 0 ? (
                  <option value="">Memuat program studi...</option>
                ) : (
                  prodiList.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nama_prodi}
                    </option>
                  ))
                )}
              </select>
            </label>
          )}
        </>
      ) : type === "alumni" ? (
        <>
          {formError && (
            <p style={{ color: "#dc2626", fontSize: "0.9rem", marginBottom: "8px" }}>
              {formError}
            </p>
          )}
          <label>
            Nama lengkap
            <input
              required
              value={namaLengkap}
              onChange={(e) => setNamaLengkap(e.target.value)}
              placeholder="Contoh: Andi Pratama"
              autoFocus
            />
          </label>
          <div className="field-row">
            <label>
              NIM
              <input
                required
                value={nim}
                onChange={(e) => setNim(e.target.value)}
                placeholder="Nomor induk"
              />
            </label>
            <label>
              Tahun lulus
              <input
                required
                type="number"
                value={tahunLulus}
                onChange={(e) => setTahunLulus(e.target.value)}
                placeholder="2024"
              />
            </label>
          </div>
          <label>
            Email (untuk akun login alumni)
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="alumni@uhn.ac.id"
            />
          </label>
          <label>
            Program studi
            <select
              required
              value={prodiId}
              onChange={(e) => setProdiId(e.target.value)}
            >
              {prodiList.length === 0 ? (
                <option value="">Memuat program studi...</option>
              ) : (
                prodiList.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nama_prodi}
                  </option>
                ))
              )}
            </select>
          </label>
          <label>
            Foto alumni
            <input
              type="file"
              accept="image/jpeg,image/png,image/jpg"
              onChange={(e) => setFotoProfil(e.target.files?.[0] || null)}
            />
          </label>
        </>
      ) : type === "question" ? (
        <>
          <label>
            Jenis pertanyaan
            <select>
              <option>Pilihan Ganda</option>
              <option>Isian Singkat</option>
              <option>Skala</option>
            </select>
          </label>
          <label>
            Pertanyaan
            <textarea
              required
              placeholder="Tuliskan pertanyaan..."
              autoFocus
            />
          </label>
          <label className="check-label">
            <input type="checkbox" defaultChecked /> Wajib diisi oleh alumni
          </label>
        </>
      ) : (
        <>
          {formError && (
            <p style={{ color: "#dc2626", fontSize: "0.9rem", marginBottom: "8px" }}>
              {formError}
            </p>
          )}
          <label>
            Nama periode / kuesioner
            <input
              required
              value={namaPeriode}
              onChange={(e) => setNamaPeriode(e.target.value)}
              placeholder="Kuesioner Tracer Study 2025"
              autoFocus
            />
          </label>
          <div className="field-row">
            <label>
              Tahun periode
              <input
                required
                type="number"
                value={tahunPeriode}
                onChange={(e) => setTahunPeriode(e.target.value)}
                placeholder="2025"
              />
            </label>
            <label>
              Status
              <select
                value={periodeStatus}
                onChange={(e) => setPeriodeStatus(e.target.value)}
              >
                <option value="Draft">Draft</option>
                <option value="Aktif">Aktif</option>
                <option value="Ditutup">Ditutup</option>
                <option value="Diarsipkan">Diarsipkan</option>
              </select>
            </label>
          </div>
          <div className="field-row">
            <label>
              Tanggal mulai
              <input
                required
                type="date"
                value={tanggalMulai}
                onChange={(e) => setTanggalMulai(e.target.value)}
              />
            </label>
            <label>
              Tanggal selesai
              <input
                required
                type="date"
                value={tanggalSelesai}
                onChange={(e) => setTanggalSelesai(e.target.value)}
              />
            </label>
          </div>
          <div className="field-row">
            <label>
              Program studi
              <select
                required
                value={prodiId}
                onChange={(e) => setProdiId(e.target.value)}
              >
                {prodiList.length === 0 ? (
                  <option value="">Memuat program studi...</option>
                ) : (
                  prodiList.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nama_prodi}
                    </option>
                  ))
                )}
              </select>
            </label>
            <label>
<<<<<<< HEAD
              ID Instrumen Template
=======
              Foto alumni
              {isEdit && alumni?.foto_profil && (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    margin: "6px 0",
                  }}
                >
                  <img
                    src={
                      alumni.foto_profil.startsWith("/")
                        ? alumni.foto_profil
                        : `/${alumni.foto_profil}`
                    }
                    alt={alumni.nama_lengkap}
                    style={{
                      width: "36px",
                      height: "36px",
                      borderRadius: "50%",
                      objectFit: "cover",
                    }}
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.display = "none";
                    }}
                  />
                  <small style={{ color: "#64748b" }}>Foto profil aktif</small>
                </div>
              )}
              <input
                type="file"
                accept="image/jpeg,image/png,image/jpg"
                onChange={(e) => setFotoProfil(e.target.files?.[0] || null)}
              />
            </label>
          </>
        ) : type === "question" ? (
          <>
            <label>
              Jenis pertanyaan
              <select>
                <option>Pilihan Ganda</option>
                <option>Isian Singkat</option>
                <option>Skala</option>
              </select>
            </label>
            <label>
              Pertanyaan
              <textarea
                required
                placeholder="Tuliskan pertanyaan..."
                autoFocus
              />
            </label>
            <label className="check-label">
              <input type="checkbox" defaultChecked /> Wajib diisi oleh alumni
            </label>
          </>
        ) : (
          <>
            {formError && (
              <p style={{ color: "#dc2626", fontSize: "0.9rem", marginBottom: "8px" }}>
                {formError}
              </p>
            )}
            <label>
              Nama periode / kuesioner
>>>>>>> e2306fe7e8cdf8052a6859a50345a3e5e170265c
              <input
                required
                type="number"
                min={1}
                value={instrumenSnapshotId}
                onChange={(e) => setInstrumenSnapshotId(e.target.value)}
              />
            </label>
<<<<<<< HEAD
          </div>
        </>
      )}
      <div className="modal-actions">
        <Button variant="ghost" onClick={handleClose}>
          Batal
        </Button>
        <Button type="submit">
          {submitting
            ? "Menyimpan..."
            : type === "import"
              ? "Import Excel"
              : isEdit
                ? "Simpan Perubahan"
                : "Simpan Data"}
        </Button>
      </div>
    </form>
  </div>
);
=======
            <div className="field-row">
              <label>
                Tahun periode
                <input
                  required
                  type="number"
                  value={tahunPeriode}
                  onChange={(e) => setTahunPeriode(e.target.value)}
                  placeholder="2025"
                />
              </label>
              <label>
                Status
                <select
                  value={periodeStatus}
                  onChange={(e) => setPeriodeStatus(e.target.value)}
                >
                  <option value="Draft">Draft</option>
                  <option value="Aktif">Aktif</option>
                  <option value="Ditutup">Ditutup</option>
                  <option value="Diarsipkan">Diarsipkan</option>
                </select>
              </label>
            </div>
            <div className="field-row">
              <label>
                Tanggal mulai
                <input
                  required
                  type="date"
                  value={tanggalMulai}
                  onChange={(e) => setTanggalMulai(e.target.value)}
                />
              </label>
              <label>
                Tanggal selesai
                <input
                  required
                  type="date"
                  value={tanggalSelesai}
                  onChange={(e) => setTanggalSelesai(e.target.value)}
                />
              </label>
            </div>
            <div className="field-row">
              <label>
                Program studi
                <select
                  required
                  value={prodiId}
                  onChange={(e) => setProdiId(e.target.value)}
                >
                  {prodiList.length === 0 ? (
                    <option value="">Memuat program studi...</option>
                  ) : (
                    prodiList.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nama_prodi}
                      </option>
                    ))
                  )}
                </select>
              </label>
              <label>
                ID Instrumen Template
                <input
                  required
                  type="number"
                  min={1}
                  value={instrumenSnapshotId}
                  onChange={(e) => setInstrumenSnapshotId(e.target.value)}
                />
              </label>
            </div>
          </>
        )}
        </div>
        <div className="modal-actions">
          <Button variant="ghost" onClick={handleClose}>
            Batal
          </Button>
          <Button type="submit">
            {submitting
              ? "Menyimpan..."
              : type === "import"
                ? "Import Excel"
                : isEdit
                  ? "Simpan Perubahan"
                  : "Simpan Data"}
          </Button>
        </div>
      </form>
    </div>
  );
>>>>>>> e2306fe7e8cdf8052a6859a50345a3e5e170265c
}
