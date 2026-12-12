import { useEffect, useState } from "react";
import { Button } from "./Button";

export function ConfirmDeleteModal({
  itemName,
  itemType = "Data",
  onClose,
  onConfirm,
}: {
  itemName: string;
  itemType?: string;
  onClose: () => void;
  onConfirm: () => Promise<boolean>;
}) {
  const [deleting, setDeleting] = useState(false);

  const close = () => {
    if (!deleting) onClose();
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  });

  const confirm = async () => {
    setDeleting(true);
    try {
      const deleted = await onConfirm();
      if (deleted) onClose();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className="modal-backdrop confirm-delete-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <section
        className="confirm-delete-modal"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-delete-title"
        aria-describedby="confirm-delete-description"
      >
        <div className="confirm-delete-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M12 3 2.8 19a1.4 1.4 0 0 0 1.2 2.1h16a1.4 1.4 0 0 0 1.2-2.1L12 3Z" />
            <path d="M12 9v5m0 3h.01" />
          </svg>
        </div>
        <h2 id="confirm-delete-title">Hapus Data?</h2>
        <p id="confirm-delete-description">
          {itemType} {itemName} akan dihapus permanen dan tidak dapat dikembalikan.
        </p>
        <div className="confirm-delete-actions">
          <Button variant="secondary" disabled={deleting} onClick={close}>
            Batal
          </Button>
          <Button variant="danger" disabled={deleting} onClick={() => void confirm()}>
            {deleting ? "Menghapus..." : "Ya, Hapus"}
          </Button>
        </div>
      </section>
    </div>
  );
}
