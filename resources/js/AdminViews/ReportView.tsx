import { useEffect, useState } from "react";
import { AlumniApiItem, PeriodeApiItem, ProdiApiItem, Role } from "../types";
import { PageIntro, Button, StatCard } from "../components/common";
import { formatDateTimeWita } from "../utils";
import { apiBlob, apiRequest, apiRequestRaw, selectedQuery } from "../services/api";
import { can } from "../utils/permissions";

interface StatistikData {
  periode_id: number | null;
  periode_aktif: string;
  program_studi: string;
  statistik_partisipasi: {
    total_alumni: number;
    sudah_mengisi: number;
    belum_mengisi: number;
    persentase_selesai: number;
  };
  per_prodi: Array<{
    prodi_id: number;
    nama_prodi: string;
    total_alumni: number;
    sudah_mengisi: number;
    persentase_selesai: number;
  }>;
}

interface ReportFilters {
  periode_id: string;
  prodi_id: string;
  tahun_lulus: string;
  status: string;
}

interface UserProfile {
  prodi_id?: number | null;
}

const emptyStats: StatistikData["statistik_partisipasi"] = {
  total_alumni: 0,
  sudah_mengisi: 0,
  belum_mengisi: 0,
  persentase_selesai: 0,
};

function reportParams(filters: ReportFilters): string {
  return selectedQuery(filters);
}

