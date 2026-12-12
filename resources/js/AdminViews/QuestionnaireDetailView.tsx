import { Fragment, useEffect, useState } from "react";
import { PeriodeApiItem, PertanyaanApiItem, Role } from "../types";
import { PageIntro, Button, TableActions, Icon } from "../components/common";
import { formatDateTimeWita, formatDateWita } from "../utils";
import { getAuthToken } from "../utils/auth";
import { can } from "../utils/permissions";
import { apiErrorMessage } from "../services/api";

interface SubmittedResponse {
  id: number;
  waktu_kirim: string | null;
  alumni: {
    id: number;
    nim: string;
    nama_lengkap: string;
    tahun_lulus: number;
    program_studi?: {
      id: number;
      nama_prodi: string;
    } | null;
  };
  jawaban_details: Array<{
    id: number;
    teks_jawaban: string | null;
    pertanyaan?: {
      id: number;
      teks_pertanyaan: string;
      urutan: number;
      tipe_jawaban: string;
    } | null;
  }>;
}

interface ResponseMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

function formatAnswer(answer: string | null): string {
  if (!answer) return "-";

  try {
    const parsed: unknown = JSON.parse(answer);
    if (Array.isArray(parsed)) return parsed.join(", ");
    return String(parsed);
  } catch {
    return answer;
  }
}

