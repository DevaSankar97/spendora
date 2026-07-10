import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { getDashboardSummary } from '../api/reports';
import StatCard from '../components/common/StatCard';
import Spinner from '../components/common/Spinner';
import CategoryDoughnut from '../components/dashboard/CategoryDoughnut';
import TrendLine from '../components/dashboard/TrendLine';
import BudgetProgressBar from '../components/budgets/BudgetProgressBar';
import EmptyState from '../components/common/EmptyState';
import { formatCurrency } from '../utils/format';

const EMPTY_SUMMARY = {
  totalSpentThisMonth: 0,
  budgetRemaining: 0,
  topCategory: null,
  recentTransactions: [],
  categoryBreakdown: [],
  monthlyTrend: { labels: [], values: [] },
  budgets: [],
};

export default function Dashboard() {
  const [summary, setSummary] = useState(EMPTY_SUMMARY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    getDashboardSummary()
      .then((res) => {
        if (!active) return;
        const data = res.data?.data || res.data || {};
        setSummary({ ...EMPTY_SUMMARY, ...data });
        setError('');
      })
      .catch(() => {
        if (!active) return;
        setError('Could not load dashboard data. Showing empty state.');
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  if (loading) return <Spinner full label="Loading your dashboard…" />;

  return (
    <div>
      {error && (
        <div className="alert alert-warning small mb-4" role="alert">
          {error}
        </div>
      )}

      <div className="row g-3 mb-4">
        <div className="col-sm-6 col-xl-3">
          <StatCard
            label="Spent this month"
            value={<span className="money">{formatCurrency(summary.totalSpentThisMonth)}</span>}
            icon="expenses"
            tone="negative"
          />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard
            label="Budget remaining"
            value={<span className="money">{formatCurrency(summary.budgetRemaining)}</span>}
            icon="budgets"
            tone={summary.budgetRemaining >= 0 ? 'positive' : 'negative'}
          />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard
            label="Top category"
            value={summary.topCategory?.name || '—'}
            sub={summary.topCategory ? formatCurrency(summary.topCategory.amount) : null}
            icon="category"
            tone="teal"
          />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard
            label="Transactions this month"
            value={summary.recentTransactions?.length ?? 0}
            icon="reports"
            tone="accent"
          />
        </div>
      </div>

      <div className="row g-3 mb-4">
        <div className="col-lg-6">
          <div className="card h-100">
            <div className="card-body">
              <h2 className="h6 display-font mb-3">Spending by category</h2>
              <CategoryDoughnut data={summary.categoryBreakdown} />
            </div>
          </div>
        </div>
        <div className="col-lg-6">
          <div className="card h-100">
            <div className="card-body">
              <h2 className="h6 display-font mb-3">Last 6 months</h2>
              <TrendLine labels={summary.monthlyTrend.labels} values={summary.monthlyTrend.values} />
            </div>
          </div>
        </div>
      </div>

      <div className="row g-3">
        <div className="col-lg-6">
          <div className="card h-100">
            <div className="card-body">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h2 className="h6 display-font mb-0">Budget progress</h2>
                <Link to="/budgets" className="small">Manage</Link>
              </div>
              {summary.budgets?.length ? (
                summary.budgets.map((b) => (
                  <BudgetProgressBar key={b.category} category={b.category} spent={b.spent} limit={b.limit} />
                ))
              ) : (
                <EmptyState icon="budgets" title="No budgets set" message="Set a monthly budget per category to track progress." />
              )}
            </div>
          </div>
        </div>
        <div className="col-lg-6">
          <div className="card h-100">
            <div className="card-body">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h2 className="h6 display-font mb-0">Recent transactions</h2>
                <Link to="/expenses" className="small">View all</Link>
              </div>
              {summary.recentTransactions?.length ? (
                <ul className="list-unstyled mb-0">
                  {summary.recentTransactions.slice(0, 6).map((t) => (
                    <li key={t.id || t._id} className="d-flex justify-content-between align-items-center py-2 border-bottom">
                      <div>
                        <div className="fw-semibold small">{t.description || t.category}</div>
                        <div className="text-muted" style={{ fontSize: '.78rem' }}>
                          {t.category} • {t.date ? format(new Date(t.date), 'MMM d, yyyy') : ''}
                        </div>
                      </div>
                      <span className="money text-negative fw-semibold">-{formatCurrency(t.amount)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState
                  icon="expenses"
                  title="No transactions yet"
                  message="Add your first expense to see it here."
                  action={<Link to="/expenses" className="btn btn-secondary btn-sm">Add expense</Link>}
                />
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
