import { FormEvent, useState } from "react";
import { AlumniIcon } from "../components/AlumniIcon";
import { AlumniLogo } from "../components/AlumniLogo";

export function AlumniLoginView({
  onLogin,
  onSwitchToAdmin,
}: {
  onLogin: () => void;
  onSwitchToAdmin?: () => void;
}) {
  const [identifier, setIdentifier] = useState("putrayasamd80@gmail.com");
  const [password, setPassword] = useState("123456");
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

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
          password: password,
        }),
      });

      const json = await response.json();

      if (!response.ok) {
        setError(json.message || "Email/NIM atau kata sandi salah");
        return;
      }

      localStorage.setItem("token", json.data.access_token);
      localStorage.setItem("role", "alumni");
      localStorage.setItem("portal", "alumni");
      if (json.data.user?.alumni) {
        localStorage.setItem("alumni_data", JSON.stringify(json.data.user.alumni));
      }
      onLogin();
    } catch (err) {
      setError("Gagal terhubung ke server backend");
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
          Fakultas Sains dan Teknologi <span>·</span> Universitas HKBP Nommensen
        </div>
      </section>
      <section className="login-panel">
        <form className="login-form" onSubmit={submit}>
          <span className="eyebrow">SELAMAT DATANG</span>
          <h1>Masuk ke akun alumni</h1>
          <p>Lanjutkan kontribusimu bersama keluarga besar FAST.</p>
          <label>
            Email atau NIM
            <input
              type="text"
              placeholder="Masukkan email atau NIM"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              required
            />
          </label>
          <label>
            Kata sandi
            <input
              type="password"
              placeholder="Masukkan kata sandi"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </label>
          <div className="login-options">
            <label>
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
              />{" "}
              Ingat saya
            </label>
            <button
              type="button"
              onClick={() => alert("Silakan hubungi admin prodi untuk reset password.")}
            >
              Lupa kata sandi?
            </button>
          </div>
          {error && (
            <div style={{ color: "var(--red)", fontSize: "12px", marginBottom: "14px", fontWeight: "500" }}>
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
        </form>
      </section>
    </main>
  );
}
