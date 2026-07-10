export default function ConfirmModal({
  show,
  title = 'Are you sure?',
  message,
  confirmLabel = 'Delete',
  confirmVariant = 'danger',
  onConfirm,
  onCancel,
  loading = false,
}) {
  if (!show) return null;

  return (
    <>
      <div className="slide-over-backdrop" onClick={onCancel} />
      <div
        className="position-fixed top-50 start-50 translate-middle bg-white rounded-4 shadow-lg p-4"
        style={{ zIndex: 1042, width: '90%', maxWidth: 400 }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
      >
        <h5 id="confirm-modal-title" className="display-font mb-2">{title}</h5>
        <p className="text-muted mb-4">{message}</p>
        <div className="d-flex justify-content-end gap-2">
          <button type="button" className="btn btn-light" onClick={onCancel} disabled={loading}>
            Cancel
          </button>
          <button
            type="button"
            className={`btn btn-${confirmVariant}`}
            onClick={onConfirm}
            disabled={loading}
          >
            {loading ? 'Please wait…' : confirmLabel}
          </button>
        </div>
      </div>
    </>
  );
}
