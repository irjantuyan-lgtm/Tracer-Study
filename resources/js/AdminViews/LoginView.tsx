import { FormEvent, useState } from "react";
import { Role } from "../types";
import { Button, Icon } from "../components/common";
import {
  getRememberedLoginId,
  roleFromServer,
  storeAuthToken,
  storeRememberedLoginId,
} from "../utils/auth";
import { storePermissions } from "../utils/permissions";
import { apiErrorMessage } from "../services/api";

const campusPhoto = "/uhnsugriwa.png";

function LoginBrand() {
  return (
    <div className="login-brand">
      <div className="login-brand-images">
        <img
          src="/logouhn.png"
          alt="Logo Universitas Hindu Negeri I Gusti Bagus Sugriwa"
          className="login-brand-uhn"
        />
        <img
          src="/logo_saintek.png"
          alt="Logo Fakultas Sains dan Teknologi"
          className="login-brand-saintek"
        />
      </div>
      <div className="login-brand-text">
        <strong>FAST UHN</strong>
        <small>Tracer Study</small>
      </div>
    </div>
  );
}

export function LoginView({ onLogin }: { onLogin: (role: Role) => void }) {
  const [show, setShow] = useState(false);
  const [loginId, setLoginId] = useState(
    () => getRememberedLoginId("admin") || getRememberedLoginId("alumni")
  );
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [forgotPassword, setForgotPassword] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotMessage, setForgotMessage] = useState("");
  const [remember, setRemember] = useState(true);

  const submit = async (event: FormEvent) => {
    event.preventDefault();

    try {
      setLoading(true);
      setError("");

      const response = await fetch("/api/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          login_id: loginId,
          password: password,
        }),
      });

      const json = await response.json();

      if (!response.ok) {
        setError(apiErrorMessage(response.status, json.message, "Username atau password salah"));
        return;
      }

      const actualRole = roleFromServer(json.data?.user?.role?.nama_role);
      if (!actualRole) {
        setError("Role akun tidak dikenali. Hubungi administrator.");
        return;
      }

      storeAuthToken(json.data.access_token, remember);
      storePermissions(json.data.user?.permissions);
      if (json.data.user?.id !== undefined && json.data.user?.id !== null) {
        localStorage.setItem("user_id", String(json.data.user.id));
      } else {
        localStorage.removeItem("user_id");
      }
      storeRememberedLoginId(actualRole === "alumni" ? "alumni" : "admin", loginId, remember);
      localStorage.setItem("role", actualRole);
      localStorage.setItem("portal", actualRole === "alumni" ? "alumni" : "admin");
      if (json.data.user?.prodi_id) {
        localStorage.setItem("user_prodi_id", String(json.data.user.prodi_id));
      } else {
        localStorage.removeItem("user_prodi_id");
      }
      if (json.data.user?.alumni) {
        localStorage.setItem("alumni_data", JSON.stringify(json.data.user.alumni));
      }
      onLogin(actualRole);
    } catch {
      setError("Gagal terhubung ke server");
    } finally {
      setLoading(false);
    }
  };

  const submitForgotPassword = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setForgotMessage("");
    setLoading(true);
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 30000);

    try {
      const response = await fetch("/api/forgot-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ email: forgotEmail }),
        signal: controller.signal,
      });
      const json = await response.json();

      if (!response.ok) {
        setError(apiErrorMessage(response.status, json.message, "Gagal mengirim permintaan reset kata sandi."));
        return;
      }

      setForgotMessage(json.message || "Jika email terdaftar, tautan reset akan dikirim.");
    } catch (error) {
      setError(
        error instanceof Error && error.name === "AbortError"
          ? "Permintaan terlalu lama. Periksa koneksi SMTP lalu coba lagi."
          : "Gagal terhubung ke server."
      );
    } finally {
      window.clearTimeout(timeoutId);
      setLoading(false);
    }
  };
  return (
    <main className="login-page">
      <section className="login-shell">
        {/* visual block */}
        <div className="login-visual">
          <img src={campusPhoto} alt="Gedung kampus di bawah langit biru" />

          <div className="visual-overlay" />
          <div className="visual-content">
            <LoginBrand />
            <div className="visual-copy">
              <p className="visual-description">
                Data alumni yang akurat membantu kampus menciptakan masa depan
                pendidikan yang lebih baik.
              </p>
            </div>
          </div>
        </div>

        {/* form block */}
        <div className="login-form-wrap">
          {forgotPassword ? (
            <form className="login-form" onSubmit={submitForgotPassword}>
              <div className="mobile-brand">
                <LoginBrand />
              </div>
              <h2>Lupa kata sandi?</h2>
              <p className="muted">Masukkan email akun untuk menerima tautan reset.</p>
              <label>
                Email akun
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={forgotEmail}
                  onChange={(event) => setForgotEmail(event.target.value)}
                  placeholder="nama@kampus.ac.id"
                />
              </label>
              <p
                className={`login-feedback${forgotMessage ? " is-success" : ""}`}
                role={error ? "alert" : forgotMessage ? "status" : undefined}
              >
                {error || forgotMessage}
              </p>
              <Button type="submit" className="full-button" disabled={loading}>
                {loading ? "Mengirim..." : "Kirim tautan reset"}
              </Button>
              <button
                type="button"
                className="link-button"
                onClick={() => {
                  setForgotPassword(false);
                  setError("");
                  setForgotMessage("");
                }}
              >
                Kembali ke login
              </button>
            </form>
          ) : (
          <form className="login-form" onSubmit={submit}>
            {/* logo mobile */}
            <div className="mobile-brand">
              <LoginBrand />
            </div>

            {/* welcome icon + judul */}
            <span className="welcome-icon">
              <Icon name="graduation" size={24} />
            </span>
            <h2>Sistem Informasi Alumni</h2>
            <p className="login-system-name">Selamat datang</p>
            <p className="muted">
              Masuk untuk mengakses fitur sesuai dengan hak akun Anda.
            </p>

            {/* username */}
            <label>
              Email atau Username
              <input
                required
                name="username"
                autoComplete="username"
                value={loginId}
                onChange={(e) => setLoginId(e.target.value)}
                placeholder="Masukkan email atau Username"
              />
            </label>

            {/* password */}
            <label>
              Password
              <div className="password-field">
                <input
                  required
                  type={show ? "text" : "password"}
                  name="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan password"
                />
                <button
                  type="button"
                  onClick={() => setShow(!show)}
                  aria-label={show ? "Sembunyikan kata sandi" : "Lihat kata sandi"}
                  title={show ? "Sembunyikan kata sandi" : "Lihat kata sandi"}
                  style={{ display: "inline-flex", alignItems: "center", justifyContent: "center" }}
                >
                  {show ? (
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                      <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
                      <line x1="1" y1="1" x2="23" y2="23" />
                    </svg>
                  ) : (
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
            </label>

            <p className="muted">Hak akses dashboard mengikuti role akun yang terdaftar.</p>

            {/* forgot + remember */}
            <div className="form-options">
              <label className="check-label">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(event) => setRemember(event.target.checked)}
                />{" "}
                Ingat saya
              </label>
              <button
                type="button"
                className="link-button"
                onClick={() => {
                  setForgotEmail(loginId.includes("@") ? loginId : "");
                  setForgotPassword(true);
                  setError("");
                }}
              >
                Lupa kata sandi?
              </button>
            </div>

            <p className="login-feedback" role={error ? "alert" : undefined}>
              {error}
            </p>

            {/* submit button */}
            <Button type="submit" className="full-button">
              {loading ? "Memproses..." :
                <>Masuk ke dashboard <Icon name="arrow" size={17} /></>}
            </Button>

            {/* status */}
            <p className="login-note">
              <span className="status-dot" /> Sistem beroperasi dengan normal
            </p>
          </form>
          )}
        </div>
      </section>
    </main>
  );
}
