import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { getCategories, createCategory } from '../api/expenses';
import { setBudget } from '../api/budgets';
import { SUPPORTED_CURRENCIES, formatCurrency } from '../utils/format';
import { useAuth } from '../context/AuthContext';
import Icon from '../components/common/Icon';

// A reasonable common-category starting split for a monthly salary, based
// on how personal-finance guides typically break down household spending.
// Percentages sum to 100 - editable below, since everyone's situation is
// different (e.g. someone with no commute needs less for Transportation).
const DEFAULT_CATEGORIES = [
  { name: 'Housing / Rent', percent: 30 },
  { name: 'Food & Groceries', percent: 15 },
  { name: 'Transportation', percent: 10 },
  { name: 'Utilities', percent: 8 },
  { name: 'Loan / EMI repayments', percent: 10 },
  { name: 'Savings & Investments', percent: 20 },
  { name: 'Entertainment', percent: 4 },
  { name: 'Miscellaneous', percent: 3 },
];

const currentMonthStr = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

export default function ExpensePlanner() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const currencySymbol = SUPPORTED_CURRENCIES.find((c) => c.code === (user?.currency || 'INR'))?.symbol || '₹';

  const [salary, setSalary] = useState('');
  const [rows, setRows] = useState(DEFAULT_CATEGORIES);
  const [creating, setCreating] = useState(false);

  const totalPercent = rows.reduce((sum, r) => sum + Number(r.percent || 0), 0);
  const salaryNum = Number(salary || 0);

  const amounts = useMemo(
    () => rows.map((r) => ({ ...r, amount: Math.round((salaryNum * Number(r.percent || 0)) / 100) })),
    [rows, salaryNum]
  );

  const totalAllocated = amounts.reduce((sum, r) => sum + r.amount, 0);
  const leftover = salaryNum - totalAllocated;

  const handlePercentChange = (index, value) => {
    setRows((r) => r.map((row, i) => (i === index ? { ...row, percent: value } : row)));
  };

  const resetDefaults = () => setRows(DEFAULT_CATEGORIES);

  const handleCreateBudgets = async () => {
    if (salaryNum <= 0) {
      toast.error('Enter your monthly salary first.');
      return;
    }
    setCreating(true);
    let created = 0;
    let skipped = 0;
    let failed = 0;
    try {
      const existingRes = await getCategories();
      const existing = existingRes.data?.data || existingRes.data || [];
      const month = currentMonthStr();

      for (const row of amounts) {
        if (row.amount <= 0) continue;
        // eslint-disable-next-line no-await-in-loop
        try {
          let category = existing.find((c) => c.name.toLowerCase() === row.name.toLowerCase());
          if (!category) {
            // eslint-disable-next-line no-await-in-loop
            const createRes = await createCategory({ name: row.name });
            category = createRes.data?.data || createRes.data;
            existing.push(category);
          }
          // eslint-disable-next-line no-await-in-loop
          await setBudget({ category: category.id || category._id, monthlyLimit: row.amount, month });
          created += 1;
        } catch (err) {
          if (err?.response?.status === 400 && /already exists/i.test(err?.response?.data?.message || '')) {
            skipped += 1;
          } else {
            failed += 1;
          }
        }
      }

      if (created > 0) toast.success(`Created ${created} budget${created === 1 ? '' : 's'} for ${month}.`);
      if (skipped > 0) toast.info(`Skipped ${skipped} - already had a budget this month.`);
      if (failed > 0) toast.error(`${failed} budget${failed === 1 ? '' : 's'} could not be created.`);
      if (created > 0) navigate('/budgets');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not create budgets.');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div>
      <div className="row g-4">
        <div className="col-lg-5">
          <div className="card">
            <div className="card-body">
              <h2 className="h6 display-font mb-3">Your monthly salary</h2>
              <div className="input-group mb-2">
                <span className="input-group-text">{currencySymbol}</span>
                <input
                  type="number"
                  min="0"
                  className="form-control"
                  value={salary}
                  onChange={(e) => setSalary(e.target.value)}
                  placeholder="0.00"
                  autoFocus
                />
              </div>
              <div className="form-text">
                A common-category breakdown of where this typically goes. Adjust the percentages below to match your own situation - they don't have to add up to exactly 100%.
              </div>
            </div>
          </div>

          <div className="card mt-4">
            <div className="card-body">
              <div className="d-flex justify-content-between small mb-2">
                <span className="text-muted">Allocated</span>
                <span className="fw-semibold money">{formatCurrency(totalAllocated)}</span>
              </div>
              <div className="d-flex justify-content-between small mb-2">
                <span className="text-muted">{leftover >= 0 ? 'Left unallocated' : 'Over budget by'}</span>
                <span className={`fw-semibold money ${leftover < 0 ? 'text-negative' : ''}`}>{formatCurrency(Math.abs(leftover))}</span>
              </div>
              <div className="d-flex justify-content-between small">
                <span className="text-muted">Total percentage</span>
                <span className={`fw-semibold ${Math.round(totalPercent) !== 100 ? 'text-negative' : ''}`}>{Math.round(totalPercent * 100) / 100}%</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-secondary w-100 mt-4 d-flex align-items-center justify-content-center gap-2"
            onClick={handleCreateBudgets}
            disabled={creating || salaryNum <= 0}
          >
            <Icon name="plus" size={16} />
            {creating ? 'Creating…' : 'Create these as budgets for this month'}
          </button>
          <button type="button" className="btn btn-light w-100 mt-2" onClick={resetDefaults}>
            Reset to suggested split
          </button>
        </div>

        <div className="col-lg-7">
          <div className="card">
            <div className="card-body">
              <h2 className="h6 display-font mb-3">Suggested breakdown</h2>
              <div className="table-responsive">
                <table className="table app-table align-middle">
                  <thead>
                    <tr>
                      <th>Category</th>
                      <th style={{ width: 120 }}>Percent</th>
                      <th className="text-end">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {amounts.map((row, index) => (
                      <tr key={row.name}>
                        <td className="small">{row.name}</td>
                        <td>
                          <div className="input-group input-group-sm">
                            <input
                              type="number"
                              min="0"
                              max="100"
                              className="form-control"
                              value={row.percent}
                              onChange={(e) => handlePercentChange(index, e.target.value)}
                            />
                            <span className="input-group-text">%</span>
                          </div>
                        </td>
                        <td className="text-end money fw-semibold">{formatCurrency(row.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="form-text mt-2">
                "Create these as budgets" adds one budget per category above for the current month - matching categories you already have are reused, missing ones are created for you.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
