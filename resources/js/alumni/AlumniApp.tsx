import { useEffect, useMemo, useState } from "react";
import { AlumniPage, AlumniData } from "./types";
import { AlumniSidebar, navItems } from "./components/AlumniSidebar";
import { AlumniTopbar } from "./components/AlumniTopbar";
import { AlumniDashboardView } from "./views/AlumniDashboardView";
import { AlumniProfileView } from "./views/AlumniProfileView";
import { AlumniQuestionnaireForm } from "./views/AlumniQuestionnaireForm";
import { AlumniHistoryView } from "./views/AlumniHistoryView";
import { AlumniSettingsView } from "./views/AlumniSettingsView";
import { AlumniLoginView } from "./views/AlumniLoginView";
import { Button, Modal } from "../components/common";
import { clearAuthToken, getAuthToken, revokeCurrentSession } from "../utils/auth";
import "./alumni.css";

export interface AlumniAppProps {
  initialLoggedIn?: boolean;
  onLogout?: (revoked: boolean) => void;
  onSwitchPortal?: () => void;
}

const validAlumniPages: AlumniPage[] = [
  "dashboard",
  "profile",
  "questionnaire",
  "history",
  "settings",
];

function getAlumniPage(): AlumniPage {
  if (typeof window === "undefined") return "dashboard";
  const hash = window.location.hash.replace(/^#\/?/, "").toLowerCase() as AlumniPage;
  if (validAlumniPages.includes(hash)) return hash;
  const saved = localStorage.getItem("alumni_active_page") as AlumniPage;
  if (validAlumniPages.includes(saved)) return saved;
  return "dashboard";
}

export function AlumniApp({
  initialLoggedIn = true,
  onLogout,
  onSwitchPortal,
}: AlumniAppProps) {
  const [loggedIn, setLoggedIn] = useState(() => {
    if (typeof window !== "undefined") {
      const token = getAuthToken();
      const role = localStorage.getItem("role");
      if (token && role === "alumni") return true;
    }
    return initialLoggedIn;
  });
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

  useEffect(() => {
    if (loggedIn) {
      fetchProfile();
      const onFocus = () => fetchProfile();
      window.addEventListener("focus", onFocus);
      document.addEventListener("visibilitychange", onFocus);
      return () => {
        window.removeEventListener("focus", onFocus);
        document.removeEventListener("visibilitychange", onFocus);
      };
    }
  }, [loggedIn]);

  const title = useMemo(
    () => navItems.find((item) => item.id === page)?.label ?? "Dashboard",
    [page]
  );

  const handleLogout = async () => {
    const revoked = await revokeCurrentSession();
    setLoggedIn(false);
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
      {!loggedIn ? (
        <AlumniLoginView
          onLogin={() => {
            setLoggedIn(true);
            handlePageChange("dashboard");
            fetchProfile();
          }}
          onSwitchToAdmin={onSwitchPortal}
        />
      ) : (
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
            {page === "dashboard" && (
              <AlumniDashboardView navigate={handlePageChange} alumni={alumni} />
            )}
            {page === "profile" && (
              <AlumniProfileView alumni={alumni} onUpdated={fetchProfile} />
            )}
            {page === "questionnaire" && (
              <AlumniQuestionnaireForm alumni={alumni} />
            )}
            {page === "history" && (
              <AlumniHistoryView navigate={handlePageChange} alumni={alumni} />
            )}
            {page === "settings" && <AlumniSettingsView alumni={alumni} />}
          </main>
        </div>
      )}
      {logoutConfirmOpen && (
        <Modal
          title="Konfirmasi keluar"
          close={() => setLogoutConfirmOpen(false)}
          footer={
            <>
              <Button variant="secondary" onClick={() => setLogoutConfirmOpen(false)}>
                Batal
              </Button>
              <Button variant="danger" onClick={confirmLogout}>
                Ya, keluar
              </Button>
            </>
          }
        >
          <p>Apakah Anda yakin ingin keluar dari akun?</p>
        </Modal>
      )}
    </div>
  );
}

export default AlumniApp;
