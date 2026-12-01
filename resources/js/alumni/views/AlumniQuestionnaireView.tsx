import { useEffect, useState } from "react";
import { AlumniIcon } from "../components/AlumniIcon";
import { AlumniData } from "../types";

export function AlumniQuestionnaireView({
  alumni,
}: {
  alumni?: AlumniData | null;
}) {
  const [step, setStep] = useState(1);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [answers, setAnswers] = useState({
    activity: "Bekerja penuh waktu",
    waitingTime: "Kurang dari 3 bulan",
    relevance: "Sangat relevan",
    curriculumFeedback: "",
    satisfaction: "Sangat puas",
  });

  const steps = ["Data Pribadi", "Kuesioner", "Umpan Balik"];

  const setAnswer = (key: keyof typeof answers, value: string) => {
    setAnswers((current) => ({ ...current, [key]: value }));
  };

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
          setSubmitted(true);
        }
      })
      .catch(() => {});
  }, []);

  const handleNextOrSubmit = async () => {
    setErrorMsg("");
    if (step === 1) {
      setStep(2);
      return;
    }

    if (step === 2) {
      if (!answers.activity) {
        setErrorMsg("Harap pilih aktivitas utamamu saat ini.");
        return;
      }
      if (!answers.waitingTime) {
        setErrorMsg("Harap pilih waktu tunggu kerja pertama.");
        return;
      }
      if (!answers.relevance) {
        setErrorMsg("Harap pilih relevansi bidang studi.");
        return;
      }
      setStep(3);
      return;
    }

    if (step === 3) {
      if (!answers.satisfaction) {
        setErrorMsg("Harap pilih tingkat kepuasan secara keseluruhan.");
        return;
      }

      const token = localStorage.getItem("token");
      if (!token) {
        setErrorMsg("Sesi login berakhir. Silakan login kembali.");
        return;
      }

      setSubmitting(true);
      try {
        const res = await fetch("/api/alumni/kuesioner/submit", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            answers: {
              activity: answers.activity,
              waitingTime: answers.waitingTime,
              relevance: answers.relevance,
              curriculumFeedback: answers.curriculumFeedback || "-",
              satisfaction: answers.satisfaction,
            },
          }),
        });

        const json = await res.json();
        if (!res.ok) {
          setErrorMsg(json.message || "Gagal mengirim kuesioner.");
          return;
        }

        setSubmitted(true);
      } catch {
        setErrorMsg("Gagal terhubung ke server backend.");
      } finally {
        setSubmitting(false);
      }
    }
  };

  if (submitted) {
    return (
      <div className="page-content">
        <div className="success-state card">
          <div className="success-mark">
            <AlumniIcon name="check" size={42} />
          </div>
          <span className="eyebrow">BERHASIL TERKIRIM</span>
          <h1>Terima kasih atas kontribusimu!</h1>
          <p>
            Jawaban kuesionermu telah berhasil tersimpan di sistem Tracer Study
            dan telah masuk ke data evaluasi Admin FAST.
          </p>
          <button
            className="primary-button"
            onClick={() => {
              setSubmitted(false);
              setStep(1);
            }}
          >
            Lihat & edit jawaban
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="page-content">
      <div className="questionnaire-head">
        <div>
          <span className="eyebrow">TRACER STUDY 2024–2025</span>
          <h1>Kuesioner Alumni</h1>
          <p>Isi sesuai kondisi terkini. Jawabanmu tersimpan otomatis di database.</p>
        </div>
        <div className="save-badge">
          <AlumniIcon name="check" size={16} /> Terhubung ke database
        </div>
      </div>

      <div className="stepper card">
        {steps.map((label, index) => (
          <div
            key={label}
            className={`step ${step >= index + 1 ? "active" : ""}`}
          >
            <span>
              {step > index + 1 ? (
                <AlumniIcon name="check" size={15} />
              ) : (
                index + 1
              )}
            </span>
            <b>{label}</b>
          </div>
        ))}
      </div>

      <div className="question-card card">
        <div className="question-count">
          Bagian {step} dari 3 <span>{Math.round((step / 3) * 100)}% selesai</span>
        </div>

        {errorMsg && (
          <div
            style={{
              padding: "10px 14px",
              background: "#fef2f2",
              border: "1px solid #fecaca",
              color: "#dc2626",
              borderRadius: "8px",
              marginBottom: "14px",
              fontSize: "13px",
            }}
          >
            {errorMsg}
          </div>
        )}

        {step === 1 ? (
          <div className="form-grid">
            <label className="full">
              Nama lengkap
              <input value={alumni?.nama_lengkap || ""} readOnly />
            </label>
            <label>
              NIM
              <input value={alumni?.nim || ""} readOnly />
            </label>
            <label>
              Tahun lulus
              <input
                value={alumni?.tahun_lulus ? String(alumni.tahun_lulus) : ""}
                readOnly
              />
            </label>
            <label>
              Program studi
              <input
                value={
                  typeof alumni?.program_studi === "string"
                    ? alumni.program_studi
                    : alumni?.program_studi?.nama_prodi || "Informatika"
                }
                readOnly
              />
            </label>
            <label>
              Nomor WhatsApp
              <input defaultValue={alumni?.no_telepon || "083870807947"} />
            </label>
            <div className="locked-note full">
              <AlumniIcon name="info" size={17} /> Data akademik dikunci. Hubungi
              admin jika ada ketidaksesuaian.
            </div>
          </div>
        ) : step === 2 ? (
          <div className="questions">
            <fieldset>
              <legend>Apa aktivitas utamamu saat ini?</legend>
              <div className="option-grid">
                {[
                  "Bekerja penuh waktu",
                  "Bekerja paruh waktu",
                  "Wiraswasta",
                  "Melanjutkan pendidikan",
                  "Mencari pekerjaan",
                ].map((option) => (
                  <label
                    key={option}
                    className={`option-card ${
                      answers.activity === option ? "selected" : ""
                    }`}
                  >
                    <input
                      type="radio"
                      name="activity"
                      value={option}
                      checked={answers.activity === option}
                      onChange={() => setAnswer("activity", option)}
                    />
                    {option}
                    <i>
                      <AlumniIcon name="check" size={13} />
                    </i>
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset>
              <legend>
                Berapa lama waktu tunggu hingga mendapatkan pekerjaan pertama?
              </legend>
              <div className="option-grid">
                {[
                  "Kurang dari 3 bulan",
                  "3–6 bulan",
                  "Lebih dari 6 bulan",
                  "Belum bekerja",
                ].map((option) => (
                  <label
                    key={option}
                    className={`option-card ${
                      answers.waitingTime === option ? "selected" : ""
                    }`}
                  >
                    <input
                      type="radio"
                      name="waitingTime"
                      value={option}
                      checked={answers.waitingTime === option}
                      onChange={() => setAnswer("waitingTime", option)}
                    />
                    {option}
                    <i>
                      <AlumniIcon name="check" size={13} />
                    </i>
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset>
              <legend>
                Seberapa relevan bidang studi dengan pekerjaanmu saat ini?
              </legend>
              <div className="option-grid">
                {[
                  "Sangat relevan",
                  "Cukup relevan",
                  "Kurang relevan",
                  "Tidak relevan",
                ].map((option) => (
                  <label
                    key={option}
                    className={`option-card ${
                      answers.relevance === option ? "selected" : ""
                    }`}
                  >
                    <input
                      type="radio"
                      name="relevance"
                      value={option}
                      checked={answers.relevance === option}
                      onChange={() => setAnswer("relevance", option)}
                    />
                    {option}
                    <i>
                      <AlumniIcon name="check" size={13} />
                    </i>
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
        ) : (
          <div className="feedback-panel">
            <span className="card-icon orange">
              <AlumniIcon name="book" />
            </span>
            <h2>Umpan balik untuk kampus</h2>
            <p>Ceritakan pengalaman dan saranmu untuk FAST.</p>
            <label>
              Saran untuk pengembangan kurikulum
              <textarea
                placeholder="Tuliskan jawabanmu di sini..."
                value={answers.curriculumFeedback}
                onChange={(e) =>
                  setAnswer("curriculumFeedback", e.target.value)
                }
              />
            </label>
            <label>
              Tingkat kepuasan secara keseluruhan
              <select
                value={answers.satisfaction}
                onChange={(e) => setAnswer("satisfaction", e.target.value)}
              >
                <option value="" disabled>
                  Pilih penilaian
                </option>
                <option>Sangat puas</option>
                <option>Puas</option>
                <option>Cukup puas</option>
                <option>Kurang puas</option>
              </select>
            </label>
          </div>
        )}

        <div className="form-actions">
          <button
            className="secondary-button"
            disabled={step === 1 || submitting}
            onClick={() => setStep(step - 1)}
          >
            Kembali
          </button>
          <button
            className="primary-button"
            disabled={submitting}
            onClick={handleNextOrSubmit}
          >
            {step === 3
              ? submitting
                ? "Mengirim..."
                : "Kirim jawaban"
              : "Lanjutkan"}{" "}
            <AlumniIcon name="arrow" size={17} />
          </button>
        </div>
      </div>
    </div>
  );
}
