import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { format } from 'date-fns';
import { getSplitExpenses, getSplitExpenseSummary, createSplitExpense, updateSplitExpense, deleteSplitExpense } from '../api/splitExpenses';
import SplitExpenseForm from '../components/splitExpenses/SplitExpenseForm';
import StatCard from '../components/common/StatCard';
import Spinner from '../components/common/Spinner';
import EmptyState from '../components/common/EmptyState';
import ConfirmModal from '../components/common/ConfirmModal';
import Icon from '../components/common/Icon';
import { formatCurrency } from '../utils/format';

const EMPTY_SUMMARY = { openCount: 0, settledCount: 0, totalOwedToYou: 0 };

export default function SplitExpenses() {
  const navigate = useNavigate();
  const [expenses, setExpenses] = useState([]);
  const [summary, setSummary] = useState(EMPTY_SUMMARY);
  const [statusFilter, setStatusFilter] = useState('open');
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    const params = {};
    if (statusFilter) params.status = statusFilter;
    Promise.all([getSplitExpenses(params), getSplitExpenseSummary()])
      .then(([expensesRes, summaryRes]) => {
        setExpenses(expensesRes.data?.data || expensesRes.data || []);
        setSummary({ ...EMPTY_SUMMARY, ...(summaryRes.data?.data || summaryRes.data || {}) });
      })
      .catch(() => setExpenses([]))
      .finally(() => setLoading(false));
  }, [statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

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
        await updateSplitExpense(editing.id || editing._id, payload);
        toast.success('Split expense updated.');
      } else {
        await createSplitExpense(payload);
        toast.success('Split expense added.');
      }
      setFormOpen(false);
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not save split expense.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteSplitExpense(pendingDelete.id || pendingDelete._id);
      toast.success('Split expense deleted.');
      setPendingDelete(null);
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not delete split expense.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <div className="row g-3 mb-4">
        <div className="col-sm-4">
          <StatCard label="Owed to you" value={<span className="money">{formatCurrency(summary.totalOwedToYou)}</span>} icon="users" tone="negative" />
        </div>
        <div className="col-sm-4">
          <StatCard label="Open" value={summary.openCount} icon="loans" tone="accent" />
        </div>
        <div className="col-sm-4">
          <StatCard label="Settled" value={summary.settledCount} icon="check" tone="positive" />
        </div>
      </div>

      <div className="d-flex flex-wrap gap-3 justify-content-between align-items-center mb-4">
        <div className="btn-group" role="group" aria-label="Filter by status">
          {['open', 'settled', ''].map((s) => (
            <button
              key={s || 'all'}
              type="button"
              className={`btn btn-sm ${statusFilter === s ? 'btn-secondary' : 'btn-light'}`}
              onClick={() => setStatusFilter(s)}
            >
              {s === '' ? 'All' : s.charAt(0).toUpperCase() + s.slice(1)}
            </button>
          ))}
        </div>
        <button type="button" className="btn btn-secondary d-flex align-items-center gap-2" onClick={openAdd}>
          <Icon name="plus" size={18} />
          Add split expense
        </button>
      </div>

      <div className="card">
        <div className="card-body">
          {loading ? (
            <Spinner label="Loading split expenses…" />
          ) : expenses.length === 0 ? (
            <EmptyState
              icon="users"
              title="No split expenses recorded"
              message="Track one-off shared costs with friends - a dinner bill, a trip, anything you fronted that others owe their share of."
              action={<button type="button" className="btn btn-secondary btn-sm" onClick={openAdd}>Add split expense</button>}
            />
          ) : (
            <div className="table-responsive">
              <table className="table app-table align-middle">
                <thead>
                  <tr>
                    <th>Description</th>
                    <th>Date</th>
                    <th>Participants</th>
                    <th className="text-end">Total</th>
                    <th className="text-end">Pending</th>
                    <th>Status</th>
                    <th className="text-end">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {expenses.map((expense) => (
                    <tr key={expense.id || expense._id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/split-expenses/${expense.id || expense._id}`)}>
                      <td className="fw-semibold small">{expense.description}</td>
                      <td className="text-muted small">{expense.date ? format(new Date(expense.date), 'MMM d, yyyy') : '—'}</td>
                      <td className="text-muted small">{expense.participants?.length || 0} people</td>
                      <td className="text-end money small">{formatCurrency(expense.totalAmount)}</td>
                      <td className="text-end money fw-semibold" style={{ color: expense.totalPending > 0 ? 'var(--negative)' : 'var(--positive)' }}>
                        {formatCurrency(expense.totalPending)}
                      </td>
                      <td>
                        <span className={`chip ${expense.status === 'settled' ? 'bg-positive-soft text-positive' : 'bg-accent-soft'}`}>
                          {expense.status === 'settled' ? 'Settled' : 'Open'}
                        </span>
                      </td>
                      <td className="text-end" onClick={(e) => e.stopPropagation()}>
                        <button type="button" className="btn btn-sm btn-light me-1" onClick={() => openEdit(expense)} aria-label="Edit">
                          <Icon name="edit" size={16} />
                        </button>
                        <button type="button" className="btn btn-sm btn-light text-danger" onClick={() => setPendingDelete(expense)} aria-label="Delete">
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

      <SplitExpenseForm show={formOpen} onClose={() => setFormOpen(false)} onSubmit={handleSubmit} initialData={editing} submitting={submitting} />

      <ConfirmModal
        show={!!pendingDelete}
        title="Delete this split expense?"
        message={`This will permanently remove "${pendingDelete?.description}" and its full payment history.`}
        onConfirm={handleDelete}
        onCancel={() => setPendingDelete(null)}
        loading={deleting}
      />
    </div>
  );
}
