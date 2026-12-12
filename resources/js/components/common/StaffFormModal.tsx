import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from "react";
import { DosenApiItem, PegawaiApiItem, ProdiApiItem, Role } from "../../types";
import { ApiError, apiRequest } from "../../services/api";
import { saveStaff, StaffEntity } from "../../services/dosen";
import { Button } from "./Button";
import { Icon } from "./Icon";

type StaffProfile = DosenApiItem | PegawaiApiItem;
type SectionName = "Identitas" | "Alamat" | "Kontak" | "Kepegawaian";

const sections: SectionName[] = ["Identitas", "Alamat", "Kontak", "Kepegawaian"];
const initialFields = [
  "nama_lengkap", "gelar_depan", "gelar_belakang", "nidn", "nuptk", "nip", "nik",
  "jenis_kelamin", "tempat_lahir", "tanggal_lahir", "agama", "alamat", "rt", "rw",
  "kelurahan", "kecamatan", "kota_kabupaten", "provinsi", "kode_pos", "email",
  "no_telepon", "prodi_id", "jabatan", "status_kepegawaian", "pangkat_golongan",
  "pendidikan_terakhir", "status_dosen",
];

const sectionFields: Record<SectionName, string[]> = {
  Identitas: ["nama_lengkap", "gelar_depan", "gelar_belakang", "nidn", "nuptk", "nip", "nik", "jenis_kelamin", "tempat_lahir", "tanggal_lahir", "agama", "foto"],
  Alamat: ["alamat", "rt", "rw", "kelurahan", "kecamatan", "kota_kabupaten", "provinsi", "kode_pos"],
  Kontak: ["email", "no_telepon"],
  Kepegawaian: ["prodi_id", "jabatan", "status_kepegawaian", "pangkat_golongan", "pendidikan_terakhir", "status_dosen"],
};

function fieldSection(field: string): SectionName {
  return sections.find((section) => sectionFields[section].includes(field)) || "Identitas";
}

function getStaffValue(profile: StaffProfile | undefined, field: string): unknown {
  return profile ? Object.entries(profile).find(([key]) => key === field)?.[1] : undefined;
}

function profilePhoto(profile?: StaffProfile): string {
  const path = getStaffValue(profile, "foto") || getStaffValue(profile, "foto_profil");
  if (typeof path !== "string" || !path) return "";
  return path.startsWith("http") || path.startsWith("blob:") ? path : `/${path.replace(/^\/+/, "")}`;
}

