import { useEffect, useMemo, useState } from "react";
import { PeriodeApiItem, Role } from "../types";
import { PageIntro, Button, Toolbar, TableActions } from "../components/common";
import { formatDateWita } from "../utils";
import { getAuthToken } from "../utils/auth";
import { can } from "../utils/permissions";
import { apiErrorMessage } from "../services/api";

export function QuestionnairesView({
  openDetail,
  openModal,
  openEdit,
  notify,
  role,
  refreshKey = 0,
}: {
  openDetail: (period: PeriodeApiItem) => void;
  openModal: () => void;
  openEdit: (item: PeriodeApiItem) => void;
  notify: (s: string) => void;
  role: Role;
  refreshKey?: number;
}) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [items, setItems] = useState<PeriodeApiItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const canCreate = can("periode.tambah", role);
  const canUpdate = can("periode.ubah", role);
  const canDelete = can("periode.hapus", role);
  const canChangeStatus = can("periode.ubah_status", role);
  const hasActions = canUpdate || canDelete || canChangeStatus;

  const fetchPeriodes = async () => {
    setLoading(true);
    setError("");
    try {
      const token = getAuthToken();
      const res = await fetch("/api/periode", {
        headers: {
          Accept: "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      const json = await res.json();
      if (!res.ok) {
        setError(apiErrorMessage(res.status, json.message, "Gagal memuat data periode kuesioner"));
        return;
      }
      if (Array.isArray(json.data)) {
        setItems(json.data);
      }
    } catch {
      setError("Gagal terhubung ke server");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPeriodes();
  }, [refreshKey]);

  const rows = useMemo(() => {
    return items.filter((q) => {
      const matchStatus = statusFilter === "all" || q.status === statusFilter;
      const haystack = `${q.nama_periode} ${q.tahun_periode} ${q.program_studi?.nama_prodi || ""}`.toLowerCase();
      return matchStatus && haystack.includes(search.toLowerCase());
    });
  }, [items, statusFilter, search]);

  const handleStatusChange = async (q: PeriodeApiItem, newStatus: string) => {
    if (q.status === "Ditutup" && newStatus !== "Ditutup") {
      notify("Periode yang sudah ditutup tidak dapat diubah statusnya lagi.");
      return;
    }

    if (newStatus === "Ditutup" && q.status !== "Ditutup") {
      const startDate = formatDateWita(q.tanggal_mulai);
      const endDate = formatDateWita(q.tanggal_selesai);
      const confirmed = window.confirm(
        `Tutup periode "${q.nama_periode}" dari ${startDate} sampai ${endDate}?\n\nPeriode yang ditutup tidak dapat diaktifkan kembali.`,
      );
      if (!confirmed) return;
    }

    try {
      const token = getAuthToken();
      const res = await fetch(`/api/periode/${q.id}/ubah-status`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ status: newStatus }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify(apiErrorMessage(res.status, json.message, "Gagal mengubah status periode"));
        return;
      }
      notify(json.message || `Status periode diubah menjadi ${newStatus}`);
      fetchPeriodes();
    } catch {
      notify("Gagal terhubung ke server");
    }
  };

  const handleDelete = async (q: PeriodeApiItem) => {
    if (!window.confirm(`Hapus periode "${q.nama_periode}" secara permanen?`)) {
      return;
    }
    try {
      const token = getAuthToken();
      const res = await fetch(`/api/periode/${q.id}`, {
        method: "DELETE",
        headers: {
          Accept: "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      const json = await res.json();
      if (!res.ok) {
        notify(apiErrorMessage(res.status, json.message, "Gagal menghapus periode"));
        return;
      }
      notify(json.message || `${q.nama_periode} berhasil dihapus`);
      fetchPeriodes();
    } catch {
      notify("Gagal terhubung ke server");
    }
  };

  return (
    <>
      <PageIntro
        eyebrow="INSTRUMEN SURVEI"
        title="Daftar Kuesioner"
        description={
          role === "faculty"
            ? "Lihat periode dan pertanyaan tracer study."
            : "Kelola periode dan pertanyaan tracer study."
        }
        action={
          canCreate ? (
            <Button icon="plus" onClick={openModal}>
              Buat Kuesioner
            </Button>
          ) : undefined
        }
      />
      <section className="panel table-panel">
        <Toolbar search={search} setSearch={setSearch}>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">Semua Status</option>
            <option value="Aktif">Aktif</option>
            <option value="Draft">Draft</option>
            <option value="Ditutup">Ditutup</option>
            <option value="Diarsipkan">Diarsipkan</option>
          </select>
        </Toolbar>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>No</th>
                <th>Tahun / Prodi</th>
                <th>Nama Kuesioner / Periode</th>
                <th>Status</th>
                <th>Rentang Waktu</th>
                {hasActions && <th>Aksi</th>}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan={hasActions ? 6 : 5}
                    style={{ textAlign: "center", padding: "24px" }}
                  >
                    Memuat data periode kuesioner...
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td
                    colSpan={hasActions ? 6 : 5}
                    style={{ textAlign: "center", padding: "24px", color: "#dc2626" }}
                  >
                    {error}
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={hasActions ? 6 : 5}
                    style={{ textAlign: "center", padding: "24px" }}
                  >
                    Belum ada periode kuesioner.
                  </td>
                </tr>
              ) : (
                rows.map((q, i) => (
                  <tr key={q.id}>
                    <td>{String(i + 1).padStart(2, "0")}</td>
                    <td>
                      <strong>{q.tahun_periode}</strong>
                      <div style={{ fontSize: "0.78rem", color: "var(--ink-500)" }}>
                        {q.program_studi?.nama_prodi || `Prodi #${q.prodi_id}`}
                      </div>
                    </td>
                    <td>
                      <button className="questionnaire-link" onClick={() => openDetail(q)}>
                        {q.nama_periode}
                        <small>
                          Instrumen #{q.instrumen_snapshot_id}
                          {q.instrumen_snapshot?.nama_instrumen
                            ? ` · ${q.instrumen_snapshot.nama_instrumen}`
                            : ""}
                        </small>
                      </button>
                    </td>
                    <td>
                      <b
                        className={`badge ${
                          q.status === "Aktif"
                            ? "success"
                            : q.status === "Draft"
                              ? "info"
                              : "danger"
                        }`}
                      >
                        {q.status}
                      </b>
                    </td>
                    <td>
                      {q.tanggal_mulai} s/d {q.tanggal_selesai}
                    </td>
                    {hasActions && (
                      <td>
                        <div className="table-actions status-actions">
                          {canChangeStatus && <select
                            aria-label={`Status ${q.nama_periode}`}
                            value={q.status}
                            disabled={q.status === "Ditutup"}
                            onChange={(event) =>
                              handleStatusChange(q, event.target.value)
                            }
                          >
                            <option value="Draft">Draft</option>
                            <option value="Aktif">Aktif</option>
                            <option value="Ditutup">Ditutup</option>
                            <option value="Diarsipkan">Diarsipkan</option>
                          </select>}
                          <TableActions
                            onEdit={canUpdate ? () => openEdit(q) : undefined}
                            onDelete={canDelete ? () => handleDelete(q) : undefined}
                          />
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="pagination">
          <p>
            Menampilkan <strong>{rows.length}</strong> dari {items.length} data
          </p>
          <div>
            <button disabled>‹</button>
            <button className="current">1</button>
            <button disabled>›</button>
          </div>
        </div>
      </section>
    </>
  );
}
