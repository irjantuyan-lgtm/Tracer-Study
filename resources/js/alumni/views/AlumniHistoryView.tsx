import { useEffect, useState } from "react";
import { AlumniPage, AlumniData } from "../types";
import { AlumniIcon } from "../components/AlumniIcon";

export function AlumniHistoryView({
  navigate,
  alumni,
}: {
  navigate: (page: AlumniPage) => void;
  alumni?: AlumniData | null;
}) {
  const [sudahMengisi, setSudahMengisi] = useState(false);
  const [waktuKirim, setWaktuKirim] = useState<string | null>(null);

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
            setWaktuKirim(new Date(json.respons.waktu_kirim).toLocaleDateString("id-ID", {
              day: "numeric",
              month: "long",
              year: "numeric"
            }));
          }
        }
      })
      .catch(() => {});
  }, []);

  return (
    <div className="page-content">
      <div className="page-heading">
        <div>
          <span className="eyebrow">AKTIVITAS ALUMNI</span>
          <h1>Riwayat Kuesioner</h1>
          <p>Pantau status pengisian dari setiap periode.</p>
        </div>
      </div>
      <div className="history-list">
        <article className={`history-card card ${sudahMengisi ? "muted" : ""}`}>
          <span className={`card-icon ${sudahMengisi ? "green" : "orange"}`}>
            <AlumniIcon name={sudahMengisi ? "check" : "clipboard"} />
          </span>
          <div>
            <span className={`status-pill ${sudahMengisi ? "completed" : "pending"}`}>
              {sudahMengisi ? "Selesai" : "Belum diisi"}
            </span>
            <h2>Tracer Study 2024–2025</h2>
            <p>
              {sudahMengisi
                ? `Terkirim ke Admin FAST${waktuKirim ? ` pada ${waktuKirim}` : ""}`
                : "Periode pengisian 1 Jan 2024 – 31 Des 2025"}
            </p>
          </div>
          <button
            className={sudahMengisi ? "secondary-button" : "primary-button"}
            onClick={() => navigate("questionnaire")}
          >
            {sudahMengisi ? "Lihat jawaban" : "Isi sekarang"}{" "}
            <AlumniIcon name="arrow" size={16} />
          </button>
        </article>

        <article className="history-card card muted">
          <span className="card-icon green">
            <AlumniIcon name="check" />
          </span>
          <div>
            <span className="status-pill completed">Selesai</span>
            <h2>Tracer Study 2023–2024</h2>
            <p>Dikirim pada 18 November 2024</p>
          </div>
          <button
            className="secondary-button"
            onClick={() => {
              const company =
                alumni?.riwayat_pekerjaan?.[0]?.nama_instansi_perusahaan ||
                "PT Teknologi Digital";
              alert(
                `Ringkasan Jawaban Periode 2023–2024:\n• Alumni: ${
                  alumni?.nama_lengkap || "Alumni FAST"
                }\n• Aktivitas: Bekerja penuh waktu (${company})\n• Waktu tunggu: 2 bulan\n• Kesesuaian studi: Sangat sesuai\nStatus: Terverifikasi oleh Admin Prodi`
              );
            }}
          >
            Lihat ringkasan
          </button>
        </article>
      </div>
    </div>
  );
}
