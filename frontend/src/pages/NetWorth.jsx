import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { getLoanSummary } from '../api/loans';
import { getBudgetStatus } from '../api/budgets';
import { formatCurrency } from '../utils/format';
import StatCard from '../components/common/StatCard';
import Icon from '../components/common/Icon';

const EMPTY_SUMMARY = { activeCount: 0, totalPending: 0, totalPendingPrincipal: 0, totalPendingInterest: 0, overdueCount: 0 };

export default function NetWorth() {
  const [given, setGiven] = useState(EMPTY_SUMMARY);
  const [taken, setTaken] = useState(EMPTY_SUMMARY);
  const [budgets, setBudgets] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([
      getLoanSummary({ direction: 'given' }),
      getLoanSummary({ direction: 'taken' }),
      getBudgetStatus(),
    ])
      .then(([givenRes, takenRes, budgetRes]) => {
        setGiven(givenRes.data?.data || EMPTY_SUMMARY);
        setTaken(takenRes.data?.data || EMPTY_SUMMARY);
        setBudgets(budgetRes.data?.data || []);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const assets = given.totalPending || 0;
  const liabilities = taken.totalPending || 0;
  const netPosition = assets - liabilities;

  const overBudget = budgets.filter((b) => b.isOverBudget);
  const totalOverspend = overBudget.reduce((sum, b) => sum + Math.max(b.spent - b.monthlyLimit, 0), 0);
  const totalBudgeted = budgets.reduce((sum, b) => sum + b.monthlyLimit, 0);
  const totalSpent = budgets.reduce((sum, b) => sum + b.spent, 0);

  if (loading) {
    return <div className="text-muted">Loading…</div>;
  }

  return (
    <div>
      <div className="card mb-4">
        <div className="card-body text-center py-5">
          <div className="text-muted small mb-2">Your net position (owed to you minus what you owe)</div>
          <div className={`display-5 display-font fw-bold money ${netPosition >= 0 ? 'text-positive' : 'text-negative'}`}>
            {netPosition >= 0 ? '+' : '-'}
            {formatCurrency(Math.abs(netPosition))}
          </div>
          <div className="text-muted small mt-2">
            {netPosition >= 0
              ? "You're a net lender — people owe you more than you owe others."
              : "You're a net borrower — you owe more than is owed to you."}
          </div>
        </div>
      </div>

      <div className="row g-3 mb-3">
        <div className="col-sm-6 col-lg-3">
          <StatCard
            label="Owed to you (active loans given)"
            value={<span className="money">{formatCurrency(assets)}</span>}
            icon="loans"
            tone="positive"
            sub={`${given.activeCount || 0} active${given.overdueCount ? `, ${given.overdueCount} overdue` : ''}`}
          />
        </div>
        <div className="col-sm-6 col-lg-3">
          <StatCard
            label="You owe (active loans taken)"
            value={<span className="money">{formatCurrency(liabilities)}</span>}
            icon="loans"
            tone="negative"
            sub={`${taken.activeCount || 0} active${taken.overdueCount ? `, ${taken.overdueCount} overdue` : ''}`}
          />
        </div>
        <div className="col-sm-6 col-lg-3">
          <StatCard
            label="This month's budgets"
            value={<span className="money">{formatCurrency(totalSpent)}</span>}
            icon="budgets"
            tone="teal"
            sub={`of ${formatCurrency(totalBudgeted)} planned`}
          />
        </div>
        <div className="col-sm-6 col-lg-3">
          <StatCard
            label="Over budget this month"
            value={<span className="money">{formatCurrency(totalOverspend)}</span>}
            icon="alert"
            tone={totalOverspend > 0 ? 'negative' : 'neutral'}
            sub={`${overBudget.length} categor${overBudget.length === 1 ? 'y' : 'ies'} over`}
          />
        </div>
      </div>

      <div className="row g-4">
        <div className="col-lg-6">
          <div className="card h-100">
            <div className="card-body">
              <div className="d-flex align-items-center justify-content-between mb-3">
                <h2 className="h6 display-font mb-0">Assets vs. liabilities</h2>
                <Link to="/loans" className="small">View loans</Link>
              </div>
              <div className="mb-3">
                <div className="d-flex justify-content-between small mb-1">
                  <span className="text-muted">Owed to you</span>
                  <span className="fw-semibold money">{formatCurrency(assets)}</span>
                </div>
                <div className="progress" style={{ height: 8 }}>
                  <div
                    className="progress-bar bg-success"
                    style={{ width: `${assets + liabilities > 0 ? (assets / (assets + liabilities)) * 100 : 0}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="d-flex justify-content-between small mb-1">
                  <span className="text-muted">You owe</span>
                  <span className="fw-semibold money">{formatCurrency(liabilities)}</span>
                </div>
                <div className="progress" style={{ height: 8 }}>
                  <div
                    className="progress-bar bg-danger"
                    style={{ width: `${assets + liabilities > 0 ? (liabilities / (assets + liabilities)) * 100 : 0}%` }}
                  />
                </div>
              </div>
              <div className="form-text mt-3">
                Only active loans count here — closed loans (fully repaid, either direction) don't affect your net position. This doesn't include cash, savings, or other assets/liabilities you haven't recorded in this app.
              </div>
            </div>
          </div>
        </div>

        <div className="col-lg-6">
          <div className="card h-100">
            <div className="card-body">
              <div className="d-flex align-items-center justify-content-between mb-3">
                <h2 className="h6 display-font mb-0">Budget health this month</h2>
                <Link to="/budgets" className="small">View budgets</Link>
              </div>
              {budgets.length === 0 ? (
                <div className="text-muted small">No budgets set for this month yet.</div>
              ) : (
                <div className="table-responsive">
                  <table className="table app-table align-middle table-sm">
                    <thead>
                      <tr>
                        <th>Category</th>
                        <th className="text-end">Spent</th>
                        <th className="text-end">Limit</th>
                      </tr>
                    </thead>
                    <tbody>
                      {budgets
                        .slice()
                        .sort((a, b) => b.percentUsed - a.percentUsed)
                        .map((b) => (
                          <tr key={b._id}>
                            <td className="small">
                              {b.category}
                              {b.isOverBudget && <Icon name="alert" size={14} className="text-negative ms-1" />}
                            </td>
                            <td className={`text-end money small ${b.isOverBudget ? 'text-negative fw-semibold' : ''}`}>{formatCurrency(b.spent)}</td>
                            <td className="text-end money small text-muted">{formatCurrency(b.monthlyLimit)}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
