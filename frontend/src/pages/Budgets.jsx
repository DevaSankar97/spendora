import { useEffect, useState, useCallback } from 'react';
import { toast } from 'react-toastify';
import { getBudgetStatus, setBudget, deleteBudget } from '../api/budgets';
import { getCategories } from '../api/expenses';
import BudgetProgressBar from '../components/budgets/BudgetProgressBar';
import Spinner from '../components/common/Spinner';
import EmptyState from '../components/common/EmptyState';
import ConfirmModal from '../components/common/ConfirmModal';
import Icon from '../components/common/Icon';
import { formatCurrency, SUPPORTED_CURRENCIES } from '../utils/format';
import { useAuth } from '../context/AuthContext';

export default function Budgets() {
  const { user } = useAuth();
  const currencySymbol = SUPPORTED_CURRENCIES.find((c) => c.code === (user?.currency || 'INR'))?.symbol || '₹';
  const [budgets, setBudgets] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ category: '', limit: '' });
  const [submitting, setSubmitting] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    getBudgetStatus()
      .then((res) => setBudgets(res.data?.data || res.data || []))
      .catch(() => setBudgets([]))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    getCategories().then((res) => setCategories(res.data?.data || res.data || [])).catch(() => setCategories([]));
    load();
  }, [load]);

  const overBudget = budgets.filter((b) => b.limit > 0 && b.spent / b.limit >= 1);

  const handleChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.category || !form.limit || Number(form.limit) <= 0) {
      toast.error('Choose a category and enter a limit greater than 0.');
      return;
    }
    setSubmitting(true);
    try {
      const now = new Date();
      const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      await setBudget({ category: form.category || null, monthlyLimit: Number(form.limit), month });
      toast.success('Budget saved.');
      setForm({ category: '', limit: '' });
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not save budget.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteBudget(pendingDelete.id || pendingDelete._id);
      toast.success('Budget removed.');
      setPendingDelete(null);
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not remove budget.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      {overBudget.length > 0 && (
        <div className="alert d-flex align-items-center gap-2 mb-4" style={{ background: 'var(--negative-soft)', color: 'var(--negative)', border: 'none' }}>
          <Icon name="alert" size={20} />
          <div>
            <strong>{overBudget.length}</strong> {overBudget.length === 1 ? 'category is' : 'categories are'} over budget this month:{' '}
            {overBudget.map((b) => b.category).join(', ')}.
          </div>
        </div>
      )}

      <div className="row g-4">
        <div className="col-lg-4">
          <div className="card">
            <div className="card-body">
              <h2 className="h6 display-font mb-3">Set a monthly budget</h2>
              <form onSubmit={handleSubmit}>
                <div className="mb-3">
                  <label htmlFor="category" className="form-label small fw-semibold">Category</label>
                  <select id="category" name="category" className="form-select" value={form.category} onChange={handleChange}>
                    <option value="">Select a category…</option>
                    {categories.map((c) => (
                      <option key={c.id || c._id || c} value={c._id || c.id || c}>{c.name || c}</option>
                    ))}
                  </select>
                </div>
                <div className="mb-3">
                  <label htmlFor="limit" className="form-label small fw-semibold">Monthly limit</label>
                  <div className="input-group">
                    <span className="input-group-text">{currencySymbol}</span>
                    <input
                      id="limit"
                      name="limit"
                      type="number"
                      min="0"
                      step="0.01"
                      className="form-control"
                      value={form.limit}
                      onChange={handleChange}
                      placeholder="0.00"
                    />
                  </div>
                </div>
                <button type="submit" className="btn btn-secondary w-100" disabled={submitting}>
                  {submitting ? 'Saving…' : 'Save budget'}
                </button>
              </form>
            </div>
          </div>
        </div>

        <div className="col-lg-8">
          <div className="card">
            <div className="card-body">
              <h2 className="h6 display-font mb-3">Category budgets</h2>
              {loading ? (
                <Spinner label="Loading budgets…" />
              ) : budgets.length === 0 ? (
                <EmptyState icon="budgets" title="No budgets yet" message="Set your first budget to start tracking progress." />
              ) : (
                budgets.map((b) => (
                  <div key={b.id || b._id} className="d-flex align-items-start gap-3">
                    <div className="flex-grow-1">
                      <BudgetProgressBar category={b.category} spent={b.spent} limit={b.limit} />
                    </div>
                    <button
                      type="button"
                      className="btn btn-sm btn-light text-danger mt-1"
                      onClick={() => setPendingDelete(b)}
                      aria-label={`Remove budget for ${b.category}`}
                    >
                      <Icon name="trash" size={15} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      <ConfirmModal
        show={!!pendingDelete}
        title="Remove this budget?"
        message={`This will remove the budget for "${pendingDelete?.category}". Spending history is not affected.`}
        onConfirm={handleDelete}
        onCancel={() => setPendingDelete(null)}
        loading={deleting}
      />
    </div>
  );
}
