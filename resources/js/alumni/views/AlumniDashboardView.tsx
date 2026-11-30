import { useEffect, useState } from "react";
import { AlumniPage, AlumniData } from "../types";
import { AlumniIcon } from "../components/AlumniIcon";

export function AlumniDashboardView({
  navigate,
  alumni,
}: {
  navigate: (page: AlumniPage) => void;
  alumni?: AlumniData | null;
}) {
  const firstName = alumni?.nama_lengkap
    ? alumni.nama_lengkap.trim().split(" ")[0]
    : "Alumni";

  const [sudahMengisi, setSudahMengisi] = useState(false);
  const [infoModalOpen, setInfoModalOpen] = useState(false);
  const [lastUpdatedTime, setLastUpdatedTime] = useState(() => {
    const now = new Date();
    const hours = String(now.getHours()).padStart(2, "0");
    const minutes = String(now.getMinutes()).padStart(2, "0");
    return `${hours}.${minutes}`;
  });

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
        }
        const now = new Date();
        const hours = String(now.getHours()).padStart(2, "0");
        const minutes = String(now.getMinutes()).padStart(2, "0");
        setLastUpdatedTime(`${hours}.${minutes}`);
      })
      .catch(() => {});
  }, []);

  return (
    <div className="page-content">
      <section className="welcome">
        <div>
          <span className="eyebrow">SELAMAT DATANG KEMBALI</span>
          <h1>
            Halo, {firstName}! <span>Senang melihatmu.</span>
          </h1>
          <p>
            Kontribusimu membantu kampus memahami perjalanan alumni dan
            menyiapkan generasi berikutnya.
          </p>
        </div>
      </section>

      <section className="period-feature card">
        <div className="period-feature-main">
          <div className="period-top">
            <div className="card-icon orange">
              <AlumniIcon name="calendar" />
            </div>
            <span className="status-pill active">Periode aktif</span>
          </div>
          <span className="eyebrow">TRACER STUDY 2024–2025</span>
          <h2>Ceritakan perjalananmu setelah lulus.</h2>
          <p>
            Bagikan perkembangan terbaru untuk membantu kampus menyusun
            kurikulum dan layanan alumni yang lebih relevan.
          </p>
        </div>
        <div className="period-feature-side">
          <div className="period-metrics">
            <div>
              <span>Tahun periode</span>
              <strong>2024–2025</strong>
            </div>
            <div>
              <span>Batas pengisian</span>
              <strong>31 Des 2025</strong>
            </div>
          </div>
          <button
            className="primary-button"
            onClick={() => navigate("questionnaire")}
          >
            {sudahMengisi ? "Lihat Jawaban Kuesioner" : "Mulai Kuesioner"}{" "}
            <AlumniIcon name="arrow" size={18} />
          </button>
        </div>
      </section>

      <section className="section-block">
        <div className="section-title">
          <div>
            <span className="eyebrow">RINGKASAN AKUN</span>
            <h2>Yang perlu kamu selesaikan</h2>
          </div>
          <span className="updated">Diperbarui hari ini, {lastUpdatedTime}</span>
        </div>
        <div className="status-grid">
          <article
            className="status-card"
            style={{ cursor: "pointer" }}
            onClick={() => navigate("profile")}
          >
            <div className="card-icon green">
              <AlumniIcon name="user" />
            </div>
            <div>
              <span>Kelengkapan profil</span>
              <strong className="text-green">100% lengkap</strong>
              <p>
                Terakhir diperbarui{" "}
                {alumni?.updated_at
                  ? new Date(alumni.updated_at).toLocaleDateString("id-ID", {
                      day: "numeric",
                      month: "short",
                    })
                  : "Hari ini"}
              </p>
            </div>
            <AlumniIcon name="check" size={18} />
          </article>
          <article
            className="status-card"
            style={{ cursor: "pointer" }}
            onClick={() => navigate("questionnaire")}
          >
            <div className={`card-icon ${sudahMengisi ? "green" : "red"}`}>
              <AlumniIcon name={sudahMengisi ? "check" : "clipboard"} />
            </div>
            <div>
              <span>Status kuesioner</span>
              <strong className={sudahMengisi ? "text-green" : "text-red"}>
                {sudahMengisi ? "Sudah diisi" : "Belum diisi"}
              </strong>
              <p>Data periode 2024–2025</p>
            </div>
            <AlumniIcon name={sudahMengisi ? "check" : "chevron"} size={18} />
          </article>
          <article
            className="status-card"
            style={{ cursor: "pointer" }}
            onClick={() => navigate("history")}
          >
            <div className="card-icon blue">
              <AlumniIcon name="calendar" />
            </div>
            <div>
              <span>Status periode</span>
              <strong className="text-blue">Sedang aktif</strong>
              <p>Periode 2024–2025 · berakhir 31 Des</p>
            </div>
            <AlumniIcon name="check" size={18} />
          </article>
        </div>
      </section>

      <section className="info-banner">
        <div className="card-icon orange">
          <AlumniIcon name="book" />
        </div>
        <div>
          <strong>Mengapa data alumni penting?</strong>
          <p>
            Jawabanmu menjadi dasar pengembangan kurikulum dan layanan karier
            agar tetap relevan dengan dunia kerja.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setInfoModalOpen(true)}
        >
          Pelajari selengkapnya <AlumniIcon name="arrow" size={16} />
        </button>
      </section>

      {infoModalOpen && (
        <div
          className="alumni-modal-scrim"
          onClick={() => setInfoModalOpen(false)}
        >
          <div
            className="alumni-modal-card"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className="alumni-modal-header">
              <div className="alumni-modal-icon orange">
                <AlumniIcon name="book" size={22} />
              </div>
              <button
                type="button"
                className="icon-button modal-close-btn"
                onClick={() => setInfoModalOpen(false)}
                aria-label="Tutup"
              >
                <AlumniIcon name="close" size={18} />
              </button>
            </div>
            <h3>Mengapa Data Alumni Penting?</h3>
            <div className="alumni-modal-body">
              <p>
                Tracer study merupakan langkah strategis Fakultas Sains dan Teknologi (FAST)
                Universitas HKBP Nommensen untuk memetakan transisi alumni ke dunia kerja.
              </p>
              <ul className="alumni-modal-list">
                <li>
                  <strong>Pengembangan Kurikulum:</strong> Membantu program studi memperbarui
                  mata kuliah dan kompetensi agar selaras dengan tuntutan industri mutakhir.
                </li>
                <li>
                  <strong>Syarat Akreditasi Nasional:</strong> Data capaian lulusan menjadi
                  indikator penilaian penting akreditasi universitas dan fakultas.
                </li>
                <li>
                  <strong>Kerahasiaan Terjamin:</strong> Seluruh informasi dianalisis secara agregat
                  dan data pribadi Anda dijaga kerahasiaannya dengan aman.
                </li>
              </ul>
            </div>
            <div className="alumni-modal-footer">
              <button
                type="button"
                className="primary-button"
                onClick={() => setInfoModalOpen(false)}
              >
                Saya Mengerti
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
