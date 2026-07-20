import { useEffect, useState, useCallback } from 'react';
import { toast } from 'react-toastify';
import { format } from 'date-fns';
import {
  getExpenses,
  createExpense,
  updateExpense,
  deleteExpense,
  getCategories,
} from '../api/expenses';
import { getPaymentMethods } from '../api/paymentMethods';
import ExpenseForm from '../components/expenses/ExpenseForm';
import ConfirmModal from '../components/common/ConfirmModal';
import Spinner from '../components/common/Spinner';
import EmptyState from '../components/common/EmptyState';
import Icon from '../components/common/Icon';
import { formatCurrency } from '../utils/format';

export default function Expenses() {
  const [expenses, setExpenses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [filters, setFilters] = useState({ category: '', from: '', to: '', search: '' });
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // The list below is paginated (10 per page) by the backend, so the
  // on-screen `expenses` array is only ever ONE page's worth. The total
  // therefore has to come from the server (which sums every matching
  // expense, not just the page shown) rather than being computed by
  // summing `expenses` client-side - otherwise it would silently only
  // reflect whichever page happened to be loaded.
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [totalAmount, setTotalAmount] = useState(0);

  const loadExpenses = useCallback(() => {
    setLoading(true);
    const params = { page };
    if (filters.category) params.category = filters.category;
    if (filters.from) params.dateFrom = filters.from;
    if (filters.to) params.dateTo = filters.to;
    if (filters.search) params.search = filters.search;

    getExpenses(params)
      .then((res) => {
        const body = res.data || {};
        const data = body.data || [];
        setExpenses(Array.isArray(data) ? data : []);
        setTotalPages(body.totalPages || 1);
        setTotalCount(body.totalCount || 0);
        setTotalAmount(body.totalAmount || 0);
        setError('');
      })
      .catch(() => setError('Could not load expenses.'))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.category, filters.from, filters.to, filters.search, page]);

  useEffect(() => {
    getCategories()
      .then((res) => setCategories(res.data?.data || res.data || []))
      .catch(() => setCategories([]));
    getPaymentMethods()
      .then((res) => setPaymentMethods(res.data?.data || res.data || []))
      .catch(() => setPaymentMethods([]));
  }, []);

  useEffect(() => {
    loadExpenses();
  }, [loadExpenses]);

  const handleFilterChange = (e) => {
    setFilters((f) => ({ ...f, [e.target.name]: e.target.value }));
    setPage(1); // a changed filter invalidates whatever page we were on
  };

  const openAdd = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (expense) => {
    setEditing(expense);
    setFormOpen(true);
  };

  const handleSubmit = async (payload) => {
    setSubmitting(true);
    try {
      if (editing) {
        await updateExpense(editing.id || editing._id, payload);
        toast.success('Expense updated.');
      } else {
        await createExpense(payload);
        toast.success('Expense added.');
      }
      setFormOpen(false);
      loadExpenses();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not save expense.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteExpense(pendingDelete.id || pendingDelete._id);
      toast.success('Expense deleted.');
      setPendingDelete(null);
      loadExpenses();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not delete expense.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <div className="d-flex flex-wrap gap-3 justify-content-between align-items-center mb-4">
        <div>
          <p className="text-muted mb-0 small">Total (matching filters)</p>
          <span className="money fs-4 fw-semibold">{formatCurrency(totalAmount)}</span>
          {totalCount > 0 && <div className="text-muted small">across {totalCount} expense{totalCount === 1 ? '' : 's'}</div>}
        </div>
        <button type="button" className="btn btn-secondary d-flex align-items-center gap-2" onClick={openAdd}>
          <Icon name="plus" size={18} />
          Add expense
        </button>
      </div>

      <div className="card mb-4">
        <div className="card-body">
          <div className="row g-3 align-items-end">
            <div className="col-md-3">
              <label htmlFor="search" className="form-label small fw-semibold">Search</label>
              <div className="input-group">
                <span className="input-group-text"><Icon name="search" size={16} /></span>
                <input
                  id="search"
                  name="search"
                  type="text"
                  className="form-control"
                  placeholder="Description…"
                  value={filters.search}
                  onChange={handleFilterChange}
                />
              </div>
            </div>
            <div className="col-md-3">
              <label htmlFor="category" className="form-label small fw-semibold">Category</label>
              <select id="category" name="category" className="form-select" value={filters.category} onChange={handleFilterChange}>
                <option value="">All categories</option>
                {categories.map((c) => (
                  <option key={c.id || c._id || c} value={c._id || c.id || c}>{c.name || c}</option>
                ))}
              </select>
            </div>
            <div className="col-md-3">
              <label htmlFor="from" className="form-label small fw-semibold">From</label>
              <input id="from" name="from" type="date" className="form-control" value={filters.from} onChange={handleFilterChange} />
            </div>
            <div className="col-md-3">
              <label htmlFor="to" className="form-label small fw-semibold">To</label>
              <input id="to" name="to" type="date" className="form-control" value={filters.to} onChange={handleFilterChange} />
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-body">
          {error && <div className="alert alert-warning small">{error}</div>}
          {loading ? (
            <Spinner label="Loading expenses…" />
          ) : expenses.length === 0 ? (
            <EmptyState
              icon="expenses"
              title="No expenses found"
              message="Try adjusting your filters or add a new expense."
              action={<button type="button" className="btn btn-secondary btn-sm" onClick={openAdd}>Add expense</button>}
            />
          ) : (
            <div className="table-responsive">
              <table className="table app-table align-middle">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Description</th>
                    <th>Category</th>
                    <th>Payment</th>
                    <th className="text-end">Amount</th>
                    <th className="text-end">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {expenses.map((e) => (
                    <tr key={e.id || e._id}>
                      <td>{e.date ? format(new Date(e.date), 'MMM d, yyyy') : '—'}</td>
                      <td>
                        {e.description || <span className="text-muted">No description</span>}
                        {e.tags?.length > 0 && (
                          <div className="mt-1">
                            {e.tags.map((t) => (
                              <span key={t} className="chip bg-teal-soft text-teal me-1" style={{ color: 'var(--teal)' }}>{t}</span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td><span className="chip bg-light">{e.category?.name || '—'}</span></td>
                      <td className="text-muted small">{e.paymentMethod?.name || '—'}</td>
                      <td className="text-end money text-negative fw-semibold">-{formatCurrency(e.amount)}</td>
                      <td className="text-end">
                        <button type="button" className="btn btn-sm btn-light me-1" onClick={() => openEdit(e)} aria-label="Edit">
                          <Icon name="edit" size={16} />
                        </button>
                        <button type="button" className="btn btn-sm btn-light text-danger" onClick={() => setPendingDelete(e)} aria-label="Delete">
                          <Icon name="trash" size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {!loading && totalPages > 1 && (
            <div className="d-flex justify-content-between align-items-center mt-3">
              <span className="text-muted small">Page {page} of {totalPages}</span>
              <div className="d-flex gap-2">
                <button type="button" className="btn btn-sm btn-light" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  Previous
                </button>
                <button type="button" className="btn btn-sm btn-light" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <ExpenseForm
        show={formOpen}
        onClose={() => setFormOpen(false)}
        onSubmit={handleSubmit}
        categories={categories}
        paymentMethods={paymentMethods}
        initialData={editing}
        submitting={submitting}
      />

      <ConfirmModal
        show={!!pendingDelete}
        title="Delete this expense?"
        message={`This will permanently remove "${pendingDelete?.description || pendingDelete?.category?.name || 'this expense'}" from your records.`}
        onConfirm={handleDelete}
        onCancel={() => setPendingDelete(null)}
        loading={deleting}
      />
    </div>
  );
}
