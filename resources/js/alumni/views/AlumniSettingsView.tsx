import { FormEvent, useEffect, useState } from "react";
import { AlumniIcon } from "../components/AlumniIcon";
import { AlumniData } from "../types";
import { getAuthToken } from "../../utils/auth";
import { apiErrorMessage } from "../../services/api";

export function AlumniSettingsView({
  alumni,
}: {
  alumni?: AlumniData | null;
}) {
  const [email, setEmail] = useState(false);
  const [reminder, setReminder] = useState(false);
  const [preferencesLoaded, setPreferencesLoaded] = useState(false);
  const [savingPreferences, setSavingPreferences] = useState(false);
  const [preferencesError, setPreferencesError] = useState("");
  const [toast, setToast] = useState("");

  // Modal ubah password
  const [pwdModalOpen, setPwdModalOpen] = useState(false);
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwdError, setPwdError] = useState("");
  const [pwdLoading, setPwdLoading] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 2800);
  };

  const loadPreferences = async () => {
    const token = getAuthToken();
    if (!token) {
      setPreferencesError("Sesi login berakhir. Silakan login kembali.");
      return;
    }

    try {
      const response = await fetch("/api/alumni/settings", {
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
      });
      const json = await response.json();
      if (!response.ok || !json.data) {
        throw new Error(json.message || "Gagal memuat preferensi.");
      }

      setEmail(Boolean(json.data.notifikasi_email));
      setReminder(Boolean(json.data.pengingat_kuesioner));
      setPreferencesLoaded(true);
      setPreferencesError("");
    } catch (error) {
      setPreferencesError(error instanceof Error ? error.message : "Gagal memuat preferensi.");
    }
  };

  useEffect(() => {
    void loadPreferences();
  }, []);

  const savePreferences = async (nextEmail: boolean, nextReminder: boolean) => {
    const token = getAuthToken();
    if (!token) {
      setPreferencesError("Sesi login berakhir. Silakan login kembali.");
      return;
    }

    setSavingPreferences(true);
    setPreferencesError("");
    try {
      const response = await fetch("/api/alumni/settings", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          notifikasi_email: nextEmail,
          pengingat_kuesioner: nextReminder,
        }),
      });
      const json = await response.json();
      if (!response.ok || !json.data) {
        throw new Error(json.message || "Gagal menyimpan preferensi.");
      }

      setEmail(Boolean(json.data.notifikasi_email));
      setReminder(Boolean(json.data.pengingat_kuesioner));
      showToast(json.message || "Preferensi berhasil disimpan.");
    } catch (error) {
      setPreferencesError(error instanceof Error ? error.message : "Gagal menyimpan preferensi.");
    } finally {
      setSavingPreferences(false);
    }
  };

  const handleOpenPwdModal = () => {
    setOldPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setPwdError("");
    setPwdModalOpen(true);
  };

  const handleClosePwdModal = () => {
    if (pwdLoading) return;
    setPwdModalOpen(false);
    setPwdError("");
  };

  const handleSubmitPassword = async (e: FormEvent) => {
    e.preventDefault();
    setPwdError("");

    if (newPassword.length < 6) {
      setPwdError("Password baru minimal 6 karakter.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setPwdError("Konfirmasi password baru tidak cocok.");
      return;
    }

    const token = getAuthToken();
    if (!token) {
      setPwdError("Sesi login berakhir. Silakan login kembali.");
      return;
    }

    try {
      setPwdLoading(true);
      const res = await fetch("/api/ubah-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          password_lama: oldPassword,
          password_baru: newPassword,
          password_baru_confirmation: confirmPassword,
        }),
      });

      const json = await res.json();

      if (!res.ok) {
        const errorMsg =
          apiErrorMessage(
            res.status,
            json?.message ||
          (json?.errors && Object.values(json.errors as Record<string, string[]>).flat()[0]) ||
              "",
            "Gagal mengubah kata sandi.",
          );
        setPwdError(errorMsg);
        return;
      }

      setPwdModalOpen(false);
      showToast(json.message || "Kata sandi berhasil diperbarui!");
    } catch {
      setPwdError("Terjadi kesalahan sistem saat menghubungi server.");
    } finally {
      setPwdLoading(false);
    }
  };

  return (
    <div className="page-content narrow">
      <div className="page-heading">
        <div>
          <span className="eyebrow">PREFERENSI</span>
          <h1>Pengaturan</h1>
          <p>Atur notifikasi dan keamanan akunmu.</p>
        </div>
      </div>

      {toast && (
        <div className="toast">
          <AlumniIcon name="check" size={17} /> {toast}
        </div>
      )}

      <section className="settings-card card">
        <h2>Notifikasi</h2>
        <p>Pilih informasi yang ingin kamu terima.</p>
        {preferencesError && (
          <div role="alert" style={{ color: "var(--red)" }}>
            <p>{preferencesError}</p>
            {!preferencesLoaded && (
              <button type="button" className="settings-action-btn" onClick={() => void loadPreferences()}>
                Coba lagi
              </button>
            )}
          </div>
        )}
        <div className="setting-row">
          <span>
            <b>Notifikasi email</b>
            <small>Informasi periode dan pembaruan tracer study.</small>
          </span>
          <button
            type="button"
            className={`toggle ${email ? "on" : ""}`}
            disabled={!preferencesLoaded || savingPreferences}
            aria-pressed={email}
            onClick={() => void savePreferences(!email, reminder)}
            aria-label="Notifikasi email"
          >
            <i />
          </button>
        </div>
        <div className="setting-row">
          <span>
            <b>Pengingat kuesioner</b>
            <small>Pengingat berkala sebelum batas pengisian.</small>
          </span>
          <button
            type="button"
            className={`toggle ${reminder ? "on" : ""}`}
            disabled={!preferencesLoaded || savingPreferences}
            aria-pressed={reminder}
            onClick={() => void savePreferences(email, !reminder)}
            aria-label="Pengingat kuesioner"
          >
            <i />
          </button>
        </div>
      </section>

      <section className="settings-card card">
        <h2>Keamanan akun</h2>
        <p>Jaga akunmu tetap aman dengan memperbarui kata sandi secara berkala.</p>
        <div className="setting-row">
          <span>
            <b>Kata sandi</b>
            <small>
              Akun: {alumni?.email_kontak || "Alumni FAST"}
            </small>
          </span>
          <button
            type="button"
            className="settings-action-btn"
            onClick={handleOpenPwdModal}
          >
            Ubah kata sandi
          </button>
        </div>
      </section>

      {/* Pop up Modal Ubah Password */}
      {pwdModalOpen && (
        <div
          className="pwd-modal-scrim"
          onClick={handleClosePwdModal}
          aria-modal="true"
          role="dialog"
        >
          <div
            className="pwd-modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pwd-modal-header">
              <div>
                <span className="eyebrow">KEAMANAN AKUN</span>
                <h3>Ubah Kata Sandi</h3>
                <p>Masukkan kata sandi lama dan tentukan kata sandi baru.</p>
              </div>
              <button
                type="button"
                className="pwd-modal-close"
                onClick={handleClosePwdModal}
                disabled={pwdLoading}
                aria-label="Tutup"
              >
                <AlumniIcon name="close" size={16} />
              </button>
            </div>

            <form onSubmit={handleSubmitPassword}>
              <div className="pwd-modal-body">
                {pwdError && <div className="pwd-error-msg">{pwdError}</div>}

                <div className="pwd-field">
                  <label htmlFor="old_pwd">Kata Sandi Saat Ini</label>
                  <input
                    id="old_pwd"
                    type="password"
                    placeholder="Masukkan kata sandi saat ini"
                    value={oldPassword}
                    onChange={(e) => setOldPassword(e.target.value)}
                    required
                    autoFocus
                  />
                </div>

                <div className="pwd-field">
                  <label htmlFor="new_pwd">Kata Sandi Baru</label>
                  <input
                    id="new_pwd"
                    type="password"
                    placeholder="Minimal 6 karakter"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                  />
                </div>

                <div className="pwd-field">
                  <label htmlFor="confirm_pwd">Konfirmasi Kata Sandi Baru</label>
                  <input
                    id="confirm_pwd"
                    type="password"
                    placeholder="Ulangi kata sandi baru"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="pwd-modal-footer">
                <button
                  type="button"
                  className="pwd-btn-cancel"
                  onClick={handleClosePwdModal}
                  disabled={pwdLoading}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="pwd-btn-submit"
                  disabled={pwdLoading}
                >
                  {pwdLoading ? "Menyimpan..." : "Simpan Kata Sandi"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
