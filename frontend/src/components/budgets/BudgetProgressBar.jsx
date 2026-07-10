import { formatCurrency } from '../../utils/format';

export default function BudgetProgressBar({ category, spent, limit }) {
  const pct = limit > 0 ? Math.min((spent / limit) * 100, 100) : 0;
  const ratio = limit > 0 ? spent / limit : 0;

  let color = 'var(--positive)';
  let state = 'On track';
  if (ratio >= 1) {
    color = 'var(--negative)';
    state = 'Over budget';
  } else if (ratio >= 0.85) {
    color = 'var(--accent)';
    state = 'Near limit';
  }

  return (
    <div className="mb-3">
      <div className="d-flex justify-content-between align-items-baseline mb-1">
        <span className="fw-semibold small">{category}</span>
        <span className="small text-muted">
          <span className="money">{formatCurrency(spent)}</span> / {formatCurrency(limit)}
        </span>
      </div>
      <div className="budget-bar">
        <div style={{ width: `${pct}%`, background: color }} />
      </div>
      <div className="small mt-1" style={{ color }}>{state}</div>
    </div>
  );
}
