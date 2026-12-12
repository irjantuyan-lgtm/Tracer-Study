import { FormEvent, useState } from "react";
import { apiErrorMessage } from "../services/api";

export function PasswordResetView({
  token,
  initialEmail,
}: {
  token: string;
  initialEmail: string;
}) {
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);

    try {
      const response = await fetch("/api/reset-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          email,
          token,
          password,
          password_confirmation: confirmation,
        }),
      });
      const json = await response.json();

      if (!response.ok) {
        const firstValidationError = json.errors
          ? Object.values(json.errors as Record<string, string[]>).flat()[0]
          : null;
        setError(apiErrorMessage(response.status, firstValidationError || json.message, "Gagal mengatur ulang kata sandi."));
        return;
      }

      setMessage(json.message || "Kata sandi berhasil diatur ulang.");
      setPassword("");
      setConfirmation("");
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="password-reset-page">
      <section className="password-reset-card">
        <form className="login-form" onSubmit={submit}>
          <span className="eyebrow">PEMULIHAN AKUN</span>
          <h2>Atur ulang kata sandi</h2>
          <p className="muted">Tentukan kata sandi baru untuk akun Anda.</p>
          <label>
            Email akun
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              autoComplete="email"
            />
          </label>
          <label>
            Kata sandi baru
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              minLength={8}
              autoComplete="new-password"
            />
          </label>
          <label>
            Konfirmasi kata sandi
            <input
              type="password"
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
              required
              minLength={8}
              autoComplete="new-password"
            />
          </label>
          {error && <p role="alert" style={{ color: "#dc2626" }}>{error}</p>}
          {message && (
            <div role="status">
              <p>{message}</p>
              <a href="/">Kembali ke halaman login</a>
            </div>
          )}
          {!message && (
            <button className="primary-button login-button" type="submit" disabled={loading}>
              {loading ? "Menyimpan..." : "Simpan kata sandi baru"}
            </button>
          )}
        </form>
      </section>
    </main>
  );
}
