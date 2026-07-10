import { useEffect, useState, useCallback } from 'react';
import { toast } from 'react-toastify';
import { format } from 'date-fns';
import {
  getRecurring,
  createRecurring,
  deleteRecurring,
  generateDueRecurring,
} from '../api/recurring';
import { getCategories } from '../api/expenses';
import { getPaymentMethods } from '../api/paymentMethods';
import Spinner from '../components/common/Spinner';
import EmptyState from '../components/common/EmptyState';
import ConfirmModal from '../components/common/ConfirmModal';
import Icon from '../components/common/Icon';
import { formatCurrency, SUPPORTED_CURRENCIES } from '../utils/format';
import { useAuth } from '../context/AuthContext';

// Must match the backend's RecurringExpense.frequency enum exactly.
const FREQUENCIES = ['daily', 'weekly', 'monthly', 'yearly'];
const DEFAULT_FORM = { amount: '', category: '', description: '', frequency: 'monthly', startDate: '', paymentMethod: '' };

export default function Recurring() {
  const { user } = useAuth();
  const currencySymbol = SUPPORTED_CURRENCIES.find((c) => c.code === (user?.currency || 'INR'))?.symbol || '₹';
  const [rules, setRules] = useState([]);
  const [categories, setCategories] = useState([]);
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(DEFAULT_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    getRecurring()
      .then((res) => setRules(res.data?.data || res.data || []))
      .catch(() => setRules([]))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    getCategories().then((res) => setCategories(res.data?.data || res.data || [])).catch(() => setCategories([]));
    getPaymentMethods().then((res) => setPaymentMethods(res.data?.data || res.data || [])).catch(() => setPaymentMethods([]));
    load();
  }, [load]);

  const handleChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.amount || !form.category || !form.frequency || !form.startDate) {
      toast.error('Fill in amount, category, frequency, and next date.');
      return;
    }
    setSubmitting(true);
    try {
      await createRecurring({ ...form, amount: Number(form.amount) });
      toast.success('Recurring rule created.');
      setForm(DEFAULT_FORM);
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not create recurring rule.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const res = await generateDueRecurring();
      const count = res.data?.count ?? res.data?.data?.length ?? 0;
      toast.success(`Generated ${count} due expense${count === 1 ? '' : 's'}.`);
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not generate due expenses.');
    } finally {
      setGenerating(false);
    }
  };

  const handleDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteRecurring(pendingDelete.id || pendingDelete._id);
      toast.success('Recurring rule deleted.');
      setPendingDelete(null);
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not delete rule.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
        <p className="text-muted mb-0">Automate recurring bills and subscriptions so you never forget an entry.</p>
        <button type="button" className="btn btn-secondary d-flex align-items-center gap-2" onClick={handleGenerate} disabled={generating}>
          <Icon name="refresh" size={17} />
          {generating ? 'Generating…' : 'Generate due now'}
        </button>
      </div>

      <div className="row g-4">
        <div className="col-lg-4">
          <div className="card">
            <div className="card-body">
              <h2 className="h6 display-font mb-3">New recurring rule</h2>
              <form onSubmit={handleSubmit}>
                <div className="mb-3">
                  <label htmlFor="amount" className="form-label small fw-semibold">Amount</label>
                  <div className="input-group">
                    <span className="input-group-text">{currencySymbol}</span>
                    <input id="amount" name="amount" type="number" min="0" step="0.01" className="form-control" value={form.amount} onChange={handleChange} placeholder="0.00" />
                  </div>
                </div>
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
                  <label htmlFor="description" className="form-label small fw-semibold">Description</label>
                  <input id="description" name="description" type="text" className="form-control" value={form.description} onChange={handleChange} placeholder="e.g. Netflix subscription" />
                </div>
                <div className="mb-3">
                  <label htmlFor="frequency" className="form-label small fw-semibold">Frequency</label>
                  <select id="frequency" name="frequency" className="form-select" value={form.frequency} onChange={handleChange}>
                    {FREQUENCIES.map((f) => <option key={f} value={f}>{f.charAt(0).toUpperCase() + f.slice(1)}</option>)}
                  </select>
                </div>
                <div className="mb-3">
                  <label htmlFor="startDate" className="form-label small fw-semibold">Next due date</label>
                  <input id="startDate" name="startDate" type="date" className="form-control" value={form.startDate} onChange={handleChange} />
                </div>
                <div className="mb-3">
                  <label htmlFor="paymentMethod" className="form-label small fw-semibold">Payment method <span className="text-muted fw-normal">(optional)</span></label>
                  <select id="paymentMethod" name="paymentMethod" className="form-select" value={form.paymentMethod} onChange={handleChange}>
                    <option value="">Select a payment method…</option>
                    {paymentMethods.map((pm) => (
                      <option key={pm.id || pm._id} value={pm._id || pm.id}>{pm.name}</option>
                    ))}
                  </select>
                </div>
                <button type="submit" className="btn btn-secondary w-100" disabled={submitting}>
                  {submitting ? 'Creating…' : 'Create rule'}
                </button>
              </form>
            </div>
          </div>
        </div>

        <div className="col-lg-8">
          <div className="card">
            <div className="card-body">
              <h2 className="h6 display-font mb-3">Active rules</h2>
              {loading ? (
                <Spinner label="Loading recurring rules…" />
              ) : rules.length === 0 ? (
                <EmptyState icon="recurring" title="No recurring rules" message="Add a rule for bills that repeat, like rent or subscriptions." />
              ) : (
                <div className="table-responsive">
                  <table className="table app-table align-middle">
                    <thead>
                      <tr>
                        <th>Description</th>
                        <th>Category</th>
                        <th>Payment</th>
                        <th>Frequency</th>
                        <th>Next due</th>
                        <th className="text-end">Amount</th>
                        <th className="text-end">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rules.map((r) => (
                        <tr key={r.id || r._id}>
                          <td>{r.description || <span className="text-muted">—</span>}</td>
                          <td><span className="chip bg-light">{r.category?.name || '—'}</span></td>
                          <td className="text-muted small">{r.paymentMethod?.name || '—'}</td>
                          <td>{r.frequency ? r.frequency.charAt(0).toUpperCase() + r.frequency.slice(1) : '—'}</td>
                          <td>{r.nextRunDate ? format(new Date(r.nextRunDate), 'MMM d, yyyy') : '—'}</td>
                          <td className="text-end money fw-semibold">{formatCurrency(r.amount)}</td>
                          <td className="text-end">
                            <button type="button" className="btn btn-sm btn-light text-danger" onClick={() => setPendingDelete(r)} aria-label="Delete rule">
                              <Icon name="trash" size={16} />
                            </button>
                          </td>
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

      <ConfirmModal
        show={!!pendingDelete}
        title="Delete this recurring rule?"
        message={`"${pendingDelete?.description || pendingDelete?.category?.name || 'This rule'}" will no longer generate expenses automatically.`}
        onConfirm={handleDelete}
        onCancel={() => setPendingDelete(null)}
        loading={deleting}
      />
    </div>
  );
}
