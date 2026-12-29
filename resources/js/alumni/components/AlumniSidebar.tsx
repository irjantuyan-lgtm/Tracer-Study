import { useState } from "react";
import { AlumniPage, AlumniNavItem } from "../types";
import { can } from "../../utils/permissions";
import { AlumniIcon } from "./AlumniIcon";
import { AlumniLogo } from "./AlumniLogo";

export const navItems: AlumniNavItem[] = [
  { id: "dashboard", label: "Dashboard", icon: "home" },
  { id: "profile", label: "Profil Saya", icon: "user" },
  { id: "questionnaire", label: "Kuesioner", icon: "clipboard" },
  { id: "history", label: "Riwayat", icon: "clock" },
  { id: "settings", label: "Pengaturan", icon: "settings" },
];

const pagePermissions: Record<AlumniPage, string> = {
  dashboard: "dashboard.lihat",
  profile: "alumni.profil.lihat",
  questionnaire: "alumni.kuesioner.lihat",
  history: "alumni.kuesioner.riwayat",
  settings: "alumni.pengaturan.lihat",
};

export function AlumniSidebar({
  page,
  setPage,
  open,
  setOpen,
  onLogout,
}: {
  page: AlumniPage;
  setPage: (page: AlumniPage) => void;
  open: boolean;
  setOpen: (value: boolean) => void;
  onLogout: () => void;
}) {
  const [helpModalOpen, setHelpModalOpen] = useState(false);
  const visibleNavItems = navItems.filter((item) => can(pagePermissions[item.id]));

  return (
    <>
      {open && (
        <div
          className="sidebar-scrim"
          onClick={() => setOpen(false)}
          aria-hidden="true"
        />
      )}
      <aside className={`sidebar ${open ? "is-open" : ""}`}>
        <div className="sidebar-top">
          <AlumniLogo />
          <button
            className="icon-button sidebar-close"
            onClick={() => setOpen(false)}
            aria-label="Tutup menu"
          >
            <AlumniIcon name="close" />
          </button>
        </div>
        <div className="nav-label">MENU UTAMA</div>
        <nav>
          {visibleNavItems.map((item) => (
            <button
              key={item.id}
              className={`nav-item ${page === item.id ? "active" : ""}`}
              onClick={() => {
                setPage(item.id);
                setOpen(false);
              }}
            >
              <AlumniIcon name={item.icon} size={19} />
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-help">
          <div className="help-icon">
            <AlumniIcon name="info" size={18} />
          </div>
          <strong>Butuh bantuan?</strong>
          <span>Tim kami siap membantu proses pengisianmu.</span>
          <button
            type="button"
            onClick={() => setHelpModalOpen(true)}
          >
            Hubungi Admin
          </button>
        </div>
        <button className="logout-button" onClick={onLogout}>
          <AlumniIcon name="logout" size={19} />
          Logout
        </button>
      </aside>

      {helpModalOpen && (
        <div
          className="help-modal-scrim"
          onClick={() => setHelpModalOpen(false)}
          aria-modal="true"
          role="dialog"
        >
          <div
            className="help-modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="help-modal-header">
              <div>
                <span className="eyebrow">LAYANAN ALUMNI & MAHASISWA</span>
                <h3>Pusat Bantuan FAST:</h3>
                <p>Hubungi admin untuk kendala akun atau pengisian tracer study.</p>
              </div>
              <button
                type="button"
                className="help-modal-close"
                onClick={() => setHelpModalOpen(false)}
                aria-label="Tutup pop up"
              >
                <AlumniIcon name="close" size={16} />
              </button>
            </div>

            <div className="help-channel-list">
              {/* Pilihan WhatsApp - Bisa diinteraksikan */}
              <a
                href="https://wa.me/6283870807947?text=Halo%20Admin%20FAST%20UHN%2C%20saya%20alumni%20ingin%20bertanya%20terkait%20Tracer%20Study."
                target="_blank"
                rel="noopener noreferrer"
                className="help-channel-card active-channel"
                title="Buka obrolan WhatsApp dengan Admin FAST"
              >
                <div className="channel-icon wa">
                  <AlumniIcon name="phone" size={20} />
                </div>
                <div className="channel-info">
                  <strong>WhatsApp Layanan FAST</strong>
                  <span>+62 838-7080-7947</span>
                </div>
                <span className="channel-badge wa-badge">
                  Chat WA <AlumniIcon name="arrow" size={12} />
                </span>
              </a>

              {/* Pilihan Email - Bisa diinteraksikan */}
              <a
                href="mailto:helpdesk@tracer.uhn.ac.id?subject=Bantuan%20Tracer%20Study%20FAST%20UHN&body=Halo%20Admin%20FAST%20UHN%2C%0A%0ASaya%20alumni%20ingin%20bertanya%20terkait%20Tracer%20Study."
                className="help-channel-card active-mail-channel"
                title="Kirim email ke Admin FAST (helpdesk@tracer.uhn.ac.id)"
              >
                <div className="channel-icon mail">
                  <AlumniIcon name="mail" size={20} />
                </div>
                <div className="channel-info">
                  <strong>Email Resmi FAST</strong>
                  <span>helpdesk@tracer.uhn.ac.id</span>
                </div>
                <span className="channel-badge mail-badge">
                  Kirim Email <AlumniIcon name="arrow" size={12} />
                </span>
              </a>
            </div>

            <div className="help-modal-footer">
              <button
                type="button"
                onClick={() => setHelpModalOpen(false)}
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
