import { Page, Role } from "../../types";
import { nav } from "../../data";
import { Icon } from "../common";
import { AlumniLogo } from "../../alumni/components/AlumniLogo";
import { can } from "../../utils/permissions";

const pagePermissions: Partial<Record<Page, string>> = {
  dashboard: "dashboard.lihat",
  alumni: "alumni.lihat",
  questionnaires: "kuesioner.lihat",
  report: "laporan.lihat",
  lecturers: "dosen.lihat",
  employees: "pegawai.lihat",
  programs: "prodi.lihat",
  users: "users.lihat",
  access: "hak_akses.lihat",
  logs: "log.lihat",
  settings: "pengaturan.lihat",
};

export function visibleNav(role: Role) {
  return nav.filter((item) => {
    if (item.id === "settings") return false;
    if (item.id === "access" && role !== "super") return false;
    const permission = pagePermissions[item.id];
    return !permission || can(permission, role);
  });
}

export function Sidebar({
  page,
  onChange,
  mobileOpen,
  close,
  role,
  logout,
}: {
  page: Page;
  onChange: (p: Page) => void;
  mobileOpen: boolean;
  close: () => void;
  role: Role;
  logout: () => void;
}) {
  const items = visibleNav(role);
  return (
    <>
      <div
        className={`sidebar-backdrop ${mobileOpen ? "show" : ""}`}
        onClick={close}
      />
      <aside className={`sidebar ${mobileOpen ? "open" : ""}`}>
        <div className="sidebar-top">
          <AlumniLogo />
          <button className="close-menu" onClick={close}>
            <Icon name="close" />
          </button>
        </div>
        <p className="nav-label">MENU UTAMA</p>
        <nav>
          {items
            .filter((item) => item.id !== "settings")
            .map((item) => (
              <button
                key={item.id}
                className={page === item.id ? "active" : ""}
                onClick={() => {
                  onChange(item.id);
                  close();
                }}
              >
                <Icon name={item.icon} />
                {item.label}
              </button>
            ))}
        </nav>
        <div className="sidebar-bottom">
          <p className="nav-label">LAINNYA</p>
          {can("pengaturan.lihat", role) && (
            <button
              className={page === "settings" ? "active" : ""}
              onClick={() => {
                onChange("settings");
                close();
              }}
            >
              <Icon name="settings" />
              Pengaturan
            </button>
          )}
          <button className="sidebar-logout" onClick={logout}>
            <Icon name="arrow" />
            Logout
          </button>
          <p className="version">FAST Admin v2.4.0</p>
        </div>
      </aside>
    </>
  );
}
