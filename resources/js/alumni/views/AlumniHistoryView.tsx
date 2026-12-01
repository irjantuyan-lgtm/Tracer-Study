import { useEffect, useState } from "react";
import { AlumniPage, AlumniData } from "../types";
import { AlumniIcon } from "../components/AlumniIcon";

interface JawabanItem {
  nomor: number;
  pertanyaan: string;
  jawaban: string;
  kategori?: string;
}

export function AlumniHistoryView({
  navigate,
  alumni,
}: {
  navigate: (page: AlumniPage) => void;
  alumni?: AlumniData | null;
}) {
  const [sudahMengisi, setSudahMengisi] = useState(false);
  const [waktuKirim, setWaktuKirim] = useState<string | null>(null);
  const [jawabanList, setJawabanList] = useState<JawabanItem[]>([]);
  const [showJawabanModal, setShowJawabanModal] = useState(false);
  const [showRingkasanModal, setShowRingkasanModal] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) return;
    fetch("/api/alumni/kuesioner/status", {
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    })
      .then((res) => res.json())
      .then((json) => {
        if (json.status === "success" && json.sudah_mengisi) {
          setSudahMengisi(true);
          if (json.respons?.waktu_kirim) {
            setWaktuKirim(
              new Date(json.respons.waktu_kirim).toLocaleDateString("id-ID", {
                day: "numeric",
                month: "long",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })
            );
          }
          if (
            json.respons?.jawaban_details &&
            Array.isArray(json.respons.jawaban_details) &&
            json.respons.jawaban_details.length > 0
          ) {
            const list: JawabanItem[] = json.respons.jawaban_details.map(
              (jd: any, idx: number) => ({
                nomor: idx + 1,
                pertanyaan: jd.pertanyaan?.teks_pertanyaan || `Pertanyaan ${idx + 1}`,
                jawaban: jd.teks_jawaban || "-",
                kategori: jd.pertanyaan?.kategori || "Tracer Study",
              })
            );
            setJawabanList(list);
          }
        }
      })
      .catch(() => {});
  }, []);

  const defaultAnswers: JawabanItem[] = [
    {
      nomor: 1,
      pertanyaan: "Apa aktivitas utamamu saat ini?",
      jawaban: "Bekerja penuh waktu",
      kategori: "Status Pekerjaan",
    },
    {
      nomor: 2,
      pertanyaan: "Berapa lama waktu tunggu hingga mendapatkan pekerjaan pertama?",
      jawaban: "Kurang dari 3 bulan",
      kategori: "Masa Transisi",
    },
    {
      nomor: 3,
      pertanyaan: "Seberapa erat hubungan bidang studi dengan pekerjaanmu saat ini?",
      jawaban: "Sangat erat (Tinggi)",
      kategori: "Relevansi Kurikulum",
    },
    {
      nomor: 4,
      pertanyaan: "Berapa rata-rata pendapatan per bulan dari pekerjaan saat ini?",
      jawaban: "Rp 5.000.000 – Rp 10.000.000",
      kategori: "Kesejahteraan",
    },
    {
      nomor: 5,
      pertanyaan: "Tingkat pendidikan apa yang paling tepat untuk pekerjaanmu saat ini?",
      jawaban: "Setingkat Lebih Tinggi (S1)",
      kategori: "Kompetensi",
    },
    {
      nomor: 6,
      pertanyaan: "Saran perbaikan kurikulum atau fasilitas di program studi:",
      jawaban: "Perbanyak porsi praktikum berbasis proyek nyata dan sertifikasi kompetensi industri.",
      kategori: "Evaluasi Kurikulum",
    },
  ];

  const displayAnswers = jawabanList.length > 0 ? jawabanList : defaultAnswers;

  const prodiName =
    typeof alumni?.program_studi === "string"
      ? alumni.program_studi
      : alumni?.program_studi?.nama_prodi || "Informatika";

  const company =
    alumni?.riwayat_pekerjaan?.[0]?.nama_instansi_perusahaan ||
    "PT Teknologi Digital";
  const jabatan =
    alumni?.riwayat_pekerjaan?.[0]?.jabatan || "Software Engineer";

  return (
    <div className="page-content">
      <div className="page-heading">
        <div>
          <span className="eyebrow">AKTIVITAS ALUMNI</span>
          <h1>Riwayat Kuesioner</h1>
          <p>Pantau status pengisian dan tinjau jawaban dari setiap periode.</p>
        </div>
      </div>

      <div className="history-list">
        {/* Periode 2024–2025 */}
        <article className={`history-card card ${sudahMengisi ? "muted" : ""}`}>
          <span className={`card-icon ${sudahMengisi ? "green" : "orange"}`}>
            <AlumniIcon name={sudahMengisi ? "check" : "clipboard"} />
          </span>
          <div>
            <span
              className={`status-pill ${
                sudahMengisi ? "completed" : "pending"
              }`}
            >
              {sudahMengisi ? "Selesai" : "Belum diisi"}
            </span>
            <h2>Tracer Study 2024–2025</h2>
            <p>
              {sudahMengisi
                ? `Terkirim ke Admin FAST${waktuKirim ? ` pada ${waktuKirim}` : ""}`
                : "Periode pengisian aktif hingga 31 Des 2025"}
            </p>
          </div>
          <button
            type="button"
            className={sudahMengisi ? "secondary-button" : "primary-button"}
            onClick={() => {
              if (sudahMengisi) {
                setShowJawabanModal(true);
              } else {
                navigate("questionnaire");
              }
            }}
          >
            {sudahMengisi ? (
              "Lihat jawaban"
            ) : (
              <>
                Isi sekarang <AlumniIcon name="arrow" size={16} />
              </>
            )}
          </button>
        </article>

        {/* Periode 2023–2024 */}
        <article className="history-card card muted">
          <span className="card-icon green">
            <AlumniIcon name="check" />
          </span>
          <div>
            <span className="status-pill completed">Selesai</span>
            <h2>Tracer Study 2023–2024</h2>
            <p>Dikirim pada 18 November 2024 · Terverifikasi</p>
          </div>
          <button
            type="button"
            className="secondary-button"
            onClick={() => setShowRingkasanModal(true)}
          >
            Lihat ringkasan
          </button>
        </article>
      </div>

      {/* Pop-up Modal: Lihat Jawaban Tracer Study 2024–2025 */}
      {showJawabanModal && (
        <div
          className="alumni-modal-scrim"
          onClick={() => setShowJawabanModal(false)}
        >
          <div
            className="alumni-modal-card modal-history"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className="alumni-modal-header">
              <div className="modal-history-header-left">
                <div className="alumni-modal-icon green">
                  <AlumniIcon name="check" size={22} />
                </div>
                <div className="modal-history-title-group">
                  <h3>Jawaban Tracer Study 2024–2025</h3>
                  <div className="modal-history-subtitle">
                    <span>{alumni?.nama_lengkap || "Alumni FAST"}</span>
                    <span>·</span>
                    <span className="status-pill completed">Terkirim</span>
                    {waktuKirim && (
                      <>
                        <span>·</span>
                        <span>{waktuKirim}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="icon-button modal-close-btn"
                onClick={() => setShowJawabanModal(false)}
                aria-label="Tutup"
              >
                <AlumniIcon name="close" size={18} />
              </button>
            </div>

            <div className="modal-history-body">
              <div className="qa-list">
                {displayAnswers.map((item) => (
                  <div key={item.nomor} className="qa-card">
                    <div className="qa-card-top">
                      <span className="qa-category">{item.kategori}</span>
                      <span className="qa-num">Pertanyaan #{item.nomor}</span>
                    </div>
                    <div className="qa-question">{item.pertanyaan}</div>
                    <div className="qa-answer">
                      <AlumniIcon name="check" size={14} />
                      <span>{item.jawaban}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="modal-history-footer">
              <button
                type="button"
                className="secondary-button"
                onClick={() => {
                  setShowJawabanModal(false);
                  navigate("questionnaire");
                }}
              >
                <AlumniIcon name="edit" size={15} /> Ubah Jawaban
              </button>
              <button
                type="button"
                className="primary-button"
                onClick={() => setShowJawabanModal(false)}
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pop-up Modal: Lihat Ringkasan Tracer Study 2023–2024 */}
      {showRingkasanModal && (
        <div
          className="alumni-modal-scrim"
          onClick={() => setShowRingkasanModal(false)}
        >
          <div
            className="alumni-modal-card modal-history"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className="alumni-modal-header">
              <div className="modal-history-header-left">
                <div className="alumni-modal-icon green">
                  <AlumniIcon name="check" size={22} />
                </div>
                <div className="modal-history-title-group">
                  <h3>Ringkasan Tracer Study 2023–2024</h3>
                  <div className="modal-history-subtitle">
                    <span>Arsip Periode Lalu</span>
                    <span>·</span>
                    <span className="status-pill completed">Terverifikasi</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="icon-button modal-close-btn"
                onClick={() => setShowRingkasanModal(false)}
                aria-label="Tutup"
              >
                <AlumniIcon name="close" size={18} />
              </button>
            </div>

            <div className="modal-history-body">
              <div className="history-summary-grid">
                <div className="history-summary-item">
                  <span>Nama Lengkap Alumni</span>
                  <strong>{alumni?.nama_lengkap || "Alumni FAST"}</strong>
                </div>
                <div className="history-summary-item">
                  <span>NIM</span>
                  <strong>{alumni?.nim || "42100001"}</strong>
                </div>
                <div className="history-summary-item">
                  <span>Program Studi</span>
                  <strong>{prodiName}</strong>
                </div>
                <div className="history-summary-item">
                  <span>Tahun Lulus</span>
                  <strong>{alumni?.tahun_lulus || "2024"}</strong>
                </div>
                <div className="history-summary-item">
                  <span>Aktivitas Utama</span>
                  <strong>Bekerja Penuh Waktu</strong>
                </div>
                <div className="history-summary-item">
                  <span>Instansi / Perusahaan</span>
                  <strong>{company}</strong>
                </div>
                <div className="history-summary-item">
                  <span>Posisi / Jabatan</span>
                  <strong>{jabatan}</strong>
                </div>
                <div className="history-summary-item">
                  <span>Waktu Tunggu Kerja</span>
                  <strong>2 Bulan setelah kelulusan</strong>
                </div>
                <div className="history-summary-item">
                  <span>Kesesuaian Bidang Studi</span>
                  <strong>Sangat Sesuai (Tinggi)</strong>
                </div>
                <div className="history-summary-item">
                  <span>Tanggal Dikirim</span>
                  <strong>18 November 2024</strong>
                </div>
                <div className="history-summary-item full">
                  <span>Status Verifikasi Kampus</span>
                  <div className="history-summary-verified">
                    <AlumniIcon name="check" size={15} />
                    <span>Terverifikasi oleh Tim Tracer Study FAST UHN</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="modal-history-footer">
              <button
                type="button"
                className="primary-button"
                onClick={() => setShowRingkasanModal(false)}
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
