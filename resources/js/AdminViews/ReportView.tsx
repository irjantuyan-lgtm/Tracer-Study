import { useEffect, useMemo, useState } from "react";
import { AlumniApiItem, PeriodeApiItem, ProdiApiItem, Role } from "../types";
import { PageIntro, Button, StatCard } from "../components/common";

interface StatistikData {
  periode_aktif: string;
  statistik_partisipasi: {
    total_alumni: number;
    sudah_mengisi: number;
    belum_mengisi: number;
    persentase_selesai: number;
  };
}

export function ReportView({ notify, role }: { notify: (s: string) => void; role: Role }) {
  const [stat, setStat] = useState<StatistikData | null>(null);
  const [prodiList, setProdiList] = useState<ProdiApiItem[]>([]);
  const [periodeList, setPeriodeList] = useState<PeriodeApiItem[]>([]);
  const [alumniList, setAlumniList] = useState<AlumniApiItem[]>([]);
  const [selectedPeriode, setSelectedPeriode] = useState("all");
  const [selectedProdi, setSelectedProdi] = useState("all");
  const [appliedProdi, setAppliedProdi] = useState("all");
  const [loading, setLoading] = useState(true);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string>("");

  const fetchData = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem("token");
      const headers = {
        Accept: "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      };

      const [statRes, prodiRes, periodeRes, alumniRes] = await Promise.all([
        fetch("/api/dashboard/statistik", { headers }),
        fetch("/api/program-studi", { headers }),
        fetch("/api/periode", { headers }),
        fetch("/api/alumni", { headers }),
      ]);

      const [statJson, prodiJson, periodeJson, alumniJson] = await Promise.all([
        statRes.json().catch(() => ({})),
        prodiRes.json().catch(() => ({})),
        periodeRes.json().catch(() => ({})),
        alumniRes.json().catch(() => ({})),
      ]);

      if (statRes.ok && statJson.data) {
        setStat(statJson.data);
      }
      if (prodiRes.ok && Array.isArray(prodiJson.data)) {
        setProdiList(prodiJson.data);
      }
      if (periodeRes.ok && Array.isArray(periodeJson.data)) {
        setPeriodeList(periodeJson.data);
        const aktif = periodeJson.data.find((p: PeriodeApiItem) => p.status === "Aktif");
        if (aktif) setSelectedPeriode(String(aktif.id));
      }
      if (alumniRes.ok && Array.isArray(alumniJson.data)) {
        setAlumniList(alumniJson.data);
      }
      setLastUpdated(
        new Date().toLocaleString("id-ID", {
          day: "2-digit",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }),
      );
    } catch {
      notify("Gagal memuat data laporan dari server");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const filteredStats = useMemo(() => {
    if (appliedProdi === "all" && stat?.statistik_partisipasi) {
      return stat.statistik_partisipasi;
    }
    const prodiIdNum = Number(appliedProdi);
    const filtered =
      appliedProdi === "all"
        ? alumniList
        : alumniList.filter((a) => a.prodi_id === prodiIdNum);
    const total = filtered.length;
    const sudah = filtered.filter((a) =>
      (a.status_alumni || "").toLowerCase().includes("sudah"),
    ).length;
    const belum = Math.max(total - sudah, 0);
    const pct = total > 0 ? Math.round((sudah / total) * 1000) / 10 : 0;
    return {
      total_alumni: total,
      sudah_mengisi: sudah,
      belum_mengisi: belum,
      persentase_selesai: pct,
    };
  }, [appliedProdi, stat, alumniList]);

  const prodiBars = useMemo(() => {
    if (prodiList.length === 0) return [];
    const targetList =
      appliedProdi === "all"
        ? prodiList
        : prodiList.filter((p) => String(p.id) === appliedProdi);
    return targetList.map((p) => {
      const items = alumniList.filter((a) => a.prodi_id === p.id);
      const total = items.length;
      const sudah = items.filter((a) =>
        (a.status_alumni || "").toLowerCase().includes("sudah"),
      ).length;
      const pct = total > 0 ? Math.round((sudah / total) * 100) : 0;
      return { name: p.nama_prodi, pct, total, sudah };
    });
  }, [prodiList, alumniList, appliedProdi]);

  const handleCetakPdf = async () => {
    setDownloadingPdf(true);
    try {
      const token = localStorage.getItem("token");
      const res = await fetch("/api/laporan/cetak-progres", {
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        notify(json.message || "Gagal mencetak PDF laporan progres");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "Laporan_Progres_Tracer_Study.pdf";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      notify("PDF progres kuesioner berhasil diunduh");
    } catch {
      notify("Gagal terhubung ke server saat mencetak PDF");
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleExportCsv = () => {
    const rows = [
      ["Periode Aktif", stat?.periode_aktif || "-"],
      ["Total Alumni", String(filteredStats.total_alumni)],
      ["Sudah Mengisi", String(filteredStats.sudah_mengisi)],
      ["Belum Mengisi", String(filteredStats.belum_mengisi)],
      ["Tingkat Partisipasi (%)", `${filteredStats.persentase_selesai}%`],
      [],
      ["Program Studi", "Total Alumni", "Sudah Mengisi", "Persentase (%)"],
      ...prodiBars.map((b) => [b.name, String(b.total), String(b.sudah), `${b.pct}%`]),
    ];
    const csv = rows
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "Laporan_Progres_Tracer_Study.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    notify("Laporan progres berhasil diekspor ke CSV");
  };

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
              <Button
                variant="secondary"
                icon="download"
                onClick={handleExportCsv}
              >
                Excel / CSV
              </Button>
              <Button
                icon="download"
                onClick={handleCetakPdf}
              >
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
            onChange={(e) => setSelectedPeriode(e.target.value)}
          >
            {periodeList.length === 0 ? (
              <option value="all">
                {stat?.periode_aktif || "Semua Periode"}
              </option>
            ) : (
              periodeList.map((p) => (
                <option key={p.id} value={String(p.id)}>
                  {p.nama_periode} ({p.status})
                </option>
              ))
            )}
          </select>
        </label>
        <label>
          Program Studi
          <select
            value={selectedProdi}
            onChange={(e) => setSelectedProdi(e.target.value)}
          >
            <option value="all">Semua Program Studi</option>
            {prodiList.map((p) => (
              <option key={p.id} value={String(p.id)}>
                {p.nama_prodi}
              </option>
            ))}
          </select>
        </label>
        <Button
          onClick={() => {
            setAppliedProdi(selectedProdi);
            fetchData();
            notify("Filter laporan diterapkan");
          }}
        >
          Terapkan Filter
        </Button>
        <span>
          {loading
            ? "Memuat data..."
            : `Terakhir diperbarui: ${lastUpdated || "-"}`}
        </span>
      </section>
      <section className="stats-grid report-stats">
        <StatCard
          icon="users"
          color="orange"
          label="Total Alumni"
          value={filteredStats.total_alumni.toLocaleString("id-ID")}
          detail={stat?.periode_aktif ? `Periode: ${stat.periode_aktif}` : "Data terdata di sistem"}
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
          detail={stat?.periode_aktif || "Periode aktif"}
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
                <div key={bar.name}>
                  <span>{bar.pct}%</span>
                  <div>
                    <i style={{ height: `${Math.max(bar.pct * 2.8, 6)}px` }} />
                  </div>
                  <small>{bar.name}</small>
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
                Sudah mengisi{" "}
                <b>{filteredStats.sudah_mengisi.toLocaleString("id-ID")}</b>
              </span>
              <span>
                <i className="orange-dot" />
                Belum mengisi{" "}
                <b>{filteredStats.belum_mengisi.toLocaleString("id-ID")}</b>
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
