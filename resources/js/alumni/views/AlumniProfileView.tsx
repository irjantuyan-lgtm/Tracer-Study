import { ChangeEvent, FormEvent, useEffect, useRef, useState } from "react";
import { AlumniIcon } from "../components/AlumniIcon";
import { AlumniData, RiwayatPekerjaanItem } from "../types";
import { getAuthToken } from "../../utils/auth";
import { apiErrorMessage } from "../../services/api";

const MAX_PROFILE_PHOTO_SIZE = 5 * 1024 * 1024;

interface ProfileFormData {
  namaLengkap: string;
  email: string;
  telepon: string;
  alamat: string;
  agama: string;
  linkedin: string;
  instagram: string;
  tiktok: string;
  lanjutStudi: boolean;
  detailLanjutStudi: string;
}

function profileFormFrom(alumni: AlumniData): ProfileFormData {
  return {
    namaLengkap: alumni.nama_lengkap || "",
    email: alumni.email_kontak || "",
    telepon: alumni.no_telepon || "",
    alamat: alumni.alamat || "",
    agama: alumni.agama || "",
    linkedin: alumni.akun_linkedin || "",
    instagram: alumni.akun_ig || "",
    tiktok: alumni.akun_tiktok || "",
    lanjutStudi: Boolean(alumni.is_lanjut_studi),
    detailLanjutStudi: alumni.detail_lanjut_studi || "",
  };
}

