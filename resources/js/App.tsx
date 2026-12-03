import { useEffect, useState } from "react";
import { Page, Role, ModalData, PeriodeApiItem, PertanyaanApiItem } from "./types";
import { nav } from "./data";
import { Button, Icon, Modal } from "./components/common";
import { Sidebar, Header } from "./components/layout";
import { AlumniApp } from "./alumni";
import { PasswordResetView } from "./components/PasswordResetView";
import {
  clearAuthToken,
  getAuthToken,
  revokeCurrentSession,
  roleFromServer,
} from "./utils/auth";
import {
  LoginView,
  DashboardView,
  AlumniView,
  QuestionnairesView,
  QuestionnaireDetailView,
  ReportView,
  DirectoryView,
  UserManagementView,
  ActivityLogsView,
  SettingsView,
} from "./AdminViews";

const validPages: Page[] = [
  "dashboard",
  "alumni",
  "questionnaires",
  "report",
  "lecturers",
  "employees",
  "programs",
  "users",
  "logs",
  "settings",
];

function getPageFromHash(): Page {
  if (typeof window === "undefined") return "dashboard";
  const cleaned = window.location.hash.replace(/^#\/?/, "") as Page;
  return validPages.includes(cleaned) ? cleaned : "dashboard";
}

function getSavedRole(): Role {
  if (typeof window === "undefined") return "super";
  const saved = localStorage.getItem("role") as Role | null;
  if (saved && ["super", "faculty", "program", "alumni"].includes(saved)) {
    return saved;
  }
  return "super";
}

function getSavedPortal(): "admin" | "alumni" {
  if (typeof window === "undefined") return "admin";
  const urlPortal = new URLSearchParams(window.location.search).get("portal");
  if (urlPortal === "alumni" || urlPortal === "admin") return urlPortal;
  if (window.location.pathname.startsWith("/alumni")) return "alumni";
  const savedRole = localStorage.getItem("role");
  if (savedRole === "alumni") return "alumni";
  const savedPortal = localStorage.getItem("portal");
  if (savedPortal === "alumni" || savedPortal === "admin") return savedPortal;
  return "admin";
}

export default function App() {
  const hasToken =
    typeof window !== "undefined" && Boolean(getAuthToken());
  const savedRole = getSavedRole();
  const initialPortal = getSavedPortal();

  const [portal, setPortal] = useState<"admin" | "alumni">(() => initialPortal);
  const [loggedIn, setLoggedIn] = useState(() => hasToken);
  const [role, setRole] = useState<Role>(() => savedRole);
  const [page, setPage] = useState<Page>(() => getPageFromHash());
  const [detailPeriod, setDetailPeriod] = useState<PeriodeApiItem | null>(null);
  const detail = detailPeriod !== null;
  const [mobileOpen, setMobileOpen] = useState(false);
  const [modal, setModal] = useState<null | ModalData>(null);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [alumniRefreshKey, setAlumniRefreshKey] = useState(0);
  const [questionnaireRefreshKey, setQuestionnaireRefreshKey] = useState(0);
  const [directoryRefreshKey, setDirectoryRefreshKey] = useState(0);
  const [userRefreshKey, setUserRefreshKey] = useState(0);
  const [toast, setToast] = useState("");
  const [authChecking, setAuthChecking] = useState(hasToken);

  useEffect(() => {
    if (!hasToken) {
      return;
    }

    const token = getAuthToken();
    let shouldClearSession = false;
    fetch("/api/user", {
      headers: {
        Accept: "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    })
      .then(async (response) => {
        if (response.status === 401) {
          shouldClearSession = true;
          throw new Error("Sesi login tidak valid.");
        }

        if (!response.ok) {
          throw new Error("Sesi login tidak dapat diverifikasi.");
        }

        const json = await response.json();

        const serverRole = roleFromServer(json.role?.nama_role);
        if (!serverRole) {
          shouldClearSession = true;
          throw new Error("Role akun tidak dikenali.");
        }

        setRole(serverRole);
        setPortal(serverRole === "alumni" ? "alumni" : "admin");
        localStorage.setItem("role", serverRole);
        localStorage.setItem("portal", serverRole === "alumni" ? "alumni" : "admin");
        if (json.alumni) {
          localStorage.setItem("alumni_data", JSON.stringify(json.alumni));
        }
      })
      .catch(() => {
        if (shouldClearSession) {
          clearAuthToken();
          localStorage.removeItem("role");
          localStorage.removeItem("portal");
          localStorage.removeItem("alumni_data");
          setLoggedIn(false);
          setPortal("admin");
          setRole("super");
          return;
        }

        notify("Tidak dapat memeriksa sesi. Token tetap tersimpan; periksa koneksi.");
      })
      .finally(() => setAuthChecking(false));
  }, []);

  useEffect(() => {
    const handleHashChange = () => {
      setPage(getPageFromHash());
      setDetailPeriod(null);
    };
    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  const notify = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 2800);
  };

  const clearSession = () => {
    clearAuthToken();
    localStorage.removeItem("role");
    localStorage.removeItem("portal");
    localStorage.removeItem("alumni_data");
    localStorage.removeItem("alumni_active_page");
    setLoggedIn(false);
    setPortal("admin");
    setRole("super");
    setPage("dashboard");
  };

  const logoutAdmin = async () => {
    const revoked = await revokeCurrentSession();
    clearSession();
    if (!revoked) {
      notify("Sesi lokal ditutup, tetapi token tidak dapat dicabut dari server. Periksa koneksi.");
    }
  };

  const confirmLogout = () => {
    setLogoutConfirmOpen(false);
    void logoutAdmin();
    window.location.hash = "";
    setDetailPeriod(null);
    setModal(null);
    setMobileOpen(false);
  };

  const changePage = (next: Page) => {
    setPage(next);
    setDetailPeriod(null);
    if (window.location.hash !== `#/${next}`) {
      window.location.hash = `#/${next}`;
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const resetPath = typeof window === "undefined"
    ? null
    : window.location.pathname.match(/^\/reset-password\/([^/]+)$/);
  if (resetPath) {
    return (
      <PasswordResetView
        token={decodeURIComponent(resetPath[1])}
        initialEmail={new URLSearchParams(window.location.search).get("email") || ""}
      />
    );
  }

  if (authChecking) {
    return <main className="login-page"><p role="status">Memeriksa sesi...</p></main>;
  }

  // Jika sedang membuka portal alumni
  if (portal === "alumni") {
    return (
      <AlumniApp
        initialLoggedIn={loggedIn && (role === "alumni" || savedRole === "alumni")}
        onLogout={(revoked) => {
          clearSession();
          if (!revoked) {
            notify("Sesi lokal ditutup, tetapi token tidak dapat dicabut dari server. Periksa koneksi.");
          }
        }}
        onSwitchPortal={() => {
          setPortal("admin");
          localStorage.setItem("portal", "admin");
        }}
      />
    );
  }

  if (!loggedIn) {
    return (
      <LoginView
        onLogin={(serverRole) => {
          if (serverRole === "alumni") {
            setRole(serverRole);
            setPortal("alumni");
            setLoggedIn(true);
            localStorage.setItem("portal", "alumni");
            localStorage.setItem("role", serverRole);
          } else {
            setRole(serverRole);
            setPortal("admin");
            setLoggedIn(true);
            localStorage.setItem("portal", "admin");
            localStorage.setItem("role", serverRole);
            changePage("dashboard");
          }
        }}
      />
    );
  }

  const title = detail
    ? "Detail Kuesioner"
    : nav.find((n) => n.id === page)?.label || "Dashboard";

  return (
    <div className="app-shell">
      <Sidebar
        page={page}
        onChange={changePage}
        mobileOpen={mobileOpen}
        close={() => setMobileOpen(false)}
        role={role}
        logout={() => setLogoutConfirmOpen(true)}
      />
      <div className="app-main">
        <Header
          title={title}
          menu={() => setMobileOpen(true)}
          role={role}
        />
        <main className="content">
          {page === "dashboard" && (
            <DashboardView navigate={changePage} role={role} />
          )}

          {page === "alumni" && (
            <AlumniView
              notify={notify}
              role={role}
              refreshKey={alumniRefreshKey}
              openModal={() =>
                setModal({
                  title: "Tambah Alumni",
                  type: "alumni",
                  onSuccess: () => setAlumniRefreshKey((k) => k + 1),
                })
              }
              openImport={() =>
                setModal({ title: "Import Data Alumni", type: "import" })
              }
              openEdit={(item) =>
                setModal({
                  title: `Edit Alumni — ${item.nama_lengkap}`,
                  type: "alumni",
                  alumni: item,
                  onSuccess: () => setAlumniRefreshKey((k) => k + 1),
                })
              }
            />
          )}

          {page === "questionnaires" && !detail && (
            <QuestionnairesView
              openDetail={(period) => setDetailPeriod(period)}
              refreshKey={questionnaireRefreshKey}
              openModal={() =>
                setModal({
                  title: "Buat Kuesioner",
                  type: "questionnaire",
                  onSuccess: () => setQuestionnaireRefreshKey((k) => k + 1),
                })
              }
              openEdit={(item) =>
                setModal({
                  title: `Edit ${item.nama_periode}`,
                  type: "questionnaire",
                  periode: item,
                  onSuccess: () => setQuestionnaireRefreshKey((k) => k + 1),
                })
              }
              notify={notify}
              role={role}
            />
          )}

          {page === "questionnaires" && detail && (
            <QuestionnaireDetailView
              periode={detailPeriod!}
              refreshKey={questionnaireRefreshKey}
              back={() => setDetailPeriod(null)}
              openModal={() =>
                setModal({
                  title: "Tambah Pertanyaan",
                  type: "question",
                  instrumenId: detailPeriod!.instrumen_snapshot_id,
                  onSuccess: () => setQuestionnaireRefreshKey((key) => key + 1),
                })
              }
              notify={notify}
              openImport={(instrumenId) =>
                setModal({
                  title: "Import Pertanyaan Excel",
                  type: "import",
                  instrumenId,
                  onSuccess: () => setQuestionnaireRefreshKey((key) => key + 1),
                })
              }
              openEdit={(question: PertanyaanApiItem) =>
                setModal({
                  title: `Edit Pertanyaan — ${question.teks_pertanyaan}`,
                  type: "question",
                  instrumenId: detailPeriod!.instrumen_snapshot_id,
                  pertanyaan: question,
                  onSuccess: () => setQuestionnaireRefreshKey((key) => key + 1),
                })
              }
              role={role}
            />
          )}

          {page === "report" && <ReportView notify={notify} role={role} />}

          {(page === "lecturers" ||
            page === "employees" ||
            page === "programs") && (
            <DirectoryView
              type={page}
              role={role}
              notify={notify}
              refreshKey={directoryRefreshKey}
              openModal={() =>
                setModal({
                  title:
                    page === "lecturers"
                      ? "Tambah Dosen"
                      : page === "employees"
                        ? "Tambah Pegawai"
                        : "Tambah Program Studi",
                  type: "directory",
                  directoryType: page,
                  onSuccess: () => setDirectoryRefreshKey((k) => k + 1),
                })
              }
              openEdit={(item) =>
                setModal({
                  title: `Edit Data — ${item.name}`,
                  type: "directory",
                  directoryType: page,
                  dosen: item.dosen,
                  pegawai: item.pegawai,
                  prodi: item.prodi,
                  onSuccess: () => setDirectoryRefreshKey((k) => k + 1),
                })
              }
            />
          )}

          {page === "users" && role !== "program" && (
            <UserManagementView
              role={role}
              notify={notify}
              refreshKey={userRefreshKey}
              openModal={() =>
                setModal({
                  title: "Buat Akun Baru",
                  type: "user",
                  onSuccess: () => setUserRefreshKey((k) => k + 1),
                })
              }
              openEdit={(item) =>
                setModal({
                  title: `Edit Akun — ${item.username}`,
                  type: "user",
                  userItem: item,
                  onSuccess: () => setUserRefreshKey((k) => k + 1),
                })
              }
            />
          )}

          {page === "logs" && <ActivityLogsView notify={notify} />}

          {page === "settings" && <SettingsView />}
        </main>
      </div>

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

      {modal && (
        <Modal
          {...modal}
          close={() => setModal(null)}
          notify={notify}
          role={role}
        />
      )}

      <div className={`toast ${toast ? "show" : ""}`}>
        <span>
          <Icon name="check" size={16} />
        </span>
        {toast}
      </div>
    </div>
  );
}
