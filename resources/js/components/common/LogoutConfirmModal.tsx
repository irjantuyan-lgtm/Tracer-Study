import { Button } from "./Button";
import { Icon } from "./Icon";
import { Modal } from "./Modal";

export function LogoutConfirmModal({
  onClose,
  onConfirm,
}: {
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal
      title="Konfirmasi Keluar"
      close={onClose}
      className="logout-confirm-modal"
      bodyClassName="logout-confirm-content"
      footer={
        <>
          <Button
            variant="secondary"
            className="logout-confirm-cancel"
            icon="close"
            onClick={onClose}
          >
            Batal
          </Button>
          <Button
            variant="primary"
            className="logout-confirm-submit"
            icon="logout"
            onClick={onConfirm}
          >
            Ya, Keluar
          </Button>
        </>
      }
    >
      <button
        type="button"
        className="logout-confirm-close"
        aria-label="Tutup konfirmasi keluar"
        onClick={onClose}
      >
        <Icon name="close" size={18} />
      </button>
      <div className="logout-confirm-icon">
        <Icon name="logout" size={56} />
        <span className="logout-confirm-rays" aria-hidden="true" />
      </div>
      <h2>Konfirmasi Keluar</h2>
      <p>Apakah Anda yakin ingin keluar dari akun?</p>
      <p className="logout-confirm-note">
        Anda akan diarahkan ke halaman login kembali.
      </p>
    </Modal>
  );
}