export function QuestionnaireDetailView({
  back,
  openModal,
  notify,
  openImport,
  openEdit,
  role,
  periode,
  refreshKey = 0,
}: {
  back: () => void;
  openModal: () => void;
  notify: (s: string) => void;
  openImport: (instrumenId: number) => void;
  openEdit: (question: PertanyaanApiItem) => void;
  role: Role;
  periode: PeriodeApiItem;
  refreshKey?: number;
}) {
  const canCreateQuestions = can("kuesioner.tambah", role);
  const canImportQuestions = can("kuesioner.import", role);
  const canUpdateQuestions = can("kuesioner.ubah", role);
  const canDeleteQuestions = can("kuesioner.hapus", role);
  const hasQuestionActions = canUpdateQuestions || canDeleteQuestions;
  const [tab, setTab] = useState("questions");
  const [questions, setQuestions] = useState<PertanyaanApiItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [responses, setResponses] = useState<SubmittedResponse[]>([]);
  const [responseMeta, setResponseMeta] = useState<ResponseMeta>({
    current_page: 1,
    last_page: 1,
    per_page: 20,
    total: 0,
  });
  const [responsePage, setResponsePage] = useState(1);
  const [responseLoading, setResponseLoading] = useState(false);
  const [responseError, setResponseError] = useState("");
  const [expandedResponseId, setExpandedResponseId] = useState<number | null>(null);

  const fetchQuestions = async () => {
    setLoading(true);
    setError("");
    try {
      const token = getAuthToken();
      const response = await fetch(`/api/kuesioner/${periode.instrumen_snapshot_id}/pertanyaan`, {
        headers: {
          Accept: "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      const json = await response.json();
      if (!response.ok) {
        setError(apiErrorMessage(response.status, json.message, "Gagal memuat pertanyaan kuesioner."));
        return;
      }
      setQuestions(Array.isArray(json.data) ? json.data : []);
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchQuestions();
  }, [periode.instrumen_snapshot_id, refreshKey]);

  useEffect(() => {
    if (tab !== "responses") return;

    let active = true;
    const loadResponses = async () => {
      setResponseLoading(true);
      setResponseError("");
      try {
        const token = getAuthToken();
        const response = await fetch(
          `/api/periode/${periode.id}/respons?page=${responsePage}`,
          {
            headers: {
              Accept: "application/json",
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
          },
        );
        const json = await response.json();
        if (!response.ok) {
          throw new Error(apiErrorMessage(response.status, json.message, "Gagal memuat jawaban alumni."));
        }

        if (active) {
          setResponses(Array.isArray(json.data) ? json.data : []);
          setResponseMeta(json.meta);
        }
      } catch (loadError) {
        if (active) {
          setResponseError(
            loadError instanceof Error
              ? loadError.message
              : "Gagal terhubung ke server.",
          );
        }
      } finally {
        if (active) setResponseLoading(false);
      }
    };

    void loadResponses();
    return () => {
      active = false;
    };
  }, [tab, periode.id, responsePage, refreshKey]);

  const deleteQuestion = async (question: PertanyaanApiItem) => {
    if (!window.confirm(`Hapus pertanyaan "${question.teks_pertanyaan}"?`)) return;

    try {
      const token = getAuthToken();
      const response = await fetch(`/api/pertanyaan/${question.id}`, {
        method: "DELETE",
        headers: {
          Accept: "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      const json = await response.json();
      if (!response.ok) {
        notify(apiErrorMessage(response.status, json.message, "Gagal menghapus pertanyaan."));
        return;
      }
      notify(json.message || "Pertanyaan berhasil dihapus.");
      fetchQuestions();
    } catch {
      notify("Gagal terhubung ke server.");
    }
  };

  return (
    <>
      <div className="detail-back">
        <button onClick={back}>← Kembali ke daftar kuesioner</button>
      </div>
      <PageIntro
        eyebrow="DETAIL KUESIONER"
        title={periode.nama_periode}
        description={`${periode.tahun_periode} · ${periode.program_studi?.nama_prodi || `Prodi #${periode.prodi_id}`}`}
        action={
          <div className="action-row page-intro-actions">
            <b className={`badge ${periode.status === "Aktif" ? "success" : "info"} large`}>{periode.status}</b>
            {tab === "questions" && (
              <>
                {canImportQuestions && (
                  <Button variant="secondary" icon="upload" onClick={() => openImport(periode.instrumen_snapshot_id)}>
                    Import Excel
                  </Button>
                )}
                {canCreateQuestions && (
                  <Button icon="plus" onClick={openModal}>Tambah Pertanyaan</Button>
                )}
              </>
            )}
          </div>
        }
      />
      <div className="tabs">
        <button
          className={tab === "info" ? "active" : ""}
          onClick={() => setTab("info")}
        >
          Informasi
        </button>
        <button
          className={tab === "questions" ? "active" : ""}
          onClick={() => setTab("questions")}
        >
          Pertanyaan <span>{questions.length}</span>
        </button>
        <button
          className={tab === "responses" ? "active" : ""}
          onClick={() => setTab("responses")}
        >
          Jawaban Alumni
        </button>
        <button
          className={tab === "settings" ? "active" : ""}
          onClick={() => setTab("settings")}
        >
          Pengaturan
        </button>
      </div>
      {tab === "info" ? (
        <section className="stats-grid">
          <article className="panel">
            <small>Program Studi</small>
            <h2>{periode.program_studi?.nama_prodi || `Prodi #${periode.prodi_id}`}</h2>
          </article>
          <article className="panel">
            <small>Tahun Periode</small>
            <h2>{periode.tahun_periode}</h2>
          </article>
          <article className="panel">
            <small>Status</small>
            <h2>{periode.status}</h2>
          </article>
          <article className="panel">
            <small>Tanggal Mulai</small>
            <h2>{formatDateWita(periode.tanggal_mulai)}</h2>
          </article>
          <article className="panel">
            <small>Tanggal Selesai</small>
            <h2>{formatDateWita(periode.tanggal_selesai)}</h2>
          </article>
          <article className="panel">
            <small>Jumlah Pertanyaan</small>
            <h2>{loading ? "Memuat..." : questions.length}</h2>
          </article>
        </section>
      ) : tab === "questions" ? (
        <section className="panel table-panel">
          <div className="panel-head detail-head">
            <div>
              <h2>Daftar Pertanyaan</h2>
              <p>Susun pertanyaan sesuai kebutuhan tracer study.</p>
            </div>
          </div>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>No</th>
                  <th>Jenis</th>
                  <th>Pertanyaan</th>
                  <th>Wajib</th>
                  {hasQuestionActions && <th>Aksi</th>}
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={hasQuestionActions ? 5 : 4}>Memuat pertanyaan...</td></tr>
                ) : error ? (
                  <tr><td colSpan={hasQuestionActions ? 5 : 4}>{error}</td></tr>
                ) : questions.length === 0 ? (
                  <tr><td colSpan={hasQuestionActions ? 5 : 4}>Belum ada pertanyaan.</td></tr>
                ) : questions.map((question) => (
                  <tr key={question.id}>
                    <td>{String(question.urutan).padStart(2, "0")}</td>
                    <td>
                      <b className="type-pill">{question.tipe_jawaban}</b>
                    </td>
                    <td className="question-cell">{question.teks_pertanyaan}</td>
                    <td>
                      <span className={question.is_wajib ? "required" : "optional"}>
                        {question.is_wajib ? "Ya" : "Tidak"}
                      </span>
                    </td>
                    {hasQuestionActions && (
                      <td>
                        <TableActions
                          onEdit={canUpdateQuestions ? () => openEdit(question) : undefined}
                          onDelete={canDeleteQuestions ? () => deleteQuestion(question) : undefined}
                        />
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : tab === "responses" ? (
        <section className="panel table-panel">
          <div className="panel-head detail-head">
            <div>
              <h2>Jawaban Alumni</h2>
              <p>Daftar respons yang sudah dikirim untuk periode ini.</p>
            </div>
            <b className="badge success large">
              {responseMeta.total.toLocaleString("id-ID")} terkirim
            </b>
          </div>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Nama Alumni</th>
                  <th>NIM</th>
                  <th>Program Studi</th>
                  <th>Waktu Kirim (WITA)</th>
                  <th>Detail</th>
                </tr>
              </thead>
              <tbody>
                {responseLoading ? (
                  <tr><td colSpan={5}>Memuat jawaban alumni...</td></tr>
                ) : responseError ? (
                  <tr><td colSpan={5}>{responseError}</td></tr>
                ) : responses.length === 0 ? (
                  <tr><td colSpan={5}>Belum ada alumni yang mengirim kuesioner ini.</td></tr>
                ) : responses.map((responseItem) => (
                  <Fragment key={responseItem.id}>
                    <tr>
                      <td>
                        <strong>{responseItem.alumni?.nama_lengkap || "Alumni"}</strong>
                        <small>Tahun lulus {responseItem.alumni?.tahun_lulus || "-"}</small>
                      </td>
                      <td>{responseItem.alumni?.nim || "-"}</td>
                      <td>{responseItem.alumni?.program_studi?.nama_prodi || "-"}</td>
                      <td>{formatDateTimeWita(responseItem.waktu_kirim)}</td>
                      <td>
                        <button
                          type="button"
                          className="questionnaire-link"
                          aria-expanded={expandedResponseId === responseItem.id}
                          onClick={() =>
                            setExpandedResponseId((current) =>
                              current === responseItem.id ? null : responseItem.id,
                            )
                          }
                        >
                          {expandedResponseId === responseItem.id
                            ? "Tutup jawaban"
                            : "Lihat jawaban"}
                        </button>
                      </td>
                    </tr>
                    {expandedResponseId === responseItem.id && (
                      <tr>
                        <td colSpan={5}>
                          <div className="table-scroll">
                            <table>
                              <thead>
                                <tr>
                                  <th>No.</th>
                                  <th>Pertanyaan</th>
                                  <th>Jawaban</th>
                                </tr>
                              </thead>
                              <tbody>
                                {responseItem.jawaban_details.map((answer) => (
                                  <tr key={answer.id}>
                                    <td>{answer.pertanyaan?.urutan ?? "-"}</td>
                                    <td>{answer.pertanyaan?.teks_pertanyaan || "Pertanyaan tidak tersedia"}</td>
                                    <td>{formatAnswer(answer.teks_jawaban)}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
          {responseMeta.last_page > 1 && (
            <div className="pagination">
              <p>
                Halaman <strong>{responseMeta.current_page}</strong> dari{" "}
                {responseMeta.last_page} ({responseMeta.total} respons)
              </p>
              <div>
                <button
                  disabled={responsePage <= 1 || responseLoading}
                  onClick={() => setResponsePage((page) => page - 1)}
                >
                  ‹
                </button>
                <button
                  disabled={responsePage >= responseMeta.last_page || responseLoading}
                  onClick={() => setResponsePage((page) => page + 1)}
                >
                  ›
                </button>
              </div>
            </div>
          )}
        </section>
      ) : (
        <section className="panel empty-state">
          <span>
            <Icon name={tab === "info" ? "clipboard" : "settings"} />
          </span>
          <h2>
            {tab === "info" ? "Informasi Kuesioner" : "Pengaturan Kuesioner"}
          </h2>
          <p>
            Konten {tab === "info" ? "informasi" : "pengaturan"} siap
            dikembangkan pada tahap berikutnya.
          </p>
          <Button variant="secondary" onClick={() => setTab("questions")}>
            Kembali ke Pertanyaan
          </Button>
        </section>
      )}
    </>
  );
}
