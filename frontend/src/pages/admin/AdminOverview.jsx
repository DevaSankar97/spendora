import { useEffect, useState } from 'react';
import { getAdminStats } from '../../api/admin';
import StatCard from '../../components/common/StatCard';
import Spinner from '../../components/common/Spinner';
import CategoryDoughnut from '../../components/dashboard/CategoryDoughnut';
import { formatCompactNumber } from '../../utils/format';

const EMPTY = {
  totalUsers: 0,
  totalExpenses: 0,
  momGrowthPct: 0,
  newUsersThisWeek: 0,
  topCategories: [],
};

export default function AdminOverview() {
  const [stats, setStats] = useState(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getAdminStats()
      .then((res) => {
        if (!active) return;
        setStats({ ...EMPTY, ...(res.data?.data || res.data || {}) });
      })
      .catch(() => active && setError('Could not load platform statistics.'))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, []);

  if (loading) return <Spinner full label="Loading platform stats…" />;

  return (
    <div>
      <div className="chip bg-accent-soft mb-4" style={{ color: 'var(--accent)' }}>
        Admin overview — platform-wide statistics
      </div>

      {error && <div className="alert alert-warning small mb-4">{error}</div>}

      <div className="row g-3 mb-4">
        <div className="col-sm-6 col-xl-3">
          <StatCard label="Total users" value={formatCompactNumber(stats.totalUsers)} icon="users" tone="teal" />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard label="Total expenses logged" value={formatCompactNumber(stats.totalExpenses)} icon="expenses" tone="neutral" />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard
            label="MoM growth"
            value={`${stats.momGrowthPct >= 0 ? '+' : ''}${stats.momGrowthPct}%`}
            icon="reports"
            tone={stats.momGrowthPct >= 0 ? 'positive' : 'negative'}
          />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard label="New users this week" value={formatCompactNumber(stats.newUsersThisWeek)} icon="profile" tone="accent" />
        </div>
      </div>

      <div className="card">
        <div className="card-body">
          <h2 className="h6 display-font mb-3">Top categories across all users</h2>
          <CategoryDoughnut data={stats.topCategories} />
        </div>
      </div>
    </div>
  );
}
