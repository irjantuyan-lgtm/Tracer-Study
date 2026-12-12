import { useEffect, useState } from "react";
import { AlumniPage, AlumniData } from "../types";
import { AlumniIcon } from "../components/AlumniIcon";
import { formatDateWita, formatTimeWita } from "../../utils";
import { getAuthToken } from "../../utils/auth";
import { apiErrorMessage } from "../../services/api";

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
  const [activePeriod, setActivePeriod] = useState<{
    id: number;
    nama_periode: string;
    tahun_periode: number;
    tanggal_selesai: string;
  } | null>(null);
  const [infoModalOpen, setInfoModalOpen] = useState(false);
  const [lastUpdatedTime, setLastUpdatedTime] = useState("");
  const [statusError, setStatusError] = useState("");
  const profileFields = [alumni?.nama_lengkap, alumni?.email_kontak, alumni?.no_telepon];
  const profileCompletion = Math.round(
    (profileFields.filter((value) => Boolean(value?.trim())).length / profileFields.length) * 100,
  );

  useEffect(() => {
    const controller = new AbortController();
    const token = getAuthToken();
    if (!token) {
      setStatusError("Sesi login berakhir. Silakan login kembali.");
      return () => controller.abort();
    }

    fetch("/api/alumni/kuesioner/status", {
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) {
          throw new Error(apiErrorMessage(res.status, json.message, "Gagal memuat status kuesioner."));
        }
        return json;
      })
      .then((json) => {
        setActivePeriod(json.periode || null);
        setSudahMengisi(Boolean(json.sudah_mengisi));
        setStatusError("");
        setLastUpdatedTime(formatTimeWita(new Date()));
      })
      .catch((error: Error) => {
        if (error.name !== "AbortError") {
          setStatusError(error.message || "Gagal memuat status kuesioner.");
        }
      });

    return () => controller.abort();
  }, []);

  return (
    <div className="page-content">
      <section className="welcome">
        <div>
          <h1>
            Halo, {firstName}! <span>Senang melihatmu.</span>
          </h1>
          <p>
            Kontribusimu membantu kampus memahami perjalanan alumni dan
            menyiapkan generasi berikutnya.
          </p>
        </div>
      </section>

      {statusError && <p className="error-state" role="alert">{statusError}</p>}
      {activePeriod ? (
        <section className="period-feature card">
          <div className="period-feature-main">
            <div className="period-top">
              <div className="card-icon orange"><AlumniIcon name="calendar" /></div>
              <span className="status-pill active">Periode aktif</span>
            </div>
            <span className="eyebrow">TRACER STUDY {activePeriod.tahun_periode}</span>
            <h2>{activePeriod.nama_periode}</h2>
            <p>
              Bagikan perkembangan terbaru untuk membantu kampus menyusun
              kurikulum dan layanan alumni yang lebih relevan.
            </p>
          </div>
          <div className="period-feature-side">
            <div className="period-metrics">
              <div>
                <span>Tahun periode</span>
                <strong>{activePeriod.tahun_periode}</strong>
              </div>
              <div>
                <span>Batas pengisian</span>
                <strong>{formatDateWita(activePeriod.tanggal_selesai)}</strong>
              </div>
            </div>
            <button
              className="primary-button"
              onClick={() => navigate("questionnaire")}
              disabled={statusError !== ""}
            >
              {sudahMengisi ? "Lihat Jawaban Kuesioner" : "Mulai Kuesioner"}{" "}
              <AlumniIcon name="arrow" size={18} />
            </button>
          </div>
        </section>
      ) : (
        <section className="period-feature card">
          <div className="period-feature-main">
            <div className="period-top">
              <div className="card-icon orange"><AlumniIcon name="calendar" /></div>
              <span className="status-pill pending">Tidak ada periode aktif</span>
            </div>
            <h2>Belum ada kuesioner yang dapat diisi.</h2>
            <p>Periode tracer study akan tampil di sini setelah dibuka untuk program studimu.</p>
          </div>
        </section>
      )}

      <section className="section-block">
        <div className="section-title">
          <div>
            <span className="eyebrow">RINGKASAN AKUN</span>
            <h2>Yang perlu kamu selesaikan</h2>
          </div>
          <span className="updated">
            {lastUpdatedTime ? `Diperbarui hari ini, ${lastUpdatedTime}` : "Status belum diperbarui"}
          </span>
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
              <strong className="text-green">{profileCompletion}% lengkap</strong>
              <p>
                Terakhir diperbarui{" "}
                {alumni?.updated_at
                  ? formatDateWita(alumni.updated_at)
                  : "Belum diperbarui"}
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
              <p>{activePeriod?.nama_periode || "Tidak ada periode aktif"}</p>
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
              <strong className={activePeriod ? "text-blue" : "text-red"}>
                {activePeriod ? "Sedang aktif" : "Tidak aktif"}
              </strong>
              <p>{activePeriod?.nama_periode || "Belum ada periode tracer study"}</p>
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
                Universitas I Gusti Bagus Sugriwa Denpasar untuk memetakan transisi alumni ke dunia kerja.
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
