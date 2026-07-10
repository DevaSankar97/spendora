export default function Spinner({ label = 'Loading…', full = false }) {
  return (
    <div className={`d-flex flex-column align-items-center justify-content-center gap-2 text-muted ${full ? 'py-5' : 'py-3'}`}>
      <div className="spinner-border" style={{ color: 'var(--teal)' }} role="status">
        <span className="visually-hidden">{label}</span>
      </div>
      <small>{label}</small>
    </div>
  );
}
