import { useEffect, useState } from "react";
import { PeriodeApiItem, ProdiApiItem, Role } from "../types";
import { PageIntro, Button, StatCard } from "../components/common";
import { formatDateTimeWita } from "../utils";
import { getAuthToken } from "../utils/auth";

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

function requestHeaders(): HeadersInit {
  const token = getAuthToken();

  return {
    Accept: "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

function reportParams(periodeId: string, prodiId: string): string {
  const params = new URLSearchParams();
  if (periodeId !== "all") params.set("periode_id", periodeId);
  if (prodiId !== "all") params.set("prodi_id", prodiId);

  return params.toString();
}

function csvCell(value: unknown): string {
  const text = String(value ?? "");
  const safeText = /^[\t\r ]*[=+\-@]/.test(text) ? `'${text}` : text;

  return `"${safeText.replace(/"/g, '""')}"`;
}

export function ReportView({ notify, role }: { notify: (s: string) => void; role: Role }) {
  const [stat, setStat] = useState<StatistikData | null>(null);
  const [prodiList, setProdiList] = useState<ProdiApiItem[]>([]);
  const [periodeList, setPeriodeList] = useState<PeriodeApiItem[]>([]);
  const [selectedPeriode, setSelectedPeriode] = useState("all");
  const [selectedProdi, setSelectedProdi] = useState("all");
  const [appliedPeriode, setAppliedPeriode] = useState("all");
  const [appliedProdi, setAppliedProdi] = useState("all");
  const [loading, setLoading] = useState(true);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string>("");

  const fetchReport = async (periodeId: string, prodiId: string): Promise<boolean> => {
    setLoading(true);
    try {
      const params = reportParams(periodeId, prodiId);
      const response = await fetch(`/api/laporan/progres${params ? `?${params}` : ""}`, {
        headers: requestHeaders(),
      });
      const json = await response.json();
      if (!response.ok || !json.data) {
        notify(json.message || "Gagal memuat data laporan.");
        return false;
      }

      setStat(json.data as StatistikData);
      setAppliedPeriode(periodeId);
      setAppliedProdi(prodiId);
      setLastUpdated(formatDateTimeWita(new Date().toISOString()));
      return true;
    } catch {
      notify("Gagal terhubung ke server saat memuat laporan.");
      return false;
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;

    const loadFilters = async () => {
      try {
        const [prodiResponse, periodeResponse] = await Promise.all([
          fetch("/api/program-studi", { headers: requestHeaders() }),
          fetch("/api/periode", { headers: requestHeaders() }),
        ]);
        const [prodiJson, periodeJson] = await Promise.all([
          prodiResponse.json(),
          periodeResponse.json(),
        ]);

        if (!prodiResponse.ok || !periodeResponse.ok) {
          throw new Error(prodiJson.message || periodeJson.message || "Gagal memuat filter laporan.");
        }

        const programs: ProdiApiItem[] = Array.isArray(prodiJson.data) ? prodiJson.data : [];
        const periods: PeriodeApiItem[] = Array.isArray(periodeJson.data) ? periodeJson.data : [];
        if (!active) return;

        setProdiList(programs);
        setPeriodeList(periods);
        const currentPeriod = periods.find((period) => period.status === "Aktif");
        const initialPeriod = currentPeriod ? String(currentPeriod.id) : "all";
        setSelectedPeriode(initialPeriod);
        await fetchReport(initialPeriod, "all");
      } catch (error) {
        if (active) {
          notify(error instanceof Error ? error.message : "Gagal memuat filter laporan.");
          setLoading(false);
        }
      }
    };

    void loadFilters();
    return () => {
      active = false;
    };
  }, []);

  const handleCetakPdf = async () => {
    setDownloadingPdf(true);
    try {
      const params = reportParams(appliedPeriode, appliedProdi);
      const response = await fetch(`/api/laporan/cetak-progres${params ? `?${params}` : ""}`, {
        headers: requestHeaders(),
      });
      if (!response.ok) {
        const json = await response.json().catch(() => ({}));
        notify(json.message || "Gagal mencetak PDF laporan progres.");
        return;
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "Laporan_Progres_Tracer_Study.pdf";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      notify("PDF progres kuesioner berhasil diunduh.");
    } catch {
      notify("Gagal terhubung ke server saat mencetak PDF.");
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleExportCsv = () => {
    if (!stat) {
      notify("Data laporan belum tersedia.");
      return;
    }

    const rows = [
      ["Periode", stat.periode_aktif],
      ["Program Studi", stat.program_studi],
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
    const csv = rows
      .map((row) => row.map(csvCell).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "Laporan_Progres_Tracer_Study.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    notify("Laporan progres berhasil diekspor ke CSV.");
  };

  const filteredStats = stat?.statistik_partisipasi ?? {
    total_alumni: 0,
    sudah_mengisi: 0,
    belum_mengisi: 0,
    persentase_selesai: 0,
  };
  const prodiBars = stat?.per_prodi ?? [];
  const pct = filteredStats.persentase_selesai;
  const belumPct = Math.max(Math.round((100 - pct) * 10) / 10, 0);

  return (
    <>
      <PageIntro
        eyebrow="ANALITIK TRACER STUDY"
        title="Laporan Progres Kuesioner"
        description="Progres alumni yang sudah dan belum mengisi untuk evaluasi dan akreditasi."
        action={
          role === "faculty" ? (
            <b className="badge info large">Mode Lihat</b>
          ) : (
            <div className="action-row">
              <Button variant="secondary" icon="download" onClick={handleExportCsv}>
                Excel / CSV
              </Button>
              <Button icon="download" onClick={handleCetakPdf} disabled={downloadingPdf}>
                {downloadingPdf ? "Menyiapkan PDF..." : "Cetak PDF"}
              </Button>
            </div>
          )
        }
      />
      <section className="filter-strip">
        <label>
          Periode
          <select
            value={selectedPeriode}
            onChange={(event) => setSelectedPeriode(event.target.value)}
          >
            <option value="all">Semua Periode</option>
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
            value={selectedProdi}
            onChange={(event) => setSelectedProdi(event.target.value)}
          >
            <option value="all">Semua Program Studi</option>
            {prodiList.map((program) => (
              <option key={program.id} value={String(program.id)}>
                {program.nama_prodi}
              </option>
            ))}
          </select>
        </label>
        <Button
          disabled={loading}
          onClick={() => {
            void fetchReport(selectedPeriode, selectedProdi);
          }}
        >
          Terapkan Filter
        </Button>
        <span>
          {loading ? "Memuat data..." : `Terakhir diperbarui: ${lastUpdated || "-"}`}
        </span>
      </section>
      <section className="stats-grid report-stats">
        <StatCard
          icon="users"
          color="orange"
          label="Total Alumni"
          value={filteredStats.total_alumni.toLocaleString("id-ID")}
          detail={`Periode: ${stat?.periode_aktif || "-"}`}
        />
        <StatCard
          icon="check"
          color="green"
          label="Sudah Mengisi"
          value={filteredStats.sudah_mengisi.toLocaleString("id-ID")}
          detail={`Tingkat respons ${pct}%`}
        />
        <StatCard
          icon="clipboard"
          color="blue"
          label="Belum Mengisi"
          value={filteredStats.belum_mengisi.toLocaleString("id-ID")}
          detail={`${belumPct}% perlu ditindaklanjuti`}
        />
        <StatCard
          icon="graduation"
          color="purple"
          label="Tingkat Partisipasi"
          value={`${pct}%`}
          detail={stat?.program_studi || "Semua Program Studi"}
        />
      </section>
      <section className="report-grid">
        <article className="panel report-chart">
          <div className="panel-head">
            <div>
              <h2>Progres per Program Studi</h2>
              <p>Persentase alumni yang sudah mengisi kuesioner</p>
            </div>
            <b className="badge info">
              {filteredStats.sudah_mengisi.toLocaleString("id-ID")} respons
            </b>
          </div>
          <div className="big-bars">
            {prodiBars.length === 0 ? (
              <p style={{ color: "var(--ink-500)", padding: "16px 0" }}>
                Belum ada data program studi.
              </p>
            ) : (
              prodiBars.map((bar) => (
                <div key={bar.prodi_id}>
                  <span>{bar.persentase_selesai}%</span>
                  <div>
                    <i style={{ height: `${Math.max(bar.persentase_selesai * 2.8, 6)}px` }} />
                  </div>
                  <small>{bar.nama_prodi}</small>
                </div>
              ))
            )}
          </div>
        </article>
        <article className="panel donut-report">
          <div className="panel-head">
            <div>
              <h2>Tingkat Partisipasi</h2>
              <p>Sudah dan belum mengisi</p>
            </div>
          </div>
          <div className="donut-wrap">
            <div
              className="donut participation-donut"
              style={{
                background: `conic-gradient(#16a34a 0% ${pct}%, #ea580c ${pct}% 100%)`,
              }}
            >
              <div>
                <strong>{pct}%</strong>
                <small>Terisi</small>
              </div>
            </div>
            <div className="legend-list">
              <span>
                <i className="green-dot" />
                Sudah mengisi <b>{filteredStats.sudah_mengisi.toLocaleString("id-ID")}</b>
              </span>
              <span>
                <i className="orange-dot" />
                Belum mengisi <b>{filteredStats.belum_mengisi.toLocaleString("id-ID")}</b>
              </span>
            </div>
          </div>
        </article>
        <article className="panel education-panel">
          <div className="panel-head">
            <div>
              <h2>Status Pengisian</h2>
              <p>Distribusi progres kuesioner</p>
            </div>
          </div>
          <div className="education-visual">
            <div
              className="pie progress-pie"
              style={{
                background: `conic-gradient(#ea580c 0% ${pct}%, #e5e7eb ${pct}% 100%)`,
              }}
            />
            <div className="legend-list">
              <span>
                <i className="orange-dot" />
                Terkirim <b>{pct}%</b>
              </span>
              <span>
                <i className="gray-dot" />
                Belum selesai <b>{belumPct}%</b>
              </span>
            </div>
          </div>
        </article>
      </section>
    </>
  );
}
