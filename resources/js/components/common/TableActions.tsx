import { Icon } from "./Icon";

export function TableActions({
  onDetail,
  onEdit,
  onDelete,
  deleteDisabled = false,
  deleteTitle = "Hapus",
  deleteAriaLabel = "Hapus data",
}: {
  onDetail?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  deleteDisabled?: boolean;
  deleteTitle?: string;
  deleteAriaLabel?: string;
}) {
  return (
    <div className="table-actions">
      {onDetail && (
        <button type="button" className="table-action-detail" title="Detail" onClick={onDetail}>
          Detail
        </button>
      )}
      {onEdit && (
        <button type="button" className="edit-action" title="Ubah" aria-label="Ubah data" onClick={onEdit}>
          <Icon name="edit" size={20} />
        </button>
      )}
      {(onDelete || deleteDisabled) && (
        <button
          type="button"
          className="text-red-600 hover:bg-red-50 delete-action"
          title={deleteTitle}
          aria-label={deleteAriaLabel}
          disabled={deleteDisabled}
          onClick={onDelete}
        >
          <Icon name="trash" size={20} />
        </button>
      )}
    </div>
  );
}
