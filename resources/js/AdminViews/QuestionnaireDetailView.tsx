import { useEffect, useState } from "react";
import { PeriodeApiItem, PertanyaanApiItem, Role } from "../types";
import { PageIntro, Button, TableActions, Icon } from "../components/common";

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
  const [tab, setTab] = useState("questions");
  const [questions, setQuestions] = useState<PertanyaanApiItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchQuestions = async () => {
    setLoading(true);
    setError("");
    try {
      const token = localStorage.getItem("token");
      const response = await fetch(`/api/kuesioner/${periode.instrumen_snapshot_id}/pertanyaan`, {
        headers: {
          Accept: "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      const json = await response.json();
      if (!response.ok) {
        setError(json.message || "Gagal memuat pertanyaan kuesioner.");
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

  const deleteQuestion = async (question: PertanyaanApiItem) => {
    if (!window.confirm(`Hapus pertanyaan "${question.teks_pertanyaan}"?`)) return;

    try {
      const token = localStorage.getItem("token");
      const response = await fetch(`/api/pertanyaan/${question.id}`, {
        method: "DELETE",
        headers: {
          Accept: "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      const json = await response.json();
      if (!response.ok) {
        notify(json.message || "Gagal menghapus pertanyaan.");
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
        eyebrow="KUESIONER AKTIF"
        title={periode.nama_periode}
        description={`${periode.tahun_periode} · ${periode.program_studi?.nama_prodi || `Prodi #${periode.prodi_id}`}`}
        action={<b className={`badge ${periode.status === "Aktif" ? "success" : "info"} large`}>{periode.status}</b>}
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
          className={tab === "settings" ? "active" : ""}
          onClick={() => setTab("settings")}
        >
          Pengaturan
        </button>
      </div>
      {tab === "questions" ? (
        <section className="panel table-panel">
          <div className="panel-head detail-head">
            <div>
              <h2>Daftar Pertanyaan</h2>
              <p>Susun pertanyaan sesuai kebutuhan tracer study.</p>
            </div>
            {role === "faculty" ? (
              <b className="badge info large">Mode Lihat</b>
            ) : (
              <div className="action-row">
                <Button variant="secondary" icon="upload" onClick={() => openImport(periode.instrumen_snapshot_id)}>
                  Import Excel
                </Button>
                <Button icon="plus" onClick={openModal}>
                  Tambah Pertanyaan
                </Button>
              </div>
            )}
          </div>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>No</th>
                  <th>Jenis</th>
                  <th>Pertanyaan</th>
                  <th>Wajib</th>
                  {role !== "faculty" && <th>Aksi</th>}
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={role === "faculty" ? 4 : 5}>Memuat pertanyaan...</td></tr>
                ) : error ? (
                  <tr><td colSpan={role === "faculty" ? 4 : 5}>{error}</td></tr>
                ) : questions.length === 0 ? (
                  <tr><td colSpan={role === "faculty" ? 4 : 5}>Belum ada pertanyaan.</td></tr>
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
                    {role !== "faculty" && (
                      <td>
                        <TableActions
                          onEdit={() => openEdit(question)}
                          onDelete={() => deleteQuestion(question)}
                        />
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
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
