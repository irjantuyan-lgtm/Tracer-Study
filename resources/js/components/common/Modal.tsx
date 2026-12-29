import { FormEvent, ReactNode, useEffect, useState } from "react";
import {
  AlumniApiItem,
  DosenApiItem,
  PeriodeApiItem,
  PegawaiApiItem,
  PertanyaanApiItem,
  ProdiApiItem,
  Role,
  UserApiItem,
} from "../../types";
import { Icon } from "./Icon";
import { Button } from "./Button";
import { formatDateWita } from "../../utils";
import { getAuthToken } from "../../utils/auth";
import { apiErrorMessage, apiRequest, apiRequestRaw, ApiError } from "../../services/api";
import { fetchUserRoles } from "../../services/user";

interface ProdiOption {
  id: number;
  nama_prodi: string;
}

interface UserRoleOption {
  id: number;
  nama_role: string;
}

export interface ModalProps {
  title: string;
  type?: string;
  alumni?: AlumniApiItem;
  periode?: PeriodeApiItem;
  dosen?: DosenApiItem;
  pegawai?: PegawaiApiItem;
  prodi?: ProdiApiItem;
  userItem?: UserApiItem;
  pertanyaan?: PertanyaanApiItem;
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
  className?: string;
  bodyClassName?: string;
}

