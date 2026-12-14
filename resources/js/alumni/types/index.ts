import { ReactNode } from "react";

export type AlumniPage =
  | "dashboard"
  | "profile"
  | "questionnaire"
  | "history"
  | "settings";

export type AlumniIconName =
  | "home"
  | "user"
  | "clipboard"
  | "clock"
  | "settings"
  | "logout"
  | "bell"
  | "check"
  | "arrow"
  | "briefcase"
  | "calendar"
  | "book"
  | "mail"
  | "phone"
  | "map"
  | "menu"
  | "close"
  | "edit"
  | "info"
  | "chevron";

export interface AlumniNavItem {
  id: AlumniPage;
  label: string;
  icon: AlumniIconName;
}

export interface RiwayatPekerjaanItem {
  id: number;
  urutan_data: number;
  nama_instansi_perusahaan: string;
  status_pekerjaan: "Swasta" | "Wiraswasta" | "ASN";
  jabatan: string | null;
}

export interface AlumniData {
  id?: number;
  user_id?: number;
  prodi_id?: number;
  updated_at?: string | null;
  nama_lengkap: string;
  nim: string;
  program_studi?: string | { id?: number; nama_prodi: string; kode_prodi?: string };
  tahun_masuk?: string | number;
  tahun_lulus?: string | number;
  email_kontak: string;
  no_telepon?: string;
  domisili?: string;
  alamat?: string | null;
  agama?: string | null;
  status_alumni?: string;
  foto_profil?: string | null;
  akun_linkedin?: string;
  akun_ig?: string;
  akun_tiktok?: string;
  akun_twitter?: string;
  is_lanjut_studi?: boolean;
  institusi_lanjut?: string;
  prodi_lanjut?: string;
  detail_lanjut_studi?: string | null;
  riwayat_pekerjaan?: RiwayatPekerjaanItem[];
}

export interface KuesionerAnswers {
  aktivitas_saat_ini: string;
  waktu_tunggu: string;
  kesesuaian_bidang: string;
  tingkat_pendapatan: string;
  saran_kurikulum: string;
  kepuasan_layanan: string;
}

export interface PeriodeTracerItem {
  id: number;
  nama_periode: string;
  tahun_periode: string;
  tanggal_mulai: string;
  tanggal_selesai: string;
  status_periode: "Aktif" | "Ditutup";
  status_pengisian: "Belum diisi" | "Terkirim" | "Menunggu Revisi";
  waktu_kirim?: string;
  alasan_revisi?: string;
}
