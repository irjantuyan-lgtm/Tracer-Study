import { useEffect, useState } from "react";
import { Page, Role, ModalData } from "./types";
import { nav } from "./data";
import { Icon, Modal } from "./components/common";
import { Sidebar, Header } from "./components/layout";
import { AlumniApp } from "./alumni";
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
    typeof window !== "undefined" && Boolean(localStorage.getItem("token"));
  const savedRole = getSavedRole();
  const initialPortal = getSavedPortal();

  const [portal, setPortal] = useState<"admin" | "alumni">(() => initialPortal);
  const [loggedIn, setLoggedIn] = useState(() => hasToken);
  const [role, setRole] = useState<Role>(() => savedRole);
  const [page, setPage] = useState<Page>(() => getPageFromHash());
  const [detail, setDetail] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [modal, setModal] = useState<null | ModalData>(null);
  const [alumniRefreshKey, setAlumniRefreshKey] = useState(0);
  const [questionnaireRefreshKey, setQuestionnaireRefreshKey] = useState(0);
  const [directoryRefreshKey, setDirectoryRefreshKey] = useState(0);
  const [userRefreshKey, setUserRefreshKey] = useState(0);
  const [toast, setToast] = useState("");

  useEffect(() => {
    const handleHashChange = () => {
      setPage(getPageFromHash());
      setDetail(false);
    };
    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  const notify = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 2800);
  };

  const changePage = (next: Page) => {
    setPage(next);
    setDetail(false);
    if (window.location.hash !== `#/${next}`) {
      window.location.hash = `#/${next}`;
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Jika sedang membuka portal alumni
  if (portal === "alumni") {
    return (
      <AlumniApp
        initialLoggedIn={loggedIn && (role === "alumni" || savedRole === "alumni")}
        onLogout={() => {
          localStorage.removeItem("token");
          localStorage.removeItem("role");
          localStorage.removeItem("alumni_data");
          localStorage.removeItem("portal");
          localStorage.removeItem("alumni_active_page");
          setLoggedIn(false);
          setPortal("admin");
          setRole("super");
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
        onLogin={(selectedRole) => {
          if (selectedRole === "alumni") {
            setRole("alumni");
            setPortal("alumni");
            setLoggedIn(true);
            localStorage.setItem("portal", "alumni");
            localStorage.setItem("role", "alumni");
          } else {
            setRole(selectedRole);
            setPortal("admin");
            setLoggedIn(true);
<<<<<<< HEAD
            changePage("dashboard");
=======
            localStorage.setItem("portal", "admin");
            localStorage.setItem("role", selectedRole);
>>>>>>> e2306fe7e8cdf8052a6859a50345a3e5e170265c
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
        logout={() => {
          localStorage.removeItem("token");
          localStorage.removeItem("role");
          setLoggedIn(false);
          setPage("dashboard");
          window.location.hash = "";
          setDetail(false);
          setModal(null);
          setMobileOpen(false);
        }}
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
              openDetail={() => setDetail(true)}
              refreshKey={questionnaireRefreshKey}
              openModal={() =>
                setModal({
                  title: "Buat Kuesioner",
                  type: "questionnaire",
                  onSuccess: () => setQuestionnaireRefreshKey((k) => k + 1),
                })
              }
              openImport={(instrumenId) =>
                setModal({
                  title: "Import Soal Kuesioner Excel",
                  type: "import",
                  instrumenId,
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
              back={() => setDetail(false)}
              openModal={() =>
                setModal({ title: "Tambah Pertanyaan", type: "question" })
              }
              notify={notify}
              openImport={() =>
                setModal({
                  title: "Import Pertanyaan Excel",
                  type: "import",
                  instrumenId: 1,
                })
              }
              openEdit={(name) =>
                setModal({
                  title: `Edit Pertanyaan — ${name}`,
                  type: "question",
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

          {page === "settings" && <SettingsView notify={notify} />}
        </main>
      </div>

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
