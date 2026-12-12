import { useEffect, useState } from "react";
import { AlumniIcon } from "../components/AlumniIcon";
import { AlumniData } from "../types";
import { getAuthToken } from "../../utils/auth";
import { apiErrorMessage } from "../../services/api";

interface QuestionnaireQuestion {
  id: number;
  teks_pertanyaan: string;
  tipe_jawaban: string;
  pilihan_jawaban: string[] | null;
  is_wajib: boolean;
  urutan: number;
}

interface QuestionnaireAnswer {
  pertanyaan_id: number;
  teks_jawaban: string | string[];
}

type AnswerValue = string | string[];

export function AlumniQuestionnaireForm({ alumni }: { alumni?: AlumniData | null }) {
  const [questions, setQuestions] = useState<QuestionnaireQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<number, AnswerValue>>({});
  const [periodName, setPeriodName] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [requestingRevision, setRequestingRevision] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [revisionPending, setRevisionPending] = useState(false);
  const [revisionReason, setRevisionReason] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const token = getAuthToken();

    if (!token) {
      setErrorMessage("Sesi login berakhir. Silakan login kembali.");
      setLoading(false);
      return () => controller.abort();
    }

    const headers = {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    };

    Promise.all([
      fetch("/api/alumni/kuesioner/status", { headers, signal: controller.signal }),
      fetch("/api/alumni/kuesioner/soal", { headers, signal: controller.signal }),
    ])
      .then(async ([statusResponse, questionsResponse]) => {
        const statusJson = await statusResponse.json();
        const questionsJson = await questionsResponse.json();

        if (!statusResponse.ok) {
          throw new Error(apiErrorMessage(statusResponse.status, statusJson.message, "Gagal memuat status kuesioner."));
        }
        if (!questionsResponse.ok) {
          throw new Error(apiErrorMessage(questionsResponse.status, questionsJson.message, "Belum ada kuesioner aktif untuk program studi Anda."));
        }

        const loadedQuestions = Array.isArray(questionsJson.data)
          ? questionsJson.data as QuestionnaireQuestion[]
          : [];

        setQuestions(loadedQuestions);
        setPeriodName(statusJson.periode?.nama_periode || questionsJson.periode?.nama_periode || "Kuesioner aktif");
        setSubmitted(Boolean(statusJson.sudah_mengisi));

        const answersFromServer = statusJson.respons?.jawaban_details;
        if (Array.isArray(answersFromServer)) {
          const answerMap: Record<number, AnswerValue> = {};
          for (const answer of answersFromServer) {
            if (answer.pertanyaan_id) {
              const storedAnswer = answer.teks_jawaban ?? "";
              if (typeof storedAnswer === "string" && storedAnswer.startsWith("[")) {
                try {
                  const decodedAnswer: unknown = JSON.parse(storedAnswer);
                  answerMap[answer.pertanyaan_id] = Array.isArray(decodedAnswer)
                    ? decodedAnswer.filter((value): value is string => typeof value === "string")
                    : storedAnswer;
                } catch {
                  answerMap[answer.pertanyaan_id] = storedAnswer;
                }
              } else {
                answerMap[answer.pertanyaan_id] = storedAnswer;
              }
            }
          }
          setAnswers(answerMap);
        }

        const revisions = statusJson.respons?.permohonan_revisi;
        setRevisionPending(Array.isArray(revisions) && revisions.some(
          (revision: { status_permohonan?: string }) => revision.status_permohonan === "Menunggu Tinjauan",
        ));
      })
      .catch((error: Error) => {
        if (error.name !== "AbortError") {
          setErrorMessage(error.message || "Gagal memuat kuesioner.");
        }
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, []);

  const setAnswer = (questionId: number, value: AnswerValue) => {
    setAnswers((current) => ({ ...current, [questionId]: value }));
  };

  const submitAnswers = async () => {
    setErrorMessage("");
    setNotice("");

    const unanswered = questions.find((question) => {
      const answer = answers[question.id];
      return question.is_wajib && (
        answer === undefined
        || answer === ""
        || (Array.isArray(answer) && answer.length === 0)
      );
    });

    if (unanswered) {
      setErrorMessage(`Pertanyaan wajib belum dijawab: ${unanswered.teks_pertanyaan}`);
      return;
    }

    const token = getAuthToken();
    if (!token) {
      setErrorMessage("Sesi login berakhir. Silakan login kembali.");
      return;
    }

    const jawaban: QuestionnaireAnswer[] = questions
      .filter((question) => answers[question.id] !== undefined && answers[question.id] !== "")
      .map((question) => ({
        pertanyaan_id: question.id,
        teks_jawaban: answers[question.id],
      }));

    setSubmitting(true);
    try {
      const response = await fetch("/api/alumni/kuesioner/submit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ jawaban }),
      });
      const json = await response.json();

      if (!response.ok) {
        setErrorMessage(apiErrorMessage(response.status, json.message, "Gagal mengirim kuesioner."));
        return;
      }

      setSubmitted(true);
      setNotice(json.message || "Jawaban berhasil dikirim.");
    } catch {
      setErrorMessage("Gagal terhubung ke server backend.");
    } finally {
      setSubmitting(false);
    }
  };

  const requestRevision = async () => {
    setErrorMessage("");
    if (revisionReason.trim().length < 10) {
      setErrorMessage("Jelaskan alasan revisi minimal 10 karakter.");
      return;
    }

    const token = getAuthToken();
    if (!token) {
      setErrorMessage("Sesi login berakhir. Silakan login kembali.");
      return;
    }

    setRequestingRevision(true);
    try {
      const response = await fetch("/api/alumni/kuesioner/ajukan-revisi", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ alasan_perubahan: revisionReason.trim() }),
      });
      const json = await response.json();

      if (!response.ok) {
        setErrorMessage(apiErrorMessage(response.status, json.message, "Gagal mengajukan revisi."));
        return;
      }

      setRevisionPending(true);
      setRevisionReason("");
      setNotice(json.message || "Permohonan revisi berhasil dikirim.");
    } catch {
      setErrorMessage("Gagal terhubung ke server backend.");
    } finally {
      setRequestingRevision(false);
    }
  };

  if (loading) {
    return <div className="page-content"><p>Memuat kuesioner...</p></div>;
  }

  if (errorMessage && questions.length === 0) {
    return <div className="page-content"><div className="error-state">{errorMessage}</div></div>;
  }

  if (submitted) {
    return (
      <div className="page-content">
        <section className="success-state card">
          <div className="success-mark"><AlumniIcon name="check" size={42} /></div>
          <span className="eyebrow">KUESIONER TERKIRIM</span>
          <h1>{periodName}</h1>
          <p>Jawaban Anda sudah tersimpan. Perubahan hanya dapat dilakukan setelah permohonan revisi disetujui admin.</p>
          {notice && <p role="status">{notice}</p>}
          {revisionPending ? (
            <p role="status">Permohonan revisi sedang menunggu tinjauan admin.</p>
          ) : (
            <div className="revision-request">
              <label>
                Alasan mengajukan revisi
                <textarea
                  minLength={10}
                  value={revisionReason}
                  onChange={(event) => setRevisionReason(event.target.value)}
                  placeholder="Jelaskan alasan perubahan jawaban..."
                />
              </label>
              <button className="secondary-button" disabled={requestingRevision} onClick={requestRevision}>
                {requestingRevision ? "Mengirim..." : "Ajukan revisi"}
              </button>
            </div>
          )}
          {errorMessage && <p role="alert">{errorMessage}</p>}
        </section>
      </div>
    );
  }

  return (
    <div className="page-content">
      <div className="questionnaire-head">
        <div>
          <span className="eyebrow">TRACER STUDY</span>
          <h1>{periodName}</h1>
          <p>Jawaban wajib harus dilengkapi sebelum dikirim.</p>
        </div>
        <div className="save-badge"><AlumniIcon name="check" size={16} /> Data tersimpan ke database</div>
      </div>

      <section className="question-card card">
        {errorMessage && <p role="alert" className="form-error">{errorMessage}</p>}
        {questions.map((question) => {
          const options = Array.isArray(question.pilihan_jawaban) ? question.pilihan_jawaban : [];
          const answer = answers[question.id] ?? (question.tipe_jawaban.toLowerCase().includes("multi") ? [] : "");
          const isMulti = question.tipe_jawaban.toLowerCase().includes("multi");
          const isText = options.length === 0;

          return (
            <fieldset className="question-fieldset" key={question.id}>
              <legend>{question.urutan}. {question.teks_pertanyaan}{question.is_wajib ? " *" : ""}</legend>
              {options.length > 0 ? (
                <div className="option-grid">
                  {options.map((option) => {
                    const selected = Array.isArray(answer) ? answer.includes(option) : answer === option;
                    return (
                      <label key={option} className={`option-card ${selected ? "selected" : ""}`}>
                        <input
                          type={isMulti ? "checkbox" : "radio"}
                          name={`question-${question.id}`}
                          checked={selected}
                          onChange={(event) => {
                            if (isMulti) {
                              const current = Array.isArray(answer) ? answer : [];
                              setAnswer(question.id, event.target.checked
                                ? [...current, option]
                                : current.filter((value) => value !== option));
                            } else {
                              setAnswer(question.id, option);
                            }
                          }}
                        />
                        {option}
                        <i><AlumniIcon name="check" size={13} /></i>
                      </label>
                    );
                  })}
                </div>
              ) : isText ? (
                question.tipe_jawaban.toLowerCase().includes("panjang") || question.tipe_jawaban.toLowerCase().includes("textarea") ? (
                  <textarea
                    value={typeof answer === "string" ? answer : answer.join(", ")}
                    onChange={(event) => setAnswer(question.id, event.target.value)}
                    required={question.is_wajib}
                  />
                ) : (
                  <input
                    type={question.tipe_jawaban.toLowerCase().includes("angka") ? "number" : "text"}
                    value={typeof answer === "string" ? answer : answer.join(", ")}
                    onChange={(event) => setAnswer(question.id, event.target.value)}
                    required={question.is_wajib}
                  />
                )
              ) : null}
            </fieldset>
          );
        })}
        <div className="form-actions">
          <button className="primary-button" onClick={submitAnswers} disabled={submitting || questions.length === 0}>
            {submitting ? "Mengirim..." : "Kirim jawaban"}
            <AlumniIcon name="arrow" size={17} />
          </button>
        </div>
      </section>
    </div>
  );
}
