import Icon from './Icon';

export default function StatCard({ label, value, icon, tone = 'neutral', sub }) {
  const toneClass = {
    positive: 'bg-positive-soft text-positive',
    negative: 'bg-negative-soft text-negative',
    accent: 'bg-accent-soft',
    teal: 'bg-teal-soft',
    neutral: 'bg-light',
  }[tone];

  const iconColor = {
    positive: 'var(--positive)',
    negative: 'var(--negative)',
    accent: 'var(--accent)',
    teal: 'var(--teal)',
    neutral: 'var(--ink)',
  }[tone];

  return (
    <div className="card stat-card h-100">
      <div className="card-body d-flex align-items-start justify-content-between">
        <div>
          <div className="text-muted small mb-1">{label}</div>
          <div className="stat-figure fs-3">{value}</div>
          {sub && <div className="text-muted small mt-1">{sub}</div>}
        </div>
        {icon && (
          <div
            className={`rounded-3 d-flex align-items-center justify-content-center ${toneClass}`}
            style={{ width: 44, height: 44, color: iconColor }}
          >
            <Icon name={icon} size={22} />
          </div>
        )}
      </div>
    </div>
  );
}
