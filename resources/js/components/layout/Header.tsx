import React, { useEffect, useRef, useState } from "react";
import { Role } from "../../types";
import { roles } from "../../data";
import { Icon } from "../common";
import { getAuthToken } from "../../utils/auth";
import { apiErrorMessage } from "../../services/api";

export interface HeaderProps {
  title: string;
  menu?: () => void;
  role?: Role;
  subtitle?: string;
  breadcrumbs?: { label: string; onClick?: () => void }[];
  actions?: React.ReactNode;
}

export function Header({
  title,
  menu,
  role,
  subtitle,
  breadcrumbs,
  actions,
}: HeaderProps) {
  const [notificationOpen, setNotificationOpen] = useState(false);
  const notificationRef = useRef<HTMLDivElement>(null);
  const [revisionRequests, setRevisionRequests] = useState<any[]>([]);
  const [revisionLoading, setRevisionLoading] = useState(false);
  const [revisionError, setRevisionError] = useState("");
  const [reviewingId, setReviewingId] = useState<number | null>(null);

  const loadRevisionRequests = async () => {
    const token = getAuthToken();
    if (!token) {
      setRevisionError("Sesi login tidak tersedia.");
      return;
    }

    setRevisionLoading(true);
    setRevisionError("");
    try {
      const response = await fetch("/api/permohonan-revisi", {
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
      });
      const json = await response.json();
      if (!response.ok) {
        throw new Error(apiErrorMessage(response.status, json.message, "Gagal memuat notifikasi."));
      }

      setRevisionRequests(
        Array.isArray(json.data)
          ? json.data.filter((item: any) => item.status_permohonan === "Menunggu Tinjauan")
          : [],
      );
    } catch (error) {
      setRevisionError(error instanceof Error ? error.message : "Gagal memuat notifikasi.");
    } finally {
      setRevisionLoading(false);
    }
  };

  useEffect(() => {
    void loadRevisionRequests();
    const intervalId = window.setInterval(() => {
      void loadRevisionRequests();
    }, 30000);
    return () => window.clearInterval(intervalId);
  }, []);

  const reviewRevision = async (id: number, status: "Disetujui" | "Ditolak") => {
    const token = getAuthToken();
    if (!token) {
      setRevisionError("Sesi login tidak tersedia.");
      return;
    }

    setReviewingId(id);
    setRevisionError("");
    try {
      const response = await fetch(`/api/permohonan-revisi/${id}/tinjau`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status_permohonan: status }),
      });
      const json = await response.json();
      if (!response.ok) {
        throw new Error(apiErrorMessage(response.status, json.message, "Gagal memproses permohonan."));
      }

      setRevisionRequests((items) => items.filter((item) => item.id !== id));
      await loadRevisionRequests();
    } catch (error) {
      setRevisionError(error instanceof Error ? error.message : "Gagal memproses permohonan.");
    } finally {
      setReviewingId(null);
    }
  };

  useEffect(() => {
    if (!notificationOpen) {
      return;
    }

    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!notificationRef.current?.contains(event.target as Node)) {
        setNotificationOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setNotificationOpen(false);
      }
    };

    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [notificationOpen]);

  // Jika dipanggil dari DetailView / HomeView (dengan breadcrumbs / subtitle / actions)
  if (breadcrumbs || subtitle || actions) {
    return (
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          {breadcrumbs && breadcrumbs.length > 0 && (
            <nav className="mb-1 flex items-center gap-1.5 text-xs text-gray-400">
              {breadcrumbs.map((crumb, idx) => (
                <React.Fragment key={idx}>
                  {idx > 0 && <span>/</span>}
                  {crumb.onClick ? (
                    <button
                      onClick={crumb.onClick}
                      className="hover:text-blue-600 transition-colors text-gray-500"
                    >
                      {crumb.label}
                    </button>
                  ) : (
                    <span className="text-gray-800 font-medium">
                      {crumb.label}
                    </span>
                  )}
                </React.Fragment>
              ))}
            </nav>
          )}
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-1 text-xs text-gray-500 sm:text-sm">{subtitle}</p>
          )}
        </div>
        {actions && <div className="flex items-center gap-2.5">{actions}</div>}
      </div>
    );
  }

  // Jika dipanggil sebagai Topbar layout utama (dengan role & menu)
  const currentRole = role || "super";
  const isDashboard = title === "Dashboard";

  return (
    <header className={`topbar${isDashboard ? " dashboard-topbar" : ""}`}>
      <div className="header-title">
        {menu && (
          <button className="menu-button" onClick={menu}>
            <Icon name="menu" />
          </button>
        )}
        <div>
          <p>
            {roles[currentRole].label}
            {isDashboard && <span className="dashboard-wave" aria-hidden="true"> 👋</span>}
          </p>
          <strong>{title}</strong>
        </div>
      </div>
      <div className="profile-area">
        <div className="header-notification-wrap" ref={notificationRef}>
          <button
            type="button"
            className="notification"
            aria-label="Notifikasi"
            aria-expanded={notificationOpen}
            aria-controls="header-notifications"
            onClick={() => setNotificationOpen((open) => !open)}
          >
            <Icon name="bell" />
            {revisionRequests.length > 0 && (
              <span className="notification-badge" aria-label={`${revisionRequests.length} notifikasi baru`}>
                {revisionRequests.length > 99 ? "99+" : revisionRequests.length}
              </span>
            )}
          </button>
          {notificationOpen && (
            <div className="header-notification-popover" id="header-notifications" role="dialog" aria-label="Notifikasi">
              <div className="notification-heading">
                <strong>Notifikasi</strong>
                {revisionRequests.length > 0 && (
                  <span>{revisionRequests.length} menunggu</span>
                )}
              </div>
              {revisionLoading && revisionRequests.length === 0 ? (
                <p role="status">Memuat notifikasi...</p>
              ) : revisionError ? (
                <p role="alert">{revisionError}</p>
              ) : revisionRequests.length === 0 ? (
                <p role="status">Belum ada permohonan revisi baru.</p>
              ) : (
                <div className="notification-list">
                  {revisionRequests.map((item: any) => {
                    const alumni = item.respons?.alumni;
                    const period = item.respons?.periode;
                    return (
                      <article className="notification-item" key={item.id}>
                        <div className="notification-item-title">
                          <b>{alumni?.nama_lengkap || "Alumni"}</b>
                          <span>{alumni?.nim || "-"}</span>
                        </div>
                        {period?.nama_periode && (
                          <small>{period.nama_periode}</small>
                        )}
                        <p>{item.alasan_perubahan}</p>
                        <div className="notification-actions">
                          <button
                            type="button"
                            className="notification-reject"
                            disabled={reviewingId === item.id}
                            onClick={() => void reviewRevision(item.id, "Ditolak")}
                          >
                            Tolak
                          </button>
                          <button
                            type="button"
                            className="notification-approve"
                            disabled={reviewingId === item.id}
                            onClick={() => void reviewRevision(item.id, "Disetujui")}
                          >
                            {reviewingId === item.id ? "Memproses..." : "Setujui"}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
        <div className="profile">
          <div className="avatar">{roles[currentRole].short}</div>
          <div>
            <strong>{roles[currentRole].label}</strong>
            <small>{roles[currentRole].scope}</small>
          </div>
          <Icon name="chevron" size={15} />
        </div>
      </div>
    </header>
  );
}
