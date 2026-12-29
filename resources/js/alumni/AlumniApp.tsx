import { useEffect, useMemo, useRef, useState } from "react";
import { AlumniPage, AlumniData } from "./types";
import { AlumniSidebar, navItems } from "./components/AlumniSidebar";
import { AlumniTopbar } from "./components/AlumniTopbar";
import { AlumniDashboardView } from "./views/AlumniDashboardView";
import { AlumniProfileView } from "./views/AlumniProfileView";
import { AlumniQuestionnaireForm } from "./views/AlumniQuestionnaireForm";
import { AlumniHistoryView } from "./views/AlumniHistoryView";
import { AlumniSettingsView } from "./views/AlumniSettingsView";
import { LogoutConfirmModal } from "../components/common";
import { clearAuthToken, getAuthToken, revokeCurrentSession } from "../utils/auth";
import { can } from "../utils/permissions";
import "./alumni.css";

export interface AlumniAppProps {
  onLogout?: (revoked: boolean) => void;
}

const validAlumniPages: AlumniPage[] = [
  "dashboard",
  "profile",
  "questionnaire",
  "history",
  "settings",
];

const profileNoticeDurationMs = 3000;
const pagePermissions: Record<AlumniPage, string> = {
  dashboard: "dashboard.lihat",
  profile: "alumni.profil.lihat",
  questionnaire: "alumni.kuesioner.lihat",
  history: "alumni.kuesioner.riwayat",
  settings: "alumni.pengaturan.lihat",
};

function getAlumniPage(): AlumniPage {
  if (typeof window === "undefined") return "dashboard";
  const hash = window.location.hash.replace(/^#\/?/, "").toLowerCase() as AlumniPage;
  if (validAlumniPages.includes(hash)) return hash;
  const saved = localStorage.getItem("alumni_active_page") as AlumniPage;
  if (validAlumniPages.includes(saved)) return saved;
  return "dashboard";
}

export function AlumniApp({ onLogout }: AlumniAppProps) {
  const [page, setPage] = useState<AlumniPage>(() => getAlumniPage());
  const [menuOpen, setMenuOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [alumni, setAlumni] = useState<AlumniData | null>(() => {
    try {
      const saved = localStorage.getItem("alumni_data");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [profileNotice, setProfileNotice] = useState<{ message: string } | null>(null);
  const profileRequestVersion = useRef(0);

  const handlePageChange = (next: AlumniPage) => {
    setPage(next);
    localStorage.setItem("alumni_active_page", next);
    if (window.location.hash !== `#/${next}`) {
      window.location.hash = `#/${next}`;
    }
  };

  useEffect(() => {
    const handleHash = () => {
      const p = getAlumniPage();
      setPage(p);
    };
    window.addEventListener("hashchange", handleHash);
    return () => window.removeEventListener("hashchange", handleHash);
  }, []);

  const fetchProfile = async () => {
    const token = getAuthToken();
    if (!token) return;
    const requestVersion = ++profileRequestVersion.current;

    try {
      const res = await fetch("/api/alumni/profil-saya", {
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
          "Cache-Control": "no-cache",
        },
        cache: "no-store",
      });
      const json = await res.json();
      if (requestVersion !== profileRequestVersion.current) return;

      if (res.ok && json.status === "success" && json.data) {
        setAlumni(json.data);
        localStorage.setItem("alumni_data", JSON.stringify(json.data));
      } else if (res.status === 404) {
        setAlumni(null);
        localStorage.removeItem("alumni_data");
      }
    } catch {
      // Jika offline atau error, tetap gunakan data cache di state
    }
  };

  const handleProfileUpdated = (updatedAlumni: AlumniData) => {
    profileRequestVersion.current++;
    setAlumni(updatedAlumni);
    localStorage.setItem("alumni_data", JSON.stringify(updatedAlumni));
  };

  const handleProfileNotice = (message: string | null) => {
    setProfileNotice(message ? { message } : null);
  };

  useEffect(() => {
    if (!profileNotice) {
      return;
    }

    const timeoutId = window.setTimeout(() => setProfileNotice(null), profileNoticeDurationMs);
    return () => window.clearTimeout(timeoutId);
  }, [profileNotice]);

  useEffect(() => {
    fetchProfile();
    const onFocus = () => fetchProfile();
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, []);

  const title = useMemo(
    () => navItems.find((item) => item.id === page)?.label ?? "Dashboard",
    [page]
  );
  const pageAccessDenied = !can(pagePermissions[page], "alumni");

  const handleLogout = async () => {
    profileRequestVersion.current++;
    handleProfileNotice(null);
    const revoked = await revokeCurrentSession();
    setAlumni(null);
    clearAuthToken();
    localStorage.removeItem("role");
    localStorage.removeItem("alumni_data");
    localStorage.removeItem("portal");
    localStorage.removeItem("alumni_active_page");
    if (window.location.hash) {
      window.location.hash = "";
    }
    onLogout?.(revoked);
  };

  const confirmLogout = () => {
    setLogoutConfirmOpen(false);
    void handleLogout();
  };

  return (
    <div className="alumni-portal">
      <div className="app-shell">
        <AlumniSidebar
          page={page}
          setPage={handlePageChange}
          open={menuOpen}
          setOpen={setMenuOpen}
          onLogout={() => setLogoutConfirmOpen(true)}
        />
        <main className="main-area">
          <AlumniTopbar
            title={title}
            onMenu={() => setMenuOpen(true)}
            alumni={alumni}
          />
          {profileNotice && (
            <div className="alumni-profile-toast" role="status">
              <span>{profileNotice.message}</span>
              <button
                type="button"
                className="alumni-profile-toast-dismiss"
                onClick={() => handleProfileNotice(null)}
                aria-label="Tutup notifikasi"
              >
                Tutup
              </button>
            </div>
          )}
          {pageAccessDenied ? (
            <section className="panel" role="alert">
              Anda tidak memiliki hak akses untuk halaman ini.
            </section>
          ) : (
            <>
              {page === "dashboard" && (
                <AlumniDashboardView navigate={handlePageChange} alumni={alumni} />
              )}
              {page === "profile" && (
                <AlumniProfileView
                  alumni={alumni}
                  onUpdated={handleProfileUpdated}
                  onNoticeChange={handleProfileNotice}
                />
              )}
              {page === "questionnaire" && (
                <AlumniQuestionnaireForm alumni={alumni} />
              )}
              {page === "history" && (
                <AlumniHistoryView navigate={handlePageChange} alumni={alumni} />
              )}
              {page === "settings" && <AlumniSettingsView alumni={alumni} />}
            </>
          )}
        </main>
      </div>
      {logoutConfirmOpen && (
        <LogoutConfirmModal
          onClose={() => setLogoutConfirmOpen(false)}
          onConfirm={confirmLogout}
        />
      )}
    </div>
  );
}

export default AlumniApp;
