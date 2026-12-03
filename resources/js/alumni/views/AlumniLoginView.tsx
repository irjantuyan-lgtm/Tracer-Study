import { FormEvent, useState } from "react";
import { AlumniIcon } from "../components/AlumniIcon";
import { AlumniLogo } from "../components/AlumniLogo";
import {
  getRememberedLoginId,
  roleFromServer,
  storeAuthToken,
  storeRememberedLoginId,
} from "../../utils/auth";

export function AlumniLoginView({
  onLogin,
  onSwitchToAdmin,
}: {
  onLogin: () => void;
  onSwitchToAdmin?: () => void;
}) {
  const [identifier, setIdentifier] = useState(() => getRememberedLoginId("alumni"));
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [forgotPassword, setForgotPassword] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotMessage, setForgotMessage] = useState("");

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
          login_id: identifier,
          password,
        }),
      });

      const json = await response.json();

      if (!response.ok) {
        setError(json.message || "Email/NIM atau kata sandi salah");
        return;
      }

      if (roleFromServer(json.data?.user?.role?.nama_role) !== "alumni") {
        setError("Akun ini bukan akun alumni. Silakan masuk melalui portal pengelola.");
        return;
      }

      storeAuthToken(json.data.access_token, remember);
      storeRememberedLoginId("alumni", identifier, remember);
      localStorage.setItem("role", "alumni");
      localStorage.setItem("portal", "alumni");
      if (json.data.user?.alumni) {
        localStorage.setItem("alumni_data", JSON.stringify(json.data.user.alumni));
      }
      onLogin();
    } catch {
      setError("Gagal terhubung ke server backend");
    } finally {
      setLoading(false);
    }
  };

  const submitForgotPassword = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setForgotMessage("");
    setLoading(true);

    try {
      const response = await fetch("/api/forgot-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ email: forgotEmail }),
      });
      const json = await response.json();

      if (!response.ok) {
        setError(json.message || "Gagal mengirim permintaan reset kata sandi.");
        return;
      }

      setForgotMessage(json.message || "Jika email terdaftar, tautan reset akan dikirim.");
    } catch {
      setError("Gagal terhubung ke server backend.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="login-page">
      <section className="login-brand">
        <AlumniLogo />
        <div className="login-message">
          <span className="eyebrow light">PORTAL ALUMNI FAST</span>
          <h1>
            Jejakmu hari ini,
            <br />
            masa depan kampus esok.
          </h1>
          <p>
            Bagikan perjalanan kariermu dan bantu kami membangun pendidikan yang
            lebih bermakna.
          </p>
        </div>
        <div className="brand-footer">
          Fakultas Sains dan Teknologi <span>·</span> Universitas I Gusti Bagus Sugriwa Denpasar
        </div>
      </section>
      <section className="login-panel">
        {forgotPassword ? (
          <form className="login-form" onSubmit={submitForgotPassword}>
            <span className="eyebrow">PEMULIHAN AKUN</span>
            <h1>Lupa kata sandi?</h1>
            <p>Masukkan email akun untuk menerima tautan reset.</p>
            <label>
              Email akun
              <input
                type="email"
                placeholder="Masukkan email akun"
                value={forgotEmail}
                onChange={(event) => setForgotEmail(event.target.value)}
                autoComplete="email"
                required
              />
            </label>
            {error && (
              <div role="alert" style={{ color: "var(--red)", fontSize: "12px", marginBottom: "14px" }}>
                {error}
              </div>
            )}
            {forgotMessage && <p role="status">{forgotMessage}</p>}
            <button className="primary-button login-button" type="submit" disabled={loading}>
              {loading ? "Mengirim..." : "Kirim tautan reset"}
            </button>
            <small>
              <button
                type="button"
                onClick={() => {
                  setForgotPassword(false);
                  setError("");
                  setForgotMessage("");
                }}
              >
                Kembali ke login
              </button>
            </small>
          </form>
        ) : (
          <form className="login-form" onSubmit={submit}>
            <span className="eyebrow">SELAMAT DATANG</span>
            <h1>Masuk ke akun alumni</h1>
            <p>Lanjutkan kontribusimu bersama keluarga besar FAST.</p>
            <label>
              Email atau NIM
              <input
                type="text"
                name="username"
                placeholder="Masukkan email atau NIM"
                value={identifier}
                onChange={(event) => setIdentifier(event.target.value)}
                autoComplete="username"
                required
              />
            </label>
            <label>
              Kata sandi
              <input
                type="password"
                name="password"
                placeholder="Masukkan kata sandi"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
                required
              />
            </label>
            <div className="login-options">
              <label>
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(event) => setRemember(event.target.checked)}
                />{" "}
                Ingat saya
              </label>
              <button
                type="button"
                onClick={() => {
                  setForgotEmail(identifier.includes("@") ? identifier : "");
                  setForgotPassword(true);
                  setError("");
                }}
              >
                Lupa kata sandi?
              </button>
            </div>
            {error && (
              <div role="alert" style={{ color: "var(--red)", fontSize: "12px", marginBottom: "14px" }}>
                {error}
              </div>
            )}
            <button className="primary-button login-button" type="submit" disabled={loading}>
              {loading ? (
                "Memverifikasi..."
              ) : (
                <>
                  Masuk ke portal <AlumniIcon name="arrow" size={18} />
                </>
              )}
            </button>
            <small>
              Belum memiliki akun?{" "}
              <button
                type="button"
                onClick={() =>
                  alert("Pendaftaran akun alumni dikelola oleh Fakultas dan Program Studi.")
                }
              >
                Hubungi admin program studi
              </button>
            </small>
          </form>
        )}

        {onSwitchToAdmin && (
          <div
            style={{
              marginTop: "24px",
              paddingTop: "16px",
              borderTop: "1px solid var(--line)",
              textAlign: "center",
            }}
          >
            <button
              type="button"
              className="secondary-button"
              style={{ width: "100%", fontSize: "11px" }}
              onClick={onSwitchToAdmin}
            >
              Masuk sebagai Pengelola / Admin
            </button>
          </div>
        )}
      </section>
    </main>
  );
}
