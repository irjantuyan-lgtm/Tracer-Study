import { useEffect, useMemo, useState } from "react";
import { AlumniPage, AlumniData } from "./types";
import { AlumniSidebar, navItems } from "./components/AlumniSidebar";
import { AlumniTopbar } from "./components/AlumniTopbar";
import { AlumniDashboardView } from "./views/AlumniDashboardView";
import { AlumniProfileView } from "./views/AlumniProfileView";
import { AlumniQuestionnaireView } from "./views/AlumniQuestionnaireView";
import { AlumniHistoryView } from "./views/AlumniHistoryView";
import { AlumniSettingsView } from "./views/AlumniSettingsView";
import { AlumniLoginView } from "./views/AlumniLoginView";
import "./alumni.css";

export interface AlumniAppProps {
  initialLoggedIn?: boolean;
  onLogout?: () => void;
  onSwitchPortal?: () => void;
}

export function AlumniApp({
  initialLoggedIn = true,
  onLogout,
  onSwitchPortal,
}: AlumniAppProps) {
  const [loggedIn, setLoggedIn] = useState(initialLoggedIn);
  const [page, setPage] = useState<AlumniPage>("dashboard");
  const [menuOpen, setMenuOpen] = useState(false);
  const [alumni, setAlumni] = useState<AlumniData | null>(() => {
    try {
      const saved = localStorage.getItem("alumni_data");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const fetchProfile = async () => {
    const token = localStorage.getItem("token");
    if (!token) return;
    try {
      const res = await fetch("/api/alumni/profil-saya", {
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
      });
      const json = await res.json();
      if (res.ok && json.status === "success" && json.data) {
        setAlumni(json.data);
        localStorage.setItem("alumni_data", JSON.stringify(json.data));
      }
    } catch {
      // Jika offline atau error, tetap gunakan data cache di state
    }
  };

  useEffect(() => {
    if (loggedIn) {
      fetchProfile();
    }
  }, [loggedIn]);

  const title = useMemo(
    () => navItems.find((item) => item.id === page)?.label ?? "Dashboard",
    [page]
  );

  const handleLogout = () => {
    setLoggedIn(false);
    setAlumni(null);
    localStorage.removeItem("token");
    localStorage.removeItem("role");
    localStorage.removeItem("alumni_data");
    if (onLogout) {
      onLogout();
    }
  };

  return (
    <div className="alumni-portal">
      {!loggedIn ? (
        <AlumniLoginView
          onLogin={() => {
            setLoggedIn(true);
            setPage("dashboard");
            fetchProfile();
          }}
          onSwitchToAdmin={onSwitchPortal}
        />
      ) : (
        <div className="app-shell">
          <AlumniSidebar
            page={page}
            setPage={setPage}
            open={menuOpen}
            setOpen={setMenuOpen}
            onLogout={handleLogout}
          />
          <main className="main-area">
            <AlumniTopbar
              title={title}
              onMenu={() => setMenuOpen(true)}
              alumni={alumni}
            />
            {page === "dashboard" && (
              <AlumniDashboardView navigate={setPage} alumni={alumni} />
            )}
            {page === "profile" && (
              <AlumniProfileView alumni={alumni} onUpdated={fetchProfile} />
            )}
            {page === "questionnaire" && (
              <AlumniQuestionnaireView alumni={alumni} />
            )}
            {page === "history" && (
              <AlumniHistoryView navigate={setPage} alumni={alumni} />
            )}
            {page === "settings" && <AlumniSettingsView alumni={alumni} />}
          </main>
        </div>
      )}
    </div>
  );
}

export default AlumniApp;