function csvCell(value: unknown): string {
  const text = String(value ?? "");
  const safeText = /^[\t\r ]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safeText.replace(/"/g, '""')}"`;
}

export function ReportView({ notify, role }: { notify: (s: string) => void; role: Role }) {
  const [lockedProdiId, setLockedProdiId] = useState(
    role === "program" ? localStorage.getItem("user_prodi_id") || "" : "",
  );
  const [stat, setStat] = useState<StatistikData | null>(null);
  const [prodiList, setProdiList] = useState<ProdiApiItem[]>([]);
  const [periodeList, setPeriodeList] = useState<PeriodeApiItem[]>([]);
  const [yearOptions, setYearOptions] = useState<string[]>([]);
  const [selected, setSelected] = useState<ReportFilters>({
    periode_id: "",
    prodi_id: lockedProdiId,
    tahun_lulus: "",
    status: "",
  });
  const [applied, setApplied] = useState<ReportFilters>({
    periode_id: "",
    prodi_id: lockedProdiId,
    tahun_lulus: "",
    status: "",
  });
  const [loadingFilters, setLoadingFilters] = useState(true);
  const [loading, setLoading] = useState(true);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState("");

  const loadReport = async (filters: ReportFilters) => {
    setLoading(true);
    setError("");
    try {
      const query = reportParams(filters);
      const { data } = await apiRequest<StatistikData | null>(
        `/api/laporan/progres${query ? `?${query}` : ""}`,
      );
      setStat(data);
      setApplied(filters);
      setLastUpdated(formatDateTimeWita(new Date().toISOString()));
    } catch (loadError: unknown) {
      const message = loadError instanceof Error
        ? loadError.message
        : "Gagal memuat data laporan.";
      setError(message);
      notify(message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    const loadFilters = async () => {
      setLoadingFilters(true);
      try {
        const [programResponse, periodResponse, alumniResponse] = await Promise.all([
          apiRequest<ProdiApiItem[]>("/api/program-studi"),
          apiRequest<PeriodeApiItem[]>("/api/periode"),
          apiRequest<AlumniApiItem[]>("/api/alumni"),
        ]);
        if (!active) return;

        const programs = Array.isArray(programResponse.data) ? programResponse.data : [];
        const periods = Array.isArray(periodResponse.data) ? periodResponse.data : [];
        const alumni = Array.isArray(alumniResponse.data) ? alumniResponse.data : [];
        setProdiList(programs);
        setPeriodeList(periods);
        setYearOptions(
          Array.from(new Set(alumni.map((item) => String(item.tahun_lulus)).filter(Boolean)))
            .sort((first, second) => Number(second) - Number(first)),
        );

        let prodiId = role === "program" ? localStorage.getItem("user_prodi_id") || "" : "";
        if (role === "program" && !prodiId) {
          const profile = await apiRequestRaw<UserProfile>("/api/user");
          prodiId = profile.prodi_id ? String(profile.prodi_id) : "";
          if (prodiId) {
            localStorage.setItem("user_prodi_id", prodiId);
            setLockedProdiId(prodiId);
          }
        }
        const initialFilters = { periode_id: "", prodi_id: prodiId, tahun_lulus: "", status: "" };
        setSelected(initialFilters);
        await loadReport(initialFilters);
      } catch (loadError: unknown) {
        if (active) {
          const message = loadError instanceof Error
            ? loadError.message
            : "Gagal memuat opsi filter laporan.";
          setError(message);
          notify(message);
          setLoading(false);
        }
      } finally {
        if (active) setLoadingFilters(false);
      }
    };

    void loadFilters();
    return () => {
      active = false;
    };
  }, []);

  const handleApply = () => {
    const filters = {
      ...selected,
      prodi_id: role === "program" ? lockedProdiId || selected.prodi_id : selected.prodi_id,
    };
    setSelected(filters);
    void loadReport(filters);
  };

  const handleReset = () => {
    const filters = { periode_id: "", prodi_id: lockedProdiId, tahun_lulus: "", status: "" };
    setSelected(filters);
    void loadReport(filters);
  };

  const downloadPdf = async () => {
    setDownloadingPdf(true);
    try {
      const query = reportParams(applied);
      const blob = await apiBlob(`/api/laporan/cetak-progres${query ? `?${query}` : ""}`);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "Laporan_Progres_Tracer_Study.pdf";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      notify("PDF progres berhasil diunduh.");
    } catch (downloadError: unknown) {
      notify(downloadError instanceof Error ? downloadError.message : "Gagal mengunduh PDF.");
    } finally {
      setDownloadingPdf(false);
    }
  };

  const exportCsv = () => {
    if (!stat) {
      notify("Data laporan belum tersedia.");
      return;
    }
    const rows = [
      ["Periode", stat.periode_aktif],
      ["Program Studi", stat.program_studi],
      ["Tahun Lulus", applied.tahun_lulus || "-"],
      ["Status Pengisian", applied.status || "-"],
      ["Total Alumni", String(stat.statistik_partisipasi.total_alumni)],
      ["Sudah Mengisi", String(stat.statistik_partisipasi.sudah_mengisi)],
      ["Belum Mengisi", String(stat.statistik_partisipasi.belum_mengisi)],
      ["Tingkat Partisipasi (%)", `${stat.statistik_partisipasi.persentase_selesai}%`],
      [],
      ["Program Studi", "Total Alumni", "Sudah Mengisi", "Persentase (%)"],
      ...stat.per_prodi.map((program) => [
        program.nama_prodi,
        String(program.total_alumni),
        String(program.sudah_mengisi),
        `${program.persentase_selesai}%`,
      ]),
    ];
    const csv = rows.map((row) => row.map(csvCell).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "Laporan_Progres_Tracer_Study.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    notify("Laporan progres berhasil diekspor ke CSV.");
  };

  const stats = stat?.statistik_partisipasi ?? emptyStats;
  const prodiBars = stat?.per_prodi ?? [];
  const pct = stats.persentase_selesai;
  const belumPct = Math.max(Math.round((100 - pct) * 10) / 10, 0);
  const noResults = Boolean(stat) && stats.total_alumni === 0 && prodiBars.length === 0;
  const canExport = can("laporan.export", role);
  const programLocked = role === "program";

  const updateFilter = (field: keyof ReportFilters, value: string) => {
    setSelected((current) => ({ ...current, [field]: value }));
  };

  return (
    <>
      <PageIntro
        eyebrow="ANALITIK TRACER STUDY"
        title="Laporan Progres Kuesioner"
        description="Progres alumni yang sudah dan belum mengisi untuk evaluasi dan akreditasi."
        action={canExport ? (
          <div className="action-row">
            <Button variant="secondary" icon="download" onClick={exportCsv} disabled={loading || !stat}>
              Ekspor CSV
            </Button>
            <Button icon="download" onClick={() => void downloadPdf()} disabled={loading || downloadingPdf || !stat}>
              {downloadingPdf ? "Menyiapkan PDF..." : "Cetak PDF"}
            </Button>
          </div>
        ) : undefined}
      />
      <section className="filter-strip">
        <label>
          Periode
          <select
            value={selected.periode_id}
            disabled={loadingFilters || loading}
            onChange={(event) => updateFilter("periode_id", event.target.value)}
          >
            <option value="">Semua Periode</option>
            {periodeList.map((period) => (
              <option key={period.id} value={String(period.id)}>
                {period.nama_periode} ({period.status})
              </option>
            ))}
          </select>
        </label>
        <label>
          Program Studi
          <select
            value={selected.prodi_id}
            disabled={programLocked || loadingFilters || loading}
            onChange={(event) => updateFilter("prodi_id", event.target.value)}
          >
            {programLocked ? null : <option value="">Semua Program Studi</option>}
            {programLocked &&
              lockedProdiId &&
              !prodiList.some((program) => String(program.id) === lockedProdiId) && (
                <option value={lockedProdiId}>Prodi Anda</option>
              )}
            {prodiList.map((program) => (
              <option key={program.id} value={String(program.id)}>
                {program.nama_prodi}
              </option>
            ))}
          </select>
        </label>
        <label>
          Tahun Lulus
          <select
            value={selected.tahun_lulus}
            disabled={loadingFilters || loading}
            onChange={(event) => updateFilter("tahun_lulus", event.target.value)}
          >
            <option value="">Semua Tahun</option>
            {yearOptions.map((year) => <option key={year} value={year}>{year}</option>)}
          </select>
        </label>
        <label>
          Status Pengisian
          <select
            value={selected.status}
            disabled={loadingFilters || loading}
            onChange={(event) => updateFilter("status", event.target.value)}
          >
            <option value="">Semua Status</option>
            <option value="sudah">Sudah mengisi</option>
            <option value="belum">Belum mengisi</option>
          </select>
        </label>
        <Button disabled={loading || loadingFilters} onClick={handleApply}>Terapkan</Button>
        <Button variant="secondary" disabled={loading || loadingFilters} onClick={handleReset}>Reset</Button>
        <span>
          {loading || loadingFilters ? "Memuat data..." : `Terakhir diperbarui: ${lastUpdated || "-"}`}
        </span>
      </section>

      {error ? (
        <section className="panel" role="alert" style={{ padding: "24px", color: "#dc2626" }}>{error}</section>
      ) : loading ? (
        <section className="panel" role="status" style={{ padding: "24px", textAlign: "center" }}>Memuat laporan...</section>
      ) : noResults ? (
        <section className="panel" role="status" style={{ padding: "24px", textAlign: "center" }}>Data tidak ditemukan</section>
      ) : stat ? (
        <>
          <section className="stats-grid report-stats">
            <StatCard icon="users" color="orange" label="Total Alumni" value={stats.total_alumni.toLocaleString("id-ID")} detail={`Periode: ${stat.periode_aktif || "-"}`} />
            <StatCard icon="check" color="green" label="Sudah Mengisi" value={stats.sudah_mengisi.toLocaleString("id-ID")} detail={`Tingkat respons ${pct}%`} />
            <StatCard icon="clipboard" color="blue" label="Belum Mengisi" value={stats.belum_mengisi.toLocaleString("id-ID")} detail={`${belumPct}% perlu ditindaklanjuti`} />
            <StatCard icon="graduation" color="purple" label="Tingkat Partisipasi" value={`${pct}%`} detail={stat.program_studi || "Semua Program Studi"} />
          </section>
          <section className="report-grid">
            <article className="panel report-chart">
              <div className="panel-head">
                <div><h2>Progres per Program Studi</h2><p>Persentase alumni yang sudah mengisi kuesioner</p></div>
                <b className="badge info">{stats.sudah_mengisi.toLocaleString("id-ID")} respons</b>
              </div>
              <div className="big-bars">
                {prodiBars.length === 0 ? <p className="muted">Data tidak ditemukan</p> : prodiBars.map((bar) => (
                  <div key={bar.prodi_id}>
                    <span>{bar.persentase_selesai}%</span>
                    <div><i style={{ height: `${Math.max(bar.persentase_selesai * 2.8, 6)}px` }} /></div>
                    <small>{bar.nama_prodi}</small>
                  </div>
                ))}
              </div>
            </article>
            <article className="panel donut-report">
              <div className="panel-head"><div><h2>Tingkat Partisipasi</h2><p>Sudah dan belum mengisi</p></div></div>
              <div className="donut-wrap">
                <div className="donut participation-donut" style={{ background: `conic-gradient(#16a34a 0% ${pct}%, #ea580c ${pct}% 100%)` }}>
                  <div><strong>{pct}%</strong><small>Terisi</small></div>
                </div>
                <div className="legend-list">
                  <span><i className="green-dot" />Sudah mengisi <b>{stats.sudah_mengisi.toLocaleString("id-ID")}</b></span>
                  <span><i className="orange-dot" />Belum mengisi <b>{stats.belum_mengisi.toLocaleString("id-ID")}</b></span>
                </div>
              </div>
            </article>
            <article className="panel education-panel">
              <div className="panel-head"><div><h2>Status Pengisian</h2><p>Distribusi progres kuesioner</p></div></div>
              <div className="education-visual">
                <div className="pie progress-pie" style={{ background: `conic-gradient(#ea580c 0% ${pct}%, #e5e7eb ${pct}% 100%)` }} />
                <div className="legend-list">
                  <span><i className="orange-dot" />Terkirim <b>{pct}%</b></span>
                  <span><i className="gray-dot" />Belum selesai <b>{belumPct}%</b></span>
                </div>
              </div>
            </article>
          </section>
          <section className="panel table-panel">
            <div className="panel-head"><div><h2>Rincian per Program Studi</h2></div></div>
            <div className="table-scroll">
              <table>
                <thead><tr><th>Program Studi</th><th>Total Alumni</th><th>Sudah Mengisi</th><th>Persentase</th></tr></thead>
                <tbody>
                  {prodiBars.length === 0 ? (
                    <tr><td colSpan={4} style={{ textAlign: "center", padding: "24px" }}>Data tidak ditemukan</td></tr>
                  ) : prodiBars.map((program) => (
                    <tr key={program.prodi_id}>
                      <td><strong>{program.nama_prodi}</strong></td>
                      <td>{program.total_alumni}</td>
                      <td>{program.sudah_mengisi}</td>
                      <td>{program.persentase_selesai}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : (
        <section className="panel" role="status" style={{ padding: "24px", textAlign: "center" }}>Data tidak ditemukan</section>
      )}
    </>
  );
}
