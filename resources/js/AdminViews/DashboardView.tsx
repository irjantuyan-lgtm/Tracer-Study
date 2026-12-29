import { useEffect, useState } from "react";
import { Page } from "../types";
import { Icon, StatCard } from "../components/common";
import { formatDateTimeWita } from "../utils";
import { getAuthToken } from "../utils/auth";
import { apiErrorMessage } from "../services/api";

interface DashboardStats {
  periode_aktif: string;
  total_alumni: number;
  total_peserta_periode: number;
  sudah_mengisi: number;
  belum_mengisi: number;
  persentase_selesai: number;
}

interface DashboardActivity {
  id: number;
  pengguna: string;
  aksi: string;
  waktu: string;
}

export function DashboardView({
  navigate,
}: {
  navigate: (page: Page) => void;
}) {
  const [stats, setStats] = useState<DashboardStats>({
    periode_aktif: "-",
    total_alumni: 0,
    total_peserta_periode: 0,
    sudah_mengisi: 0,
    belum_mengisi: 0,
    persentase_selesai: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activities, setActivities] = useState<DashboardActivity[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    const token = getAuthToken();

    fetch("/api/dashboard/statistik", {
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) {
          throw new Error(apiErrorMessage(res.status, json.message, "Gagal memuat statistik dashboard"));
        }
        return json;
      })
      .then((json) => {
        if (json.status === "success" && json.data) {
          setStats({
            periode_aktif: json.data.periode_aktif,
            ...json.data.statistik_partisipasi,
          });
          setActivities(
            Array.isArray(json.data.aktivitas_terbaru) ? json.data.aktivitas_terbaru : [],
          );
        }
      })
      .catch((err: Error) => {
        if (err.name !== "AbortError") {
          setError(err.message || "Gagal terhubung ke server");
        }
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, []);

  const belumPersen =
    stats.total_peserta_periode > 0
      ? Math.round((100 - stats.persentase_selesai) * 10) / 10
      : 0;
  return (
    <div className="dashboard-page">
      {error && <p className="dashboard-error" role="alert">{error}</p>}
      <section className="stats-grid">
        <StatCard
          icon="users"
          color="orange"
          label="Total Alumni"
          value={loading ? "..." : stats.total_alumni.toLocaleString("id-ID")}
          detail="Data alumni terdaftar"
        />
        <StatCard
          icon="clipboard"
          color="blue"
          label="Sudah Mengisi"
          value={loading ? "..." : stats.sudah_mengisi.toLocaleString("id-ID")}
          detail={`${stats.persentase_selesai}% dari ${stats.total_peserta_periode} peserta periode`}
        />
        <StatCard
          icon="check"
          color="green"
          label="Belum Mengisi"
          value={loading ? "..." : stats.belum_mengisi.toLocaleString("id-ID")}
          detail={`${belumPersen}% perlu diingatkan`}
        />
        <StatCard
          icon="graduation"
          color="purple"
          label="Periode Aktif"
          value={loading ? "..." : stats.periode_aktif}
          detail="Tracer Study berjalan"
        />
      </section>
      <section className="dashboard-grid">
        <article className="panel participation-panel">
          <div className="panel-head">
            <div className="dashboard-panel-title">
              <span className="dashboard-panel-icon orange"><Icon name="chart" size={22} /></span>
              <div>
                <h2>Tingkat Partisipasi Alumni</h2>
                <p>Ringkasan progres periode {stats.periode_aktif}</p>
              </div>
            </div>
            <button className="text-action" onClick={() => navigate("report")}>
              Lihat Laporan <Icon name="arrow" size={15} />
            </button>
          </div>
          <div className="participation-chart">
            <div className="chart-y-labels" aria-hidden="true">
              <span>100%</span>
              <span>75%</span>
              <span>50%</span>
              <span>25%</span>
              <span>0%</span>
            </div>
            <svg
              className="participation-chart-svg"
              viewBox="0 0 700 220"
              preserveAspectRatio="none"
              role="img"
              aria-label={`Partisipasi alumni ${stats.persentase_selesai}% sudah mengisi dan ${belumPersen}% belum mengisi`}
            >
              {[10, 60, 110, 160, 210].map((y) => (
                <line key={y} x1="0" y1={y} x2="700" y2={y} className="chart-grid-line" />
              ))}
              <polyline
                points={`4,${210 - (stats.persentase_selesai * 2)} 350,${210 - (stats.persentase_selesai * 2)} 696,${210 - (belumPersen * 2)}`}
                className="chart-progress-line"
              />
              <circle cx="4" cy={210 - (stats.persentase_selesai * 2)} r="4" className="chart-point" />
              <circle cx="350" cy={210 - (stats.persentase_selesai * 2)} r="4" className="chart-point" />
              <circle cx="696" cy={210 - (belumPersen * 2)} r="4" className="chart-point" />
            </svg>
            <div className="chart-x-labels" aria-hidden="true">
              <span>Sudah Mengisi</span>
              <span>Belum Mengisi</span>
            </div>
          </div>
          <div className="chart-summary">
            <span className="chart-legends">
              <span className="legend">
                <i /> Sudah mengisi
              </span>
              <span className="legend unfilled-legend">
                <i /> Belum mengisi
              </span>
            </span>
          </div>
        </article>
        <article className="panel employment-panel">
          <div className="panel-head">
            <div className="dashboard-panel-title">
              <span className="dashboard-panel-icon orange"><span className="dashboard-pie-icon" /></span>
              <div>
                <h2>Partisipasi Kuesioner</h2>
                <p>Progres periode {stats.periode_aktif}</p>
              </div>
            </div>
            <span className="dashboard-dot-pattern" aria-hidden="true" />
          </div>
          <div className="donut-wrap">
            <div
              className="donut participation-donut"
              style={{
                background: `conic-gradient(var(--brand-500) 0% ${stats.persentase_selesai}%, #e5e7eb ${stats.persentase_selesai}% 100%)`,
              }}
            >
              <div>
                <strong>{stats.persentase_selesai}%</strong>
                <small>Terisi</small>
              </div>
            </div>
            <div className="legend-list">
              <span>
                <i className="orange-dot" />
                Sudah mengisi <b>{stats.sudah_mengisi.toLocaleString("id-ID")}</b>
              </span>
              <span>
                <i className="blue-dot" />
                Belum mengisi <b>{stats.belum_mengisi.toLocaleString("id-ID")}</b>
              </span>
            </div>
          </div>
          <div className="donut-decoration" aria-hidden="true">
            <i /><i /><i /><span><Icon name="arrow" size={21} /></span>
          </div>
        </article>
      </section>
      <section className="panel activity-panel">
        <div className="panel-head">
          <div>
            <h2>Aktivitas terbaru</h2>
            <p>Aktivitas sistem dalam 24 jam terakhir</p>
          </div>
          <button type="button" className="text-action" onClick={() => navigate("logs")}>
            Lihat semua <Icon name="arrow" size={15} />
          </button>
        </div>
        <div className="activity-list">
          {activities.length === 0 ? (
            <p>Belum ada aktivitas dalam 24 jam terakhir.</p>
          ) : activities.map((activity) => (
            <div key={activity.id}>
              <span className="activity-icon blue"><Icon name="history" /></span>
              <p>
                <strong>{activity.pengguna}</strong> {activity.aksi}
                <small>{formatDateTimeWita(activity.waktu)}</small>
              </p>
              <b className="badge info">Aktivitas</b>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
