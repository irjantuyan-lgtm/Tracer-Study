import { useEffect, useMemo, useState } from "react";
import { AuditLogApiItem } from "../types";
import { PageIntro, Button, Toolbar } from "../components/common";
import { formatDateTimeWita } from "../utils";
import { getAuthToken } from "../utils/auth";
import { can } from "../utils/permissions";
import { apiErrorMessage } from "../services/api";

export function ActivityLogsView({ notify }: { notify: (s: string) => void }) {
  const canExport = can("log.export");
  const [search, setSearch] = useState("");
  const [moduleFilter, setModuleFilter] = useState("all");
  const [logs, setLogs] = useState<AuditLogApiItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchLogs = async () => {
      setLoading(true);
      setError("");
      try {
        const token = getAuthToken();
        const res = await fetch("/api/audit-logs", {
          headers: {
            Accept: "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        });
        const json = await res.json();
        if (!res.ok) {
          setError(apiErrorMessage(res.status, json.message, "Gagal memuat log aktivitas"));
          return;
        }
        if (Array.isArray(json.data)) {
          setLogs(json.data);
        }
      } catch {
        setError("Gagal terhubung ke server");
      } finally {
        setLoading(false);
      }
    };
    fetchLogs();
  }, []);

  const modules = useMemo(() => {
    const unique = Array.from(
      new Set(logs.map((l) => l.tabel_terkait).filter(Boolean) as string[]),
    );
    return unique.sort();
  }, [logs]);

  const rows = useMemo(() => {
    return logs.filter((log) => {
      const matchModule =
        moduleFilter === "all" || log.tabel_terkait === moduleFilter;
      const haystack = `${log.waktu || ""} ${log.user || ""} ${log.aksi || ""} ${log.tabel_terkait || ""} ${log.ip_address || ""}`.toLowerCase();
      return matchModule && haystack.includes(search.toLowerCase());
    });
  }, [logs, moduleFilter, search]);

  const exportCsv = () => {
    if (rows.length === 0) {
      notify("Tidak ada data log untuk diekspor");
      return;
    }
    const header = ["Waktu", "Pengguna", "Aktivitas", "Modul", "IP Address"];
    const csvRows = [
      header.join(","),
      ...rows.map((r) =>
        [
          formatDateTimeWita(r.waktu),
          r.user || "-",
          r.aksi || "",
          r.tabel_terkait || "-",
          r.ip_address || "-",
        ]
          .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
          .join(","),
      ),
    ];
    const blob = new Blob([csvRows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "Log_Aktivitas_Sistem.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    notify("Log aktivitas berhasil diekspor ke CSV");
  };

  return (
    <>
      <PageIntro
        eyebrow="AUDIT SISTEM"
        title="Log Aktivitas"
        description="Pantau seluruh perubahan dan aktivitas pengguna di dalam sistem."
        action={
          canExport ? (
            <Button variant="secondary" icon="download" onClick={exportCsv}>
              Ekspor Log
            </Button>
          ) : undefined
        }
      />
      <section className="panel table-panel">
        <Toolbar search={search} setSearch={setSearch}>
          <select
            value={moduleFilter}
            onChange={(e) => setModuleFilter(e.target.value)}
          >
            <option value="all">Semua Aktivitas</option>
            {modules.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </Toolbar>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Waktu</th>
                <th>Pengguna</th>
                <th>Aktivitas</th>
                <th>Modul</th>
                <th>IP Address</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: "center", padding: "24px" }}>
                    Memuat log aktivitas...
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td
                    colSpan={5}
                    style={{ textAlign: "center", padding: "24px", color: "#dc2626" }}
                  >
                    {error}
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: "center", padding: "24px" }}>
                    Belum ada riwayat aktivitas.
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id}>
                    <td>{formatDateTimeWita(row.waktu)}</td>
                    <td>
                      <strong>{row.user || "Sistem"}</strong>
                    </td>
                    <td>{row.aksi}</td>
                    <td>
                      <b className="badge info">{row.tabel_terkait || "umum"}</b>
                    </td>
                    <td>
                      <b className="badge success">{row.ip_address || "Tercatat"}</b>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