function PasswordVisibilityButton({
  visible,
  onToggle,
}: {
  visible: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={visible ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
      title={visible ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
    >
      {visible ? (
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
          <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
          <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
          <line x1="1" y1="1" x2="23" y2="23" />
        </svg>
      ) : (
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      )}
    </button>
  );
}

export function Modal({
  title,
  type,
  alumni,
  periode,
  dosen,
  pegawai,
  prodi,
  userItem,
  pertanyaan,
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
  className = "",
  bodyClassName = "",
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
  const [alumniPassword, setAlumniPassword] = useState("");
  const [showAlumniPassword, setShowAlumniPassword] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);

  // Periode / Questionnaire state
  const [namaPeriode, setNamaPeriode] = useState(periode?.nama_periode || "");
  const [tahunPeriode, setTahunPeriode] = useState(
    periode?.tahun_periode ? String(periode.tahun_periode) : String(new Date().getFullYear()),
  );
  const [tanggalMulai, setTanggalMulai] = useState(periode?.tanggal_mulai || "");
  const [tanggalSelesai, setTanggalSelesai] = useState(periode?.tanggal_selesai || "");
  const [periodeStatus, setPeriodeStatus] = useState(periode?.status || "Draft");
  const [questionnaireFile, setQuestionnaireFile] = useState<File | null>(null);
  const [questionText, setQuestionText] = useState(pertanyaan?.teks_pertanyaan || "");
  const [questionType, setQuestionType] = useState(pertanyaan?.tipe_jawaban || "pilihan_ganda");
  const [questionRequired, setQuestionRequired] = useState(pertanyaan?.is_wajib ?? true);
  const [questionOrder, setQuestionOrder] = useState(pertanyaan?.urutan ? String(pertanyaan.urutan) : "1");
  const [questionOptions, setQuestionOptions] = useState(pertanyaan?.pilihan_jawaban?.join("\n") || "");

  // Directory (Dosen / Prodi) state
  const [dirName, setDirName] = useState("");
  const [dirCode, setDirCode] = useState("");
  const [dirJenjang, setDirJenjang] = useState("S1");
  const [dirJabatan, setDirJabatan] = useState("");
  const [dirUnit, setDirUnit] = useState(pegawai?.unit_kerja || "");
  const [dirStatus, setDirStatus] = useState<PegawaiApiItem["status_pegawai"]>(
    pegawai?.status_pegawai || "Aktif",
  );

  // User state
  const [username, setUsername] = useState(userItem?.username || "");
  const [userRoleId, setUserRoleId] = useState(
    userItem?.role_id ? String(userItem.role_id) : "",
  );
  const [userRoles, setUserRoles] = useState<UserRoleOption[]>([]);
  const [userRolesLoading, setUserRolesLoading] = useState(false);
  const [userIsActive, setUserIsActive] = useState(
    userItem ? userItem.is_active === true || Number(userItem.is_active) === 1 : true,
  );
  const [userPassword, setUserPassword] = useState("");
  const [showUserPassword, setShowUserPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const selectedUserRole = userRoles.find((item) => String(item.id) === userRoleId);
  const isProgramAdminRole = selectedUserRole?.nama_role === "Admin Prodi";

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
      setAlumniPassword("");
    }

    if (type === "questionnaire") {
      setNamaPeriode(periode?.nama_periode || "");
      setTahunPeriode(
        periode?.tahun_periode ? String(periode.tahun_periode) : String(new Date().getFullYear()),
      );
      setTanggalMulai(periode?.tanggal_mulai || "");
      setTanggalSelesai(periode?.tanggal_selesai || "");
      setPeriodeStatus(periode?.status || "Draft");
      setQuestionnaireFile(null);
      setProdiId(periode?.prodi_id ? String(periode.prodi_id) : "");
    }

    if (type === "directory") {
      if (directoryType === "lecturers") {
        setDirName(dosen?.nama_lengkap || "");
        setDirCode(dosen?.nidn || "");
        setDirJabatan(dosen?.jabatan || "");
        setProdiId(dosen?.prodi_id ? String(dosen.prodi_id) : "");
      } else if (directoryType === "programs") {
        setDirName(prodi?.nama_prodi || "");
        setDirCode(prodi?.kode_prodi || "");
        setDirJenjang(prodi?.jenjang || "S1");
      } else {
        setDirName(pegawai?.nama_lengkap || "");
        setDirCode(pegawai?.nip || "");
        setDirUnit(pegawai?.unit_kerja || "");
        setDirStatus(pegawai?.status_pegawai || "Aktif");
      }
    }

    if (type === "question") {
      setQuestionText(pertanyaan?.teks_pertanyaan || "");
      setQuestionType(pertanyaan?.tipe_jawaban || "pilihan_ganda");
      setQuestionRequired(pertanyaan?.is_wajib ?? true);
      setQuestionOrder(pertanyaan?.urutan ? String(pertanyaan.urutan) : "1");
      setQuestionOptions(pertanyaan?.pilihan_jawaban?.join("\n") || "");
    }

    if (type === "import") {
      setImportFile(null);
    }

    let active = true;
    if (!needsProdi) return () => { active = false; };

    apiRequest<ProdiOption[]>("/api/program-studi")
      .then(({ data }) => {
        if (active && Array.isArray(data)) {
          setProdiList(data);
          const currentProdiId =
            type === "alumni"
              ? alumni?.prodi_id
              : type === "questionnaire"
                ? periode?.prodi_id
                : dosen?.prodi_id;
          if (!currentProdiId && data.length > 0 && !(type === "alumni" && role === "program")) {
            setProdiId(String(data[0].id));
          }
        }
      })
      .catch((loadError: unknown) => {
        if (active) {
          setFormError(loadError instanceof Error ? loadError.message : "Gagal memuat program studi.");
        }
      });
    if (type === "alumni" && role === "program") {
      apiRequestRaw<{ prodi_id?: number }>("/api/user")
        .then((user) => {
          if (active && user.prodi_id) setProdiId(String(user.prodi_id));
        })
        .catch((loadError: unknown) => {
          if (active) {
            setFormError(loadError instanceof Error ? loadError.message : "Gagal memuat data akun.");
          }
        });
    }
    return () => { active = false; };
  }, [type, alumni, periode, dosen, pegawai, prodi, userItem, pertanyaan, directoryType, role]);

  useEffect(() => {
    if (type !== "user") return;

    setUsername(userItem?.username || "");
    setUserRoleId(userItem?.role_id ? String(userItem.role_id) : "");
    setUserIsActive(userItem ? userItem.is_active === true || Number(userItem.is_active) === 1 : true);
    setUserPassword("");
    setProdiId(userItem?.prodi_id ? String(userItem.prodi_id) : "");
  }, [type, userItem, role]);

  useEffect(() => {
    if (type !== "user") return;
    let active = true;

    setUserRolesLoading(true);
    fetchUserRoles(role)
      .then((availableRoles) => {
        if (!active) return;
        setUserRoles(availableRoles);
        if (!userItem?.role_id) {
          const preferredRole = availableRoles.find((item) =>
            item.nama_role === (role === "faculty" ? "Admin Prodi" : "Admin Fakultas"),
          );
          if (preferredRole) setUserRoleId(String(preferredRole.id));
        }
      })
      .catch((loadError: unknown) => {
        if (active) {
          setFormError(loadError instanceof Error ? loadError.message : "Gagal memuat role.");
        }
      })
      .finally(() => {
        if (active) setUserRolesLoading(false);
      });

    return () => {
      active = false;
    };
  }, [type, role, userItem?.id]);

  useEffect(() => {
    if (type !== "user" || !isProgramAdminRole) return;
    let active = true;

    apiRequest<ProdiOption[]>("/api/program-studi")
        .then(({ data }) => {
          if (!active) return;
          if (!Array.isArray(data)) {
            throw new Error("Data program studi tidak valid.");
          }
          setProdiList(data);
          if (!userItem?.prodi_id && data.length > 0) {
            setProdiId(String(data[0].id));
          }
        })
        .catch((loadError: unknown) => {
          if (active) {
            setFormError(
              loadError instanceof Error
                ? loadError.message
                : "Gagal memuat program studi.",
            );
          }
        });
    return () => {
      active = false;
    };
  }, [type, isProgramAdminRole, userItem?.prodi_id]);

if (isOpen !== undefined && !isOpen) {
  return null;
}

// Jika modal berupa dialog konfirmasi / children custom
if (children) {
  return (
    <div className="modal-backdrop" onMouseDown={handleClose}>
      <div
        className={`modal ${className}`.trim()}
        style={className ? undefined : { maxWidth: "560px", width: "100%" }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <p className="eyebrow">KONFIRMASI</p>
            <h2>{title}</h2>
          </div>
          <button type="button" onClick={handleClose}>
            <Icon name="close" />
          </button>
        </div>
        <div
          className={bodyClassName}
          style={bodyClassName ? undefined : { padding: "16px 24px", color: "var(--ink-700)" }}
        >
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
  const token = getAuthToken();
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
        setFormError(apiErrorMessage(res.status, extractError(json, ""), "Gagal mengimpor data"));
        return;
      }
      onSuccess?.();
      notify?.(
        instrumenId
          ? json.message || "Pertanyaan kuesioner berhasil diimpor"
          : `Import selesai: ${json.imported ?? 0} data berhasil, ${json.skipped ?? 0} dilewati`,
      );
      const importErrors = Array.isArray(json.errors) ? json.errors.slice(0, 3) : [];
      if (!instrumenId && importErrors.length > 0) {
        setFormError(importErrors.join(" "));
      } else {
        handleClose();
      }
    } catch {
      setFormError("Gagal terhubung ke server");
    } finally {
      setSubmitting(false);
    }
    return;
  }

  // ── CRUD Periode / Kuesioner ───────────────────────────────────
  if (type === "questionnaire") {
    if (periode?.status === "Ditutup" && periodeStatus !== "Ditutup") {
      setFormError("Periode yang sudah ditutup tidak dapat diubah statusnya lagi.");
      return;
    }

    if (periodeStatus === "Ditutup" && periode?.status !== "Ditutup") {
      const startDate = formatDateWita(tanggalMulai);
      const endDate = formatDateWita(tanggalSelesai);
      const confirmed = window.confirm(
        `Tutup periode "${namaPeriode}" dari ${startDate} sampai ${endDate}?\n\nPeriode yang ditutup tidak dapat diaktifkan kembali.`,
      );
      if (!confirmed) return;
    }

    setSubmitting(true);
    setFormError("");
    try {
      const isUpdate = Boolean(isEdit && periode);
      const url = isUpdate ? `/api/periode/${periode!.id}` : "/api/periode";
      const periodData = {
        prodi_id: Number(prodiId),
        nama_periode: namaPeriode,
        tahun_periode: Number(tahunPeriode),
        tanggal_mulai: tanggalMulai,
        tanggal_selesai: tanggalSelesai,
        status: periodeStatus,
      };
      let body: FormData | string;
      let headers: HeadersInit;

      if (isUpdate) {
        body = JSON.stringify(periodData);
        headers = jsonHeaders;
      } else {
        const formData = new FormData();
        Object.entries(periodData).forEach(([key, value]) => {
          formData.append(key, String(value));
        });
        if (questionnaireFile) {
          formData.append("file_excel", questionnaireFile);
        }
        body = formData;
        headers = {
          Accept: "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        };
      }

      const res = await fetch(url, {
        method: isUpdate ? "PUT" : "POST",
        headers,
        body,
      });
      const json = await res.json();
      if (!res.ok) {
        setFormError(apiErrorMessage(res.status, extractError(json, ""), "Gagal menyimpan periode kuesioner"));
        return;
      }
      onSuccess?.();
      notify?.(json.message || `${title} berhasil disimpan`);
      setQuestionnaireFile(null);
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
    setSubmitting(true);
    setFormError("");
    setFieldErrors({});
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
          jabatan: dirJabatan.trim() || null,
        };
      } else if (directoryType === "employees") {
        const isUpdate = Boolean(isEdit && pegawai);
        url = isUpdate ? `/api/pegawai/${pegawai!.id}` : "/api/pegawai";
        method = isUpdate ? "PUT" : "POST";
        payload = {
          nip: dirCode,
          nama_lengkap: dirName,
          unit_kerja: dirUnit,
          status_pegawai: dirStatus,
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

      const result = await apiRequest<unknown>(url, {
        method,
        body: JSON.stringify(payload),
      });
      onSuccess?.();
      notify?.(result.message || `${title} berhasil disimpan`);
      handleClose();
    } catch (saveError: unknown) {
      if (saveError instanceof ApiError) {
        setFieldErrors(saveError.errors);
        setFormError(saveError.message);
      } else {
        setFormError("Gagal terhubung ke server");
      }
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
      if (isProgramAdminRole && !prodiId) {
        setFormError("Program studi wajib dipilih untuk Admin Prodi.");
        setSubmitting(false);
        return;
      }
      const url = isUpdate ? `/api/users/${userItem!.id}` : "/api/users";
      const payload: Record<string, unknown> = {
        username,
        role_id: Number(userRoleId),
        prodi_id: isProgramAdminRole ? Number(prodiId) : null,
      };
      if (!isUpdate) {
        payload.is_active = userIsActive;
        payload.password = userPassword;
      }
      const result = await apiRequest<unknown>(url, {
        method: isUpdate ? "PUT" : "POST",
        body: JSON.stringify(payload),
      });
      onSuccess?.();
      notify?.(result.message || `${title} berhasil disimpan`);
      handleClose();
    } catch (saveError: unknown) {
      setFormError(saveError instanceof Error ? saveError.message : "Gagal terhubung ke server");
    } finally {
      setSubmitting(false);
    }
    return;
  }

  if (type === "question") {
    if (!instrumenId) {
      setFormError("Pilih instrumen kuesioner terlebih dahulu.");
      return;
    }

    setSubmitting(true);
    setFormError("");
    try {
      const isUpdate = Boolean(isEdit && pertanyaan);
      const response = await fetch(
        isUpdate ? `/api/pertanyaan/${pertanyaan!.id}` : `/api/kuesioner/${instrumenId}/pertanyaan`,
        {
          method: isUpdate ? "PUT" : "POST",
          headers: jsonHeaders,
          body: JSON.stringify({
            teks_pertanyaan: questionText,
            tipe_jawaban: questionType,
            pilihan_jawaban: questionOptions.split("\n").map((value) => value.trim()).filter(Boolean),
            is_wajib: questionRequired,
            urutan: Number(questionOrder),
          }),
        },
      );
      const json = await response.json();
      if (!response.ok) {
        setFormError(apiErrorMessage(response.status, extractError(json, ""), "Gagal menyimpan pertanyaan."));
        return;
      }
      onSuccess?.();
      notify?.(json.message || "Pertanyaan berhasil disimpan.");
      handleClose();
    } catch {
      setFormError("Gagal terhubung ke server.");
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
    if (!isEdit) {
      formData.append("password", alumniPassword);
    }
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
      setFormError(apiErrorMessage(res.status, extractError(json, ""), "Gagal menyimpan data alumni"));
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
      <div className="modal-body-scroll">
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
      ) : type === "user" ? (
        <>
          {formError && (
            <p style={{ color: "#dc2626", fontSize: "0.9rem", marginBottom: "8px" }}>
              {formError}
            </p>
          )}
          <label>
            Username (Email / NIM / Username)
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
                required
                disabled={userRolesLoading || userRoles.length === 0}
              >
                <option value="">
                  {userRolesLoading ? "Memuat role..." : userRoles.length === 0 ? "Role tidak tersedia" : "Pilih role"}
                </option>
                {userRoles.map((availableRole) => (
                  <option key={availableRole.id} value={availableRole.id}>
                    {availableRole.nama_role}
                  </option>
                ))}
              </select>
            </label>
            {!isEdit && (
              <label>
                <span>Status akun awal</span>
                <span className="form-switch">
                  <input
                    type="checkbox"
                    role="switch"
                    checked={userIsActive}
                    onChange={(event) => setUserIsActive(event.target.checked)}
                  />
                  {userIsActive ? "Aktif" : "Nonaktif"}
                </span>
              </label>
            )}
          </div>
          {isProgramAdminRole && (
            <label>
              Program studi Admin Prodi
              <select
                required
                value={prodiId}
                onChange={(event) => setProdiId(event.target.value)}
              >
                {prodiList.length === 0 ? (
                  <option value="">Memuat program studi...</option>
                ) : (
                  prodiList.map((program) => (
                    <option key={program.id} value={program.id}>
                      {program.nama_prodi}
                    </option>
                  ))
                )}
              </select>
            </label>
          )}
          {!isEdit && (
            <label>
              Password awal
              <div className="password-field">
                <input
                  required
                  type={showUserPassword ? "text" : "password"}
                  minLength={6}
                  value={userPassword}
                  onChange={(e) => setUserPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                />
                <PasswordVisibilityButton
                  visible={showUserPassword}
                  onToggle={() => setShowUserPassword((visible) => !visible)}
                />
              </div>
            </label>
          )}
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
            ) : directoryType === "employees" ? (
              <label>
                Unit Kerja
                <input
                  required
                  value={dirUnit}
                  onChange={(event) => setDirUnit(event.target.value)}
                  placeholder="Contoh: Administrasi Akademik"
                />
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
          {directoryType === "employees" && (
            <label>
              Status Pegawai
              <select
                value={dirStatus}
                onChange={(event) => setDirStatus(event.target.value as PegawaiApiItem["status_pegawai"])}
              >
                <option value="Aktif">Aktif</option>
                <option value="Non-Aktif">Nonaktif</option>
              </select>
            </label>
          )}
          {directoryType === "lecturers" && (
            <>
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
              <label>
                Jabatan (opsional)
                <input
                  value={dirJabatan}
                  maxLength={100}
                  onChange={(event) => {
                    setDirJabatan(event.target.value);
                    setFieldErrors((current) => ({ ...current, jabatan: [] }));
                  }}
                  placeholder="Kaprodi, Dekan, Sekretaris Prodi, Staf"
                />
                {fieldErrors.jabatan?.map((message) => (
                  <small key={message} style={{ color: "#dc2626" }}>{message}</small>
                ))}
              </label>
            </>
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
          {!isEdit && (
            <label>
              Kata sandi awal (minimal 8 karakter)
              <div className="password-field">
                <input
                  required
                  type={showAlumniPassword ? "text" : "password"}
                  minLength={8}
                  autoComplete="new-password"
                  value={alumniPassword}
                  onChange={(event) => setAlumniPassword(event.target.value)}
                />
                <PasswordVisibilityButton
                  visible={showAlumniPassword}
                  onToggle={() => setShowAlumniPassword((visible) => !visible)}
                />
              </div>
            </label>
          )}
          <label>
            Program studi
            <select
              required
              value={prodiId}
              disabled={role === "program"}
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
          {formError && <p className="form-error">{formError}</p>}
          <label>
            Jenis pertanyaan
            <select value={questionType} onChange={(event) => setQuestionType(event.target.value)}>
              <option value="pilihan_ganda">Pilihan Ganda</option>
              <option value="isian_singkat">Isian Singkat</option>
              <option value="isian_panjang">Isian Panjang</option>
              <option value="skala">Skala</option>
            </select>
          </label>
          <label>
            Pertanyaan
            <textarea
              required
              value={questionText}
              onChange={(event) => setQuestionText(event.target.value)}
              placeholder="Tuliskan pertanyaan..."
              autoFocus
            />
          </label>
          <label>
            Pilihan jawaban (satu pilihan per baris)
            <textarea
              value={questionOptions}
              onChange={(event) => setQuestionOptions(event.target.value)}
              placeholder="Pilihan A\nPilihan B"
              disabled={questionType.startsWith("isian")}
            />
          </label>
          <label>
            Urutan
            <input
              type="number"
              min={1}
              required
              value={questionOrder}
              onChange={(event) => setQuestionOrder(event.target.value)}
            />
          </label>
          <label className="check-label">
            <input
              type="checkbox"
              checked={questionRequired}
              onChange={(event) => setQuestionRequired(event.target.checked)}
            /> Wajib diisi oleh alumni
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
                disabled={periode?.status === "Ditutup"}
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
            {!isEdit && (
              <label>
                Import soal (opsional)
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={(event) =>
                    setQuestionnaireFile(event.target.files?.[0] || null)
                  }
                />
                <small>Format .xlsx, .xls, atau .csv; maksimal 2 MB.</small>
              </label>
            )}
            </div>
            {!isEdit && (
              <button
                type="button"
                className="template-link"
                onClick={() => {
                  const rows = [
                    ["urutan", "teks_pertanyaan", "tipe_jawaban", "pilihan_jawaban", "wajib_diisi"],
                    ["1", "Apa pekerjaan Anda saat ini?", "isian_panjang", "", "Ya"],
                    ["2", "Status pekerjaan", "pilihan_ganda", "Bekerja;Belum bekerja", "Ya"],
                  ];
                  const csv = rows
                    .map((row) =>
                      row.map((value) => `"${value.replace(/"/g, '""')}"`).join(","),
                    )
                    .join("\r\n");
                  const url = URL.createObjectURL(
                    new Blob([csv], { type: "text/csv;charset=utf-8;" }),
                  );
                  const link = document.createElement("a");
                  link.href = url;
                  link.download = "template-soal-kuesioner.csv";
                  link.click();
                  URL.revokeObjectURL(url);
                }}
              >
                Unduh template soal CSV
              </button>
            )}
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
}
