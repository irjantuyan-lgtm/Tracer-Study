import { FormEvent, useState } from "react";
import { Role } from "../types";
import { roles } from "../data";
import { Button, Icon } from "../components/common";

const campusPhoto = "/uhnsugriwa.png";
const logoImg = "/logo_saintek.png";
const logoUHN = "/logouhn.png";

export function LoginView({ onLogin }: { onLogin: (role: Role) => void }) {
  const [show, setShow] = useState(false);
  const [role, setRole] = useState<Role>("super");

  const [loginId, setLoginId] = useState("superadmin");
  const [password, setPassword] = useState("password123");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();

    if (role === "alumni") {
      onLogin("alumni");
      return;
    }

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
        setError(json.message || "Username atau password salah");
        return;
      }

      localStorage.setItem("token", json.data.access_token);
      localStorage.setItem("role", role);
      onLogin(role);
    } catch (err) {
      setError("Gagal terhubung ke server");
    } finally {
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
            <div className="visual-logos">
              <img
                src={logoImg}
                alt="Logo FAST UHN"
                style={{ height: "52px", objectFit: "contain" }}
              />
              <img
                src={logoUHN}
                alt="Logo UHN"
                style={{ height: "52px", objectFit: "contain" }}
              />
            </div>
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
          <form className="login-form" onSubmit={submit}>
            {/* logo mobile */}
            <div className="mobile-brand">
              <img
                src={logoImg}
                alt="Logo FAST UHN"
                style={{ height: "40px", objectFit: "contain" }}
              />
            </div>

            {/* welcome icon + judul */}
            <span className="welcome-icon">
              <Icon name="graduation" size={24} />
            </span>
            <h2>Sistem Informasi Alumni</h2>
            <p className="login-system-name">Selamat datang</p>
            <p className="muted">
              Masuk untuk mengelola data tracer study FAST.
            </p>

            {/* username */}
            <label>
              Username
              <input
                required
                value={loginId}
                onChange={(e) => setLoginId(e.target.value)}
                placeholder="Masukkan email atau NIM"
              />
            </label>

            {/* password */}
            <label>
              Password
              <div className="password-field">
                <input
                  required
                  type={show ? "text" : "password"}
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

            {/* role picker */}
            <fieldset className="role-picker">
              <legend>Masuk sebagai</legend>
              <div>
                {(Object.keys(roles) as Role[]).map((item) => (
                  <button
                    type="button"
                    key={item}
                    className={role === item ? "active" : ""}
                    onClick={() => setRole(item)}
                  >
                    <b>{roles[item].short}</b>
                    <span>{roles[item].label}</span>
                  </button>
                ))}
              </div>
            </fieldset>

            {/* forgot + remember */}
            <div className="form-options">
              <label className="check-label">
                <input type="checkbox" defaultChecked /> Ingat saya
              </label>
              <button type="button" className="link-button">
                Lupa kata sandi?
              </button>
            </div>

            {error && <p style={{ color: "#dc2626", fontSize: "0.9rem" }}>{error}</p>}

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
        </div>
      </section>
    </main>
  );
}