export function StaffFormModal({
  entity,
  profile,
  role,
  onClose,
  onSaved,
  notify,
}: {
  entity: StaffEntity;
  profile?: StaffProfile;
  role: Role;
  onClose: () => void;
  onSaved: () => void;
  notify: (message: string) => void;
}) {
  const [values, setValues] = useState<Record<string, string>>(() => {
    const current: Record<string, string> = {};
    initialFields.forEach((field) => {
      const value = getStaffValue(profile, field);
      current[field] = value === undefined || value === null ? "" : String(value);
    });
    if (!current.status_dosen) current.status_dosen = "Aktif";
    const userProdi = localStorage.getItem("user_prodi_id") || "";
    if (!current.prodi_id && role === "program") current.prodi_id = userProdi;
    return current;
  });
  const [programs, setPrograms] = useState<ProdiApiItem[]>([]);
  const [programLoading, setProgramLoading] = useState(true);
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState(profilePhoto(profile));
  const [activeSection, setActiveSection] = useState<SectionName>("Identitas");
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const isEditing = profile !== undefined;
  const title = `${isEditing ? "Ubah" : "Tambah"} ${entity === "lecturers" ? "Dosen/Pegawai" : "Pegawai"}`;

  useEffect(() => {
    let active = true;
    apiRequest<ProdiApiItem[]>("/api/program-studi")
      .then(({ data }) => {
        if (active) setPrograms(Array.isArray(data) ? data : []);
      })
      .catch((error: unknown) => {
        if (active) setFormError(error instanceof Error ? error.message : "Gagal memuat program studi.");
      })
      .finally(() => {
        if (active) setProgramLoading(false);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!photo) return;
    const url = URL.createObjectURL(photo);
    setPhotoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  const setField = (field: string, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setDirty(true);
    setErrors((current) => ({ ...current, [field]: [] }));
  };

  const close = () => {
    if (saving) return;
    if (dirty && !window.confirm("Perubahan belum disimpan. Yakin ingin menutup formulir?")) return;
    onClose();
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  });

  const clientErrors = useMemo(() => {
    const result: Record<string, string[]> = {};
    const add = (field: string, message: string) => { result[field] = [message]; };
    if (!values.nama_lengkap.trim()) add("nama_lengkap", "Nama lengkap wajib diisi.");
    if (!values.prodi_id) add("prodi_id", "Program studi wajib dipilih.");
    if (!values.nidn.trim() && !values.nuptk.trim()) {
      add("nidn", "NIDN atau NUPTK wajib diisi.");
      add("nuptk", "NIDN atau NUPTK wajib diisi.");
    }
    if (values.nidn && !/^\d{10}$/.test(values.nidn)) add("nidn", "NIDN harus terdiri dari 10 digit.");
    if (values.nuptk && !/^\d{16}$/.test(values.nuptk)) add("nuptk", "NUPTK harus terdiri dari 16 digit.");
    if (values.nip && !/^\d{18}$/.test(values.nip)) add("nip", "NIP harus terdiri dari 18 digit.");
    if (values.nik && !/^\d{16}$/.test(values.nik)) add("nik", "NIK harus terdiri dari 16 digit.");
    if (values.kode_pos && !/^\d{5}$/.test(values.kode_pos)) add("kode_pos", "Kode pos harus terdiri dari 5 digit.");
    if (values.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) add("email", "Format email tidak valid.");
    if (values.no_telepon && !/^(?:08\d{8,11}|\+62\d{8,11})$/.test(values.no_telepon)) {
      add("no_telepon", "Gunakan format 08xx atau +62xx.");
    }
    return result;
  }, [values]);

  const handlePhoto = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const allowed = ["image/jpeg", "image/png"];
    if (!allowed.includes(file.type)) {
      setErrors((current) => ({ ...current, foto: ["Foto harus berformat JPG atau PNG."] }));
      event.target.value = "";
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setErrors((current) => ({ ...current, foto: ["Ukuran foto maksimal 2 MB."] }));
      event.target.value = "";
      return;
    }
    setErrors((current) => ({ ...current, foto: [] }));
    setPhoto(file);
    setDirty(true);
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrors(clientErrors);
    const firstInvalid = Object.keys(clientErrors)[0];
    if (firstInvalid) {
      setActiveSection(fieldSection(firstInvalid));
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      const fields: Record<string, string | number | null> = {
        ...values,
        prodi_id: Number(values.prodi_id),
      };
      await saveStaff(entity, profile?.id, fields, photo || undefined);
      notify(isEditing ? "Data berhasil diperbarui." : "Data berhasil ditambahkan.");
      onSaved();
      onClose();
    } catch (error: unknown) {
      if (error instanceof ApiError) {
        setErrors(error.errors);
        const firstServerError = Object.keys(error.errors)[0];
        if (firstServerError) setActiveSection(fieldSection(firstServerError));
        setFormError(error.message);
      } else {
        setFormError(error instanceof Error ? error.message : "Gagal menyimpan data.");
      }
    } finally {
      setSaving(false);
    }
  };

  const input = (field: string, label: string, options: {
    type?: string;
    maxLength?: number;
    placeholder?: string;
    required?: boolean;
    disabled?: boolean;
  } = {}) => (
    <label key={field}>
      {label}{options.required && <span aria-hidden="true"> *</span>}
      <input
        type={options.type || "text"}
        value={values[field] || ""}
        maxLength={options.maxLength}
        placeholder={options.placeholder}
        required={options.required}
        disabled={options.disabled}
        onChange={(event) => setField(field, event.target.value)}
        aria-invalid={Boolean(errors[field]?.length)}
      />
      {errors[field]?.map((message) => <small className="field-error" key={message}>{message}</small>)}
    </label>
  );

  return (
    <div className="modal-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget) close();
    }}>
      <section className="modal staff-modal" role="dialog" aria-modal="true" aria-labelledby="staff-form-title">
        <header className="modal-head">
          <div>
            <p className="eyebrow">DATA SUMBER DAYA</p>
            <h2 id="staff-form-title">{title}</h2>
          </div>
          <button type="button" aria-label="Tutup formulir" onClick={close} disabled={saving}><Icon name="close" size={18} /></button>
        </header>
        <form onSubmit={submit} className="staff-form">
          <nav className="staff-tabs" aria-label="Bagian formulir">
            {sections.map((section) => (
              <button
                type="button"
                key={section}
                className={activeSection === section ? "active" : ""}
                onClick={() => setActiveSection(section)}
              >
                {section}
                {Object.keys(errors).some((field) => sectionFields[section].includes(field) && errors[field]?.length) && <span aria-label="memiliki kesalahan"> •</span>}
              </button>
            ))}
          </nav>
          <div className="modal-body-scroll staff-form-body">
            {formError && <p className="form-error" role="alert">{formError}</p>}
            {activeSection === "Identitas" && (
              <div className="staff-fields-grid">
                {input("nama_lengkap", "Nama lengkap", { required: true })}
                {input("gelar_depan", "Gelar depan")}
                {input("gelar_belakang", "Gelar belakang")}
                {input("nidn", "NIDN", { maxLength: 10, placeholder: "10 digit" })}
                {input("nuptk", "NUPTK", { maxLength: 16, placeholder: "16 digit" })}
                {input("nip", "NIP", { maxLength: 18 })}
                {input("nik", "NIK", { maxLength: 16, placeholder: "16 digit" })}
                <fieldset className="staff-radio-field">
                  <legend>Jenis kelamin</legend>
                  {["Laki-laki", "Perempuan"].map((item) => (
                    <label key={item}><input type="radio" name="jenis_kelamin" value={item} checked={values.jenis_kelamin === item} onChange={() => setField("jenis_kelamin", item)} /> {item}</label>
                  ))}
                </fieldset>
                {input("tempat_lahir", "Tempat lahir")}
                {input("tanggal_lahir", "Tanggal lahir", { type: "date" })}
                <label>Agama
                  <select value={values.agama} onChange={(event) => setField("agama", event.target.value)}>
                    <option value="">Pilih agama</option>
                    {["Islam", "Kristen", "Katolik", "Hindu", "Buddha", "Konghucu", "Lainnya"].map((item) => <option key={item}>{item}</option>)}
                  </select>
                </label>
                <label className="staff-photo-field">Foto (JPG/PNG, maks. 2 MB)
                  <input type="file" accept="image/jpeg,image/png,.jpg,.jpeg,.png" onChange={handlePhoto} />
                  {photoPreview && <img className="staff-photo-preview" src={photoPreview} alt="Pratinjau foto" />}
                  {errors.foto?.map((message) => <small className="field-error" key={message}>{message}</small>)}
                </label>
              </div>
            )}
            {activeSection === "Alamat" && (
              <div className="staff-fields-grid">
                <label className="staff-full-width">Alamat
                  <textarea rows={3} value={values.alamat} onChange={(event) => setField("alamat", event.target.value)} />
                  {errors.alamat?.map((message) => <small className="field-error" key={message}>{message}</small>)}
                </label>
                {input("rt", "RT")}
                {input("rw", "RW")}
                {input("kelurahan", "Kelurahan")}
                {input("kecamatan", "Kecamatan")}
                {input("kota_kabupaten", "Kota/Kabupaten")}
                {input("provinsi", "Provinsi")}
                {input("kode_pos", "Kode pos", { maxLength: 5 })}
              </div>
            )}
            {activeSection === "Kontak" && (
              <div className="staff-fields-grid">
                {input("email", "Email", { type: "email", placeholder: "nama@contoh.id" })}
                {input("no_telepon", "Nomor telepon", { type: "tel", placeholder: "08xx atau +62xx" })}
              </div>
            )}
            {activeSection === "Kepegawaian" && (
              <div className="staff-fields-grid">
                <label>Program studi (homebase) *
                  <select
                    required
                    value={values.prodi_id}
                    disabled={role === "program" || programLoading}
                    onChange={(event) => setField("prodi_id", event.target.value)}
                  >
                    <option value="">{programLoading ? "Memuat program studi..." : "Pilih program studi"}</option>
                    {programs.map((program) => <option key={program.id} value={program.id}>{program.nama_prodi}</option>)}
                    {values.prodi_id && !programs.some((program) => String(program.id) === values.prodi_id) && <option value={values.prodi_id}>Prodi #{values.prodi_id}</option>}
                  </select>
                  {errors.prodi_id?.map((message) => <small className="field-error" key={message}>{message}</small>)}
                </label>
                {input("jabatan", "Jabatan", { maxLength: 100, placeholder: "Kaprodi, Dekan, Sekretaris Prodi, Staf" })}
                <label>Status kepegawaian
                  <select value={values.status_kepegawaian} onChange={(event) => setField("status_kepegawaian", event.target.value)}>
                    <option value="">Pilih status</option>
                    {["Dosen Tetap", "Dosen Tidak Tetap", "Tenaga Kependidikan", "Pegawai Kontrak"].map((item) => <option key={item}>{item}</option>)}
                  </select>
                </label>
                {input("pangkat_golongan", "Pangkat/golongan")}
                <label>Pendidikan terakhir
                  <select value={values.pendidikan_terakhir} onChange={(event) => setField("pendidikan_terakhir", event.target.value)}>
                    <option value="">Pilih pendidikan</option>
                    {["S1", "S2", "S3"].map((item) => <option key={item}>{item}</option>)}
                  </select>
                </label>
                <label>Status dosen
                  <select value={values.status_dosen || "Aktif"} onChange={(event) => setField("status_dosen", event.target.value)}>
                    <option>Aktif</option><option>Non-Aktif</option>
                  </select>
                </label>
              </div>
            )}
          </div>
          <footer className="modal-footer">
            <Button variant="secondary" disabled={saving} onClick={close}>Batal</Button>
            <Button type="submit" icon="check" disabled={saving || programLoading}>
              {saving ? "Menyimpan..." : "Simpan"}
            </Button>
          </footer>
        </form>
      </section>
    </div>
  );
}
