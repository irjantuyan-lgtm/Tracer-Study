import { useEffect, useState } from "react";
import { AlumniPage, AlumniData } from "../types";
import { AlumniIcon } from "../components/AlumniIcon";
import { formatDateTimeWita, formatDateWita } from "../../utils";
import { getAuthToken } from "../../utils/auth";
import { apiErrorMessage } from "../../services/api";

interface HistoryResponse {
  id: number;
  status_pengisian: "Draft" | "Terkirim";
  waktu_kirim: string | null;
  periode?: {
    id: number;
    nama_periode: string;
    tahun_periode: number;
    tanggal_selesai: string;
  } | null;
  jawaban_details?: Array<{
    id: number;
    teks_jawaban: string | null;
    pertanyaan?: { teks_pertanyaan: string } | null;
  }>;
}

interface ActivePeriod {
  id: number;
  nama_periode: string;
  tahun_periode: number;
  tanggal_selesai: string;
}

function displayAnswer(answer: string | null): string {
  if (!answer) return "-";

  try {
    const parsed: unknown = JSON.parse(answer);
    if (Array.isArray(parsed)) {
      return parsed.filter((value): value is string => typeof value === "string").join(", ");
    }
  } catch {
    return answer;
  }

  return answer;
}

export function AlumniHistoryView({
  navigate,
  alumni,
}: {
  navigate: (page: AlumniPage) => void;
  alumni?: AlumniData | null;
}) {
  const [history, setHistory] = useState<HistoryResponse[]>([]);
  const [activePeriod, setActivePeriod] = useState<ActivePeriod | null>(null);
  const [selectedResponse, setSelectedResponse] = useState<HistoryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const token = getAuthToken();

    if (!token) {
      setError("Sesi login berakhir. Silakan login kembali.");
      setLoading(false);
      return () => controller.abort();
    }

    const headers = {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    };

    Promise.all([
      fetch("/api/alumni/kuesioner/riwayat", { headers, signal: controller.signal }),
      fetch("/api/alumni/kuesioner/status", { headers, signal: controller.signal }),
    ])
      .then(async ([historyResponse, statusResponse]) => {
        const historyJson = await historyResponse.json();
        const statusJson = await statusResponse.json();

        if (!historyResponse.ok) {
          throw new Error(apiErrorMessage(historyResponse.status, historyJson.message, "Gagal memuat riwayat kuesioner."));
        }
        if (!statusResponse.ok) {
          throw new Error(apiErrorMessage(statusResponse.status, statusJson.message, "Gagal memuat periode aktif."));
        }

        setHistory(Array.isArray(historyJson.data) ? historyJson.data : []);
        setActivePeriod(statusJson.periode || null);
      })
      .catch((requestError: Error) => {
        if (requestError.name !== "AbortError") {
          setError(requestError.message || "Gagal memuat riwayat kuesioner.");
        }
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, []);

  const hasActiveResponse = activePeriod
    ? history.some((response) => response.periode?.id === activePeriod.id)
    : false;

  return (
    <div className="page-content">
      <div className="page-heading">
        <div>
          <span className="eyebrow">AKTIVITAS ALUMNI</span>
          <h1>Riwayat Kuesioner</h1>
          <p>Pantau status pengisian dan jawaban dari setiap periode.</p>
        </div>
      </div>

      {error && <p className="error-state" role="alert">{error}</p>}
      {loading ? (
        <p role="status">Memuat riwayat kuesioner...</p>
      ) : (
        <div className="history-list">
          {activePeriod && !hasActiveResponse && (
            <article className="history-card card">
              <span className="card-icon orange"><AlumniIcon name="clipboard" /></span>
              <div>
                <span className="status-pill pending">Belum diisi</span>
                <h2>{activePeriod.nama_periode}</h2>
                <p>
                  Periode {activePeriod.tahun_periode} · Batas pengisian{" "}
                  {formatDateWita(activePeriod.tanggal_selesai)}
                </p>
              </div>
              <button type="button" className="primary-button" onClick={() => navigate("questionnaire")}>
                Isi sekarang <AlumniIcon name="arrow" size={16} />
              </button>
            </article>
          )}

          {history.map((response) => {
            const isSubmitted = response.status_pengisian === "Terkirim";
            const responseDate = response.waktu_kirim
              ? formatDateTimeWita(response.waktu_kirim)
              : null;

            return (
              <article className={`history-card card ${isSubmitted ? "muted" : ""}`} key={response.id}>
                <span className={`card-icon ${isSubmitted ? "green" : "orange"}`}>
                  <AlumniIcon name={isSubmitted ? "check" : "clipboard"} />
                </span>
                <div>
                  <span className={`status-pill ${isSubmitted ? "completed" : "pending"}`}>
                    {isSubmitted ? "Terkirim" : "Draft"}
                  </span>
                  <h2>{response.periode?.nama_periode || "Periode tidak tersedia"}</h2>
                  <p>
                    {responseDate
                      ? `Dikirim pada ${responseDate}`
                      : `Periode ${response.periode?.tahun_periode ?? "-"}`}
                  </p>
                </div>
                {isSubmitted ? (
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => setSelectedResponse(response)}
                  >
                    Lihat jawaban
                  </button>
                ) : activePeriod?.id === response.periode?.id ? (
                  <button type="button" className="primary-button" onClick={() => navigate("questionnaire")}>
                    Lanjutkan
                  </button>
                ) : null}
              </article>
            );
          })}

          {!activePeriod && history.length === 0 && !error && (
            <section className="empty-state card">
              <h2>Belum ada riwayat kuesioner</h2>
              <p>Belum ada periode aktif atau jawaban yang tersimpan untuk akun ini.</p>
            </section>
          )}
        </div>
      )}

      {selectedResponse && (
        <div className="alumni-modal-scrim" onClick={() => setSelectedResponse(null)}>
          <div
            className="alumni-modal-card modal-history"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="history-answer-title"
          >
            <div className="alumni-modal-header">
              <div className="modal-history-header-left">
                <div className="alumni-modal-icon green"><AlumniIcon name="check" size={22} /></div>
                <div className="modal-history-title-group">
                  <h3 id="history-answer-title">{selectedResponse.periode?.nama_periode || "Jawaban Kuesioner"}</h3>
                  <div className="modal-history-subtitle">
                    <span>{alumni?.nama_lengkap || "Alumni"}</span>
                    <span>·</span>
                    <span className="status-pill completed">Terkirim</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="icon-button modal-close-btn"
                onClick={() => setSelectedResponse(null)}
                aria-label="Tutup"
              >
                <AlumniIcon name="close" size={18} />
              </button>
            </div>

            <div className="modal-history-body">
              {(selectedResponse.jawaban_details || []).length === 0 ? (
                <p>Tidak ada detail jawaban pada periode ini.</p>
              ) : (
                <div className="qa-list">
                  {selectedResponse.jawaban_details?.map((answer, index) => (
                    <div key={answer.id} className="qa-card">
                      <div className="qa-card-top">
                        <span className="qa-category">Tracer Study</span>
                        <span className="qa-num">Pertanyaan #{index + 1}</span>
                      </div>
                      <div className="qa-question">
                        {answer.pertanyaan?.teks_pertanyaan || `Pertanyaan ${index + 1}`}
                      </div>
                      <div className="qa-answer">
                        <AlumniIcon name="check" size={14} />
                        <span>{displayAnswer(answer.teks_jawaban)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="modal-history-footer">
              <button type="button" className="primary-button" onClick={() => setSelectedResponse(null)}>
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
