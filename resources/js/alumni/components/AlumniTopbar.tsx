import { useEffect, useState } from "react";
import { AlumniIcon } from "./AlumniIcon";
import { AlumniData } from "../types";

export function AlumniTopbar({
  title,
  onMenu,
  alumni,
}: {
  title: string;
  onMenu: () => void;
  alumni?: AlumniData | null;
}) {
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [alumni?.foto_profil]);

  const getInitials = (name?: string) => {
    if (!name) return "AL";
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  };

  const name = alumni?.nama_lengkap || "Alumni";
  const initials = getInitials(alumni?.nama_lengkap);
  const status = alumni?.status_alumni || "Aktif";
  const year = alumni?.tahun_lulus ? `Alumni ${alumni.tahun_lulus}` : "Alumni FAST";

  return (
    <header className="topbar">
      <div className="topbar-title">
        <button
          className="icon-button mobile-menu"
          onClick={onMenu}
          aria-label="Buka menu"
        >
          <AlumniIcon name="menu" />
        </button>
        <div>
          <span>Portal Alumni</span>
          <strong>{title}</strong>
        </div>
      </div>
      <div className="topbar-actions">
        <div className="notification-wrap">
          <button
            className="icon-button notification"
            onClick={() => setNotificationOpen(!notificationOpen)}
            aria-label="Notifikasi"
          >
            <AlumniIcon name="bell" />
            <i />
          </button>
          {notificationOpen && (
            <div className="notification-popover">
              <strong>Notifikasi</strong>
              <div>
                <span className="mini-icon">
                  <AlumniIcon name="clipboard" size={17} />
                </span>
                <p>
                  <b>Kuesioner tersedia</b>
                  <small>Lengkapi sebelum 31 Des 2025</small>
                </p>
              </div>
            </div>
          )}
        </div>
        <div className="profile-chip">
          {alumni?.foto_profil && !imgError ? (
            <img
              src={alumni.foto_profil}
              alt={name}
              className="avatar"
              style={{ objectFit: "cover" }}
              onError={() => setImgError(true)}
            />
          ) : (
            <div className="avatar">{initials}</div>
          )}
          <div>
            <strong>{name}</strong>
            <span>
              <i className="account-dot" /> {status} · {year}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
