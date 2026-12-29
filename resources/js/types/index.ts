export type Page =
  | "dashboard"
  | "alumni"
  | "questionnaires"
  | "report"
  | "lecturers"
  | "employees"
  | "programs"
  | "users"
  | "access"
  | "logs"
  | "settings";

export type Role = "super" | "faculty" | "program" | "alumni";

export type IconName =
  | "home"
  | "users"
  | "clipboard"
  | "chart"
  | "settings"
  | "bell"
  | "search"
  | "download"
  | "plus"
  | "edit"
  | "trash"
  | "arrow"
  | "check"
  | "briefcase"
  | "graduation"
  | "menu"
  | "close"
  | "chevron"
  | "history"
  | "building"
  | "upload"
  | "shield"
  | "logout";

export interface RoleInfo {
  label: string;
  short: string;
  scope: string;
  greeting: string;
}

export interface NavItem {
  id: Page;
  label: string;
  icon: IconName;
}

export interface AlumniItem {
  name: string;
  nim: string;
  program: string;
  year: string;
  status: string;
  photo: string;
}

export interface QuestionnaireItem {
  period: string;
  name: string;
  status: string;
  date: string;
}

export interface AlumniApiItem {
  id: number;
  prodi_id: number;
  nim: string;
  nama_lengkap: string;
  tahun_lulus: number;
  email_kontak?: string | null;
  status_alumni?: string | null;
  foto_profil?: string | null;
  program_studi?: {
    id: number;
    nama_prodi: string;
  } | null;
}

export interface AuditLogApiItem {
  id: number;
  aksi: string;
  tabel_terkait?: string | null;
  id_terkait?: number | string | null;
  waktu?: string | null;
  ip_address?: string | null;
  user?: string | null;
}

export interface PeriodeApiItem {
  id: number;
  prodi_id: number;
  instrumen_snapshot_id: number;
  nama_periode: string;
  tahun_periode: number;
  tanggal_mulai: string;
  tanggal_selesai: string;
  status: "Draft" | "Aktif" | "Ditutup" | "Diarsipkan" | string;
  created_at?: string;
  program_studi?: {
    id: number;
    nama_prodi: string;
  } | null;
  instrumen_snapshot?: {
    id: number;
    nama_instrumen?: string;
    judul?: string;
  } | null;
}

export interface PertanyaanApiItem {
  id: number;
  instrumen_id: number;
  teks_pertanyaan: string;
  tipe_jawaban: string;
  pilihan_jawaban: string[] | null;
  is_wajib: boolean;
  urutan: number;
}

export interface DosenApiItem {
  id: number;
  prodi_id: number;
  nidn?: string | null;
  nuptk?: string | null;
  nip?: string | null;
  nama_lengkap: string;
  jabatan?: string | null;
  gelar_depan?: string | null;
  gelar_belakang?: string | null;
  nik?: string | null;
  jenis_kelamin?: string | null;
  tempat_lahir?: string | null;
  tanggal_lahir?: string | null;
  agama?: string | null;
  foto?: string | null;
  foto_profil?: string | null;
  alamat?: string | null;
  rt?: string | null;
  rw?: string | null;
  kelurahan?: string | null;
  kecamatan?: string | null;
  kota_kabupaten?: string | null;
  provinsi?: string | null;
  kode_pos?: string | null;
  email?: string | null;
  no_telepon?: string | null;
  status_kepegawaian?: string | null;
  pangkat_golongan?: string | null;
  pendidikan_terakhir?: string | null;
  status_dosen?: string | null;
  unit_kerja?: string | null;
  status_pegawai?: string | null;
  program_studi?: {
    id: number;
    nama_prodi: string;
  } | null;
}

export interface PegawaiApiItem {
  id: number;
  nip?: string | null;
  nidn?: string | null;
  nuptk?: string | null;
  nama_lengkap: string;
  prodi_id?: number | null;
  unit_kerja?: string | null;
  jabatan?: string | null;
  email?: string | null;
  no_telepon?: string | null;
  [field: string]: unknown;
  status_pegawai: "Aktif" | "Non-Aktif";
}

export interface ProdiApiItem {
  id: number;
  kode_prodi: string;
  nama_prodi: string;
  jenjang: string;
}

export interface UserApiItem {
  id: number;
  username: string;
  nama?: string | null;
  jabatan?: string | null;
  role_id: number;
  prodi_id?: number | null;
  is_active: boolean | number;
  program_studi?: {
    id: number;
    nama_prodi: string;
  } | null;
  prodi?: string | { id?: number; nama_prodi?: string } | null;
  role?: {
    id: number;
    nama_role: string;
  } | null;
}

export interface ModalData {
  title: string;
  type: string;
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
}

// Tracer Study Alumni Data Types
export interface KuesionerItem {
  id: number;
  judul: string;
  kategori: 'Pekerjaan' | 'Kompetensi' | 'Kepuasan' | 'Identitas';
  deskripsi?: string;
  status: 'Belum Diisi' | 'Dalam Proses' | 'Selesai';
  totalPertanyaan: number;
  terjawab: number;
  tenggatWaktu: string;
}

export interface RiwayatPekerjaan {
  id: number;
  namaPerusahaan: string;
  posisi: string;
  bidangIndustri: string;
  tahunMulai: number;
  tahunSelesai?: number | null;
  statusPekerjaan: 'Penuh Waktu' | 'Paruh Waktu' | 'Wirausaha' | 'Freelance';
  kesesuaianBidang: 'Sangat Sesuai' | 'Sesuai' | 'Kurang Sesuai' | 'Tidak Sesuai';
  pendapatan?: string;
}

export interface User {
  id: number;
  name: string;
  email: string;
  role: 'admin' | 'alumni' | 'dosen' | 'kaprodi';
  avatarUrl?: string;
  nim?: string;
  prodi?: string;
  tahunLulus?: number;
}

export interface TracerStat {
  id: string;
  label: string;
  value: string | number;
  change?: string;
  isPositive?: boolean;
  description?: string;
}

export interface ActivityLog {
  id: number;
  user: string;
  action: string;
  timestamp: string;
  type: 'kuesioner' | 'profile' | 'export' | 'auth';
}

export interface PeriodeTracer {
  id: number;
  tahun: number;
  namaPeriode: string;
  tanggalMulai: string;
  tanggalSelesai: string;
  targetTahunLulus: number[];
  isActive: boolean;
}
