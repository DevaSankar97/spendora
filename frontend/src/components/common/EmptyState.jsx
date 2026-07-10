import Icon from './Icon';

export default function EmptyState({ icon = 'expenses', title, message, action }) {
  return (
    <div className="text-center py-5">
      <div
        className="mx-auto mb-3 d-flex align-items-center justify-content-center bg-teal-soft rounded-circle"
        style={{ width: 56, height: 56, color: 'var(--teal)' }}
      >
        <Icon name={icon} size={26} />
      </div>
      <h5 className="display-font mb-1">{title}</h5>
      {message && <p className="text-muted mb-3">{message}</p>}
      {action}
    </div>
  );
}