export function AlumniProfileView({
  alumni,
  onUpdated,
  onNoticeChange,
}: {
  alumni?: AlumniData | null;
  onUpdated?: (updatedAlumni: AlumniData) => void;
  onNoticeChange?: (message: string | null) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [previewPhoto, setPreviewPhoto] = useState<string | null>(alumni?.foto_profil || null);
  const [jobs, setJobs] = useState<RiwayatPekerjaanItem[]>(alumni?.riwayat_pekerjaan || []);
  const [jobFormOpen, setJobFormOpen] = useState(false);
  const [jobSaving, setJobSaving] = useState(false);
  const [jobError, setJobError] = useState("");
  const [jobStatus, setJobStatus] = useState<RiwayatPekerjaanItem["status_pekerjaan"]>("Swasta");
  const [jobCompany, setJobCompany] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [formData, setFormData] = useState<ProfileFormData>(() => (
    alumni ? profileFormFrom(alumni) : {
      namaLengkap: "",
      email: "",
      telepon: "",
      alamat: "",
      agama: "",
      linkedin: "",
      instagram: "",
      tiktok: "",
      lanjutStudi: false,
      detailLanjutStudi: "",
    }
  ));
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!alumni || editing) {
      return;
    }

    setFormData(profileFormFrom(alumni));
    setPreviewPhoto(alumni.foto_profil || null);
    setPhotoFile(null);
    setJobs(alumni.riwayat_pekerjaan || []);
  }, [alumni, editing]);

  const getInitials = (name: string) => {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return "AL";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  };

  const handlePhotoChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.size > MAX_PROFILE_PHOTO_SIZE) {
      setPhotoFile(null);
      setPreviewPhoto(alumni?.foto_profil || null);
      event.target.value = "";
      setError("Ukuran foto profil maksimal 5 MB.");
      return;
    }

    setError("");
    setPhotoFile(file);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setPreviewPhoto(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const cancelEditing = () => {
    if (alumni) {
      setFormData(profileFormFrom(alumni));
      setPreviewPhoto(alumni.foto_profil || null);
    }
    setPhotoFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    setError("");
    setEditing(false);
  };

  const saveProfile = async () => {
    const token = getAuthToken();
    if (!token) {
      setError("Sesi login berakhir. Silakan login kembali.");
      return;
    }

    setSaving(true);
    setError("");
    onNoticeChange?.(null);

    try {
      const payload = new FormData();
      payload.append("nama_lengkap", formData.namaLengkap.trim());
      payload.append("email_kontak", formData.email.trim());
      payload.append("no_telepon", formData.telepon.trim());
      payload.append("alamat", formData.alamat.trim());
      payload.append("agama", formData.agama);
      payload.append("akun_linkedin", formData.linkedin.trim());
      payload.append("akun_ig", formData.instagram.trim());
      payload.append("akun_tiktok", formData.tiktok.trim());
      payload.append("is_lanjut_studi", formData.lanjutStudi ? "1" : "0");
      payload.append("detail_lanjut_studi", formData.detailLanjutStudi.trim());
      if (photoFile) {
        payload.append("foto_profil", photoFile);
      }

      const response = await fetch("/api/alumni/profil-saya/update", {
        method: "POST",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: payload,
      });
      const json = await response.json();

      if (!response.ok) {
        const validationMessage = json.errors
          ? Object.values(json.errors as Record<string, string[]>).flat()[0]
          : null;
        throw new Error(apiErrorMessage(response.status, validationMessage || json.message, "Gagal menyimpan profil."));
      }

      if (json.data) {
        localStorage.setItem("alumni_data", JSON.stringify(json.data));
        if (typeof json.data.foto_profil === "string") {
          setPreviewPhoto(json.data.foto_profil);
        }
      }
      setPhotoFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      setEditing(false);
      if (json.data) {
        onUpdated?.(json.data);
        onNoticeChange?.("Profil berhasil disimpan.");
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Gagal menyimpan profil.");
    } finally {
      setSaving(false);
    }
  };

  const deleteProfilePhoto = async () => {
    if (!alumni?.foto_profil || !window.confirm("Hapus foto profil?")) {
      return;
    }

    const token = getAuthToken();
    if (!token) {
      setError("Sesi login berakhir. Silakan login kembali.");
      return;
    }

    setSaving(true);
    setError("");
    onNoticeChange?.(null);

    try {
      const response = await fetch("/api/alumni/profil-saya/foto", {
        method: "DELETE",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
      });
      const json = await response.json();

      if (!response.ok || !json.data) {
        const validationMessage = json.errors
          ? Object.values(json.errors as Record<string, string[]>).flat()[0]
          : null;
        throw new Error(apiErrorMessage(response.status, validationMessage || json.message, "Gagal menghapus foto profil."));
      }

      localStorage.setItem("alumni_data", JSON.stringify(json.data));
      setPreviewPhoto(null);
      setPhotoFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      onUpdated?.(json.data);
      onNoticeChange?.("Foto profil berhasil dihapus.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Gagal menghapus foto profil.");
    } finally {
      setSaving(false);
    }
  };

  const saveJob = async (event: FormEvent) => {
    event.preventDefault();
    const token = getAuthToken();
    if (!token) {
      setJobError("Sesi login berakhir. Silakan login kembali.");
      return;
    }

    setJobSaving(true);
    setJobError("");

    try {
      const response = await fetch("/api/alumni/pekerjaan", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          status_pekerjaan: jobStatus,
          nama_instansi_perusahaan: jobCompany.trim(),
          jabatan: jobTitle.trim() || null,
        }),
      });
      const json = await response.json();

      if (!response.ok || !json.data) {
        const validationMessage = json.errors
          ? Object.values(json.errors as Record<string, string[]>).flat()[0]
          : null;
        throw new Error(apiErrorMessage(response.status, validationMessage || json.message, "Gagal menyimpan riwayat pekerjaan."));
      }

      setJobs((current) => [...current, json.data as RiwayatPekerjaanItem].sort(
        (first, second) => first.urutan_data - second.urutan_data,
      ));
      setJobCompany("");
      setJobTitle("");
      setJobStatus("Swasta");
      setJobFormOpen(false);
      onUpdated?.();
    } catch (requestError) {
      setJobError(requestError instanceof Error ? requestError.message : "Gagal menyimpan riwayat pekerjaan.");
    } finally {
      setJobSaving(false);
    }
  };

  const deleteJob = async (job: RiwayatPekerjaanItem) => {
    if (!window.confirm(`Hapus riwayat pekerjaan di ${job.nama_instansi_perusahaan}?`)) {
      return;
    }

    const token = getAuthToken();
    if (!token) {
      setJobError("Sesi login berakhir. Silakan login kembali.");
      return;
    }

    setJobError("");
    try {
      const response = await fetch(`/api/alumni/pekerjaan/${job.id}`, {
        method: "DELETE",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
      });
      const json = await response.json();
      if (!response.ok) {
        throw new Error(apiErrorMessage(response.status, json.message, "Gagal menghapus riwayat pekerjaan."));
      }

      setJobs((current) => current.filter((item) => item.id !== job.id));
      onUpdated?.();
    } catch (requestError) {
      setJobError(requestError instanceof Error ? requestError.message : "Gagal menghapus riwayat pekerjaan.");
    }
  };

  if (!alumni) {
    return (
      <div className="page-content">
        <section className="empty-state card" role="status">
          <h1>Profil belum tersedia</h1>
          <p>Hubungi admin program studi untuk melengkapi data alumni.</p>
        </section>
      </div>
    );
  }

  const programName = typeof alumni.program_studi === "string"
    ? alumni.program_studi
    : alumni.program_studi?.nama_prodi || "-";

  return (
    <div className="page-content">
      <div className="page-heading">
        <div>
          <span className="eyebrow">AKUN ALUMNI</span>
          <h1>Profil Saya</h1>
          <p>Perbarui informasi kontak dan sosial yang tersimpan di akunmu.</p>
        </div>
        {editing ? (
          <div className="action-row">
            <button type="button" className="secondary-button" onClick={cancelEditing} disabled={saving}>
              Batal
            </button>
            <button type="button" className="primary-button" onClick={() => void saveProfile()} disabled={saving}>
              <AlumniIcon name="check" size={17} /> {saving ? "Menyimpan..." : "Simpan perubahan"}
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="secondary-button"
            onClick={() => {
              onNoticeChange?.(null);
              setEditing(true);
            }}
          >
            <AlumniIcon name="edit" size={17} /> Edit profil
          </button>
        )}
      </div>

      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="profile-layout">
        <aside className="profile-summary card">
          <div className="avatar-container">
            {previewPhoto ? (
              <img
                src={previewPhoto}
                alt={formData.namaLengkap}
                className="avatar avatar-xl"
                style={{ objectFit: "cover" }}
                onError={() => setPreviewPhoto(null)}
              />
            ) : (
              <div className="avatar avatar-xl">{getInitials(formData.namaLengkap)}</div>
            )}
            {editing && (
              <button
                type="button"
                className="avatar-edit-overlay"
                onClick={() => fileInputRef.current?.click()}
                aria-label="Pilih foto profil baru"
                disabled={saving}
              >
                <AlumniIcon name="edit" size={14} />
              </button>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              hidden
              onChange={handlePhotoChange}
            />
          </div>
          {editing && (
            <>
              <button type="button" className="photo-upload-btn" onClick={() => fileInputRef.current?.click()} disabled={saving}>
                <AlumniIcon name="edit" size={13} /> Ubah Foto Profil
              </button>
              {alumni.foto_profil && (
                <button type="button" className="photo-delete-btn" onClick={() => void deleteProfilePhoto()} disabled={saving}>
                  <AlumniIcon name="close" size={13} /> Hapus Foto Profil
                </button>
              )}
              <small className="photo-upload-limit">JPG, PNG, atau WebP. Maksimal 5 MB.</small>
            </>
          )}
          <h2>{formData.namaLengkap || "Alumni"}</h2>
          <p>Alumni · {programName} · {alumni.tahun_lulus || "-"}</p>
          <div className="profile-complete">
            <div>
              <span>NIM</span>
              <b>{alumni.nim}</b>
            </div>
          </div>
        </aside>

        <section className="profile-form card">
          <div className="form-section-title">
            <span className="card-icon orange"><AlumniIcon name="user" /></span>
            <div>
              <h2>Informasi pribadi</h2>
              <p>Informasi akademik berasal dari program studi; alamat dan agama dapat diperbarui.</p>
            </div>
          </div>
          <div className="form-grid">
            <label className="full">
              Nama lengkap
              <input
                required
                maxLength={150}
                value={formData.namaLengkap}
                onChange={(event) => setFormData({ ...formData, namaLengkap: event.target.value })}
                disabled={!editing || saving}
              />
            </label>
            <label>
              Email
              <input
                type="email"
                maxLength={100}
                value={formData.email}
                onChange={(event) => setFormData({ ...formData, email: event.target.value })}
                disabled={!editing || saving}
              />
            </label>
            <label>
              Nomor telepon
              <input
                maxLength={20}
                value={formData.telepon}
                onChange={(event) => setFormData({ ...formData, telepon: event.target.value })}
                disabled={!editing || saving}
              />
            </label>
            <label className="full">
              Alamat
              <textarea
                rows={3}
                maxLength={1000}
                value={formData.alamat}
                onChange={(event) => setFormData({ ...formData, alamat: event.target.value })}
                disabled={!editing || saving}
              />
            </label>
            <label>
              Agama
              <select
                value={formData.agama}
                onChange={(event) => setFormData({ ...formData, agama: event.target.value })}
                disabled={!editing || saving}
              >
                <option value="">Pilih agama</option>
                {["Islam", "Kristen", "Katolik", "Hindu", "Buddha", "Konghucu", "Lainnya"].map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </label>
            <label>
              Status alumni (dikelola admin)
              <input value={alumni.status_alumni || "-"} disabled />
            </label>
            <label>
              NIM
              <input value={alumni.nim} disabled />
            </label>
            <label>
              Program studi
              <input value={programName} disabled />
            </label>
            <label>
              Tahun masuk
              <input value={alumni.tahun_masuk || "-"} disabled />
            </label>
            <label>
              Tahun lulus
              <input value={alumni.tahun_lulus || "-"} disabled />
            </label>
          </div>

          <div className="form-section-title academic">
            <span className="card-icon green"><AlumniIcon name="info" /></span>
            <div>
              <h2>Informasi lainnya</h2>
              <p>Sosial media dan pendidikan lanjutan.</p>
            </div>
          </div>
          <div className="form-grid">
            <label>
              LinkedIn
              <input
                maxLength={150}
                value={formData.linkedin}
                onChange={(event) => setFormData({ ...formData, linkedin: event.target.value })}
                disabled={!editing || saving}
              />
            </label>
            <label>
              Instagram
              <input
                maxLength={100}
                value={formData.instagram}
                onChange={(event) => setFormData({ ...formData, instagram: event.target.value })}
                disabled={!editing || saving}
              />
            </label>
            <label>
              TikTok
              <input
                maxLength={100}
                value={formData.tiktok}
                onChange={(event) => setFormData({ ...formData, tiktok: event.target.value })}
                disabled={!editing || saving}
              />
            </label>
            <label>
              Lanjut studi
              <select
                value={formData.lanjutStudi ? "yes" : "no"}
                onChange={(event) => setFormData({ ...formData, lanjutStudi: event.target.value === "yes" })}
                disabled={!editing || saving}
              >
                <option value="no">Tidak</option>
                <option value="yes">Ya</option>
              </select>
            </label>
            <label className="full">
              Detail pendidikan lanjutan
              <textarea
                value={formData.detailLanjutStudi}
                onChange={(event) => setFormData({ ...formData, detailLanjutStudi: event.target.value })}
                disabled={!editing || saving}
              />
            </label>
          </div>

          <div className="form-section-title academic">
            <span className="card-icon blue"><AlumniIcon name="briefcase" /></span>
            <div>
              <h2>Riwayat pekerjaan</h2>
              <p>Kelola maksimal dua riwayat pekerjaan yang tersimpan.</p>
            </div>
            {jobs.length < 2 && (
              <button
                type="button"
                className="secondary-button"
                onClick={() => {
                  setJobFormOpen((open) => !open);
                  setJobError("");
                }}
              >
                {jobFormOpen ? "Batal" : "Tambah pekerjaan"}
              </button>
            )}
          </div>
          {jobError && <p className="form-error" role="alert">{jobError}</p>}
          {jobFormOpen && (
            <form className="employment-form" onSubmit={(event) => void saveJob(event)}>
              <label>
                Status pekerjaan
                <select
                  value={jobStatus}
                  onChange={(event) => setJobStatus(event.target.value as RiwayatPekerjaanItem["status_pekerjaan"])}
                  disabled={jobSaving}
                >
                  <option value="Swasta">Swasta</option>
                  <option value="Wiraswasta">Wiraswasta</option>
                  <option value="ASN">ASN</option>
                </select>
              </label>
              <label>
                Instansi / perusahaan
                <input
                  value={jobCompany}
                  onChange={(event) => setJobCompany(event.target.value)}
                  maxLength={150}
                  required
                  disabled={jobSaving}
                />
              </label>
              <label>
                Jabatan <span className="optional-label">Opsional</span>
                <input
                  value={jobTitle}
                  onChange={(event) => setJobTitle(event.target.value)}
                  maxLength={100}
                  disabled={jobSaving}
                />
              </label>
              <button type="submit" className="primary-button" disabled={jobSaving}>
                {jobSaving ? "Menyimpan..." : "Simpan pekerjaan"}
              </button>
            </form>
          )}
          {jobs.length ? (
            <div className="employment-list">
              {jobs.map((job) => (
                <article className="employment-card" key={job.id}>
                  <div className="employment-head">
                    <span>{job.nama_instansi_perusahaan || "Instansi tidak tersedia"}</span>
                    <b>{job.status_pekerjaan || "-"}</b>
                  </div>
                  <p>{job.jabatan || "Jabatan tidak dicantumkan"}</p>
                  <button
                    type="button"
                    className="employment-delete"
                    onClick={() => void deleteJob(job)}
                  >
                    Hapus
                  </button>
                </article>
              ))}
            </div>
          ) : (
            <p>Belum ada riwayat pekerjaan yang tersimpan.</p>
          )}
        </section>
      </div>
    </div>
  );
}
