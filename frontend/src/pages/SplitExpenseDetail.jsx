import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { format } from 'date-fns';
import {
  getSplitExpense,
  updateSplitExpense,
  deleteSplitExpense,
  createSplitExpensePayment,
  deleteSplitExpensePayment,
} from '../api/splitExpenses';
import SplitExpenseForm from '../components/splitExpenses/SplitExpenseForm';
import RecordSplitPaymentModal from '../components/splitExpenses/RecordSplitPaymentModal';
import StatCard from '../components/common/StatCard';
import Spinner from '../components/common/Spinner';
import EmptyState from '../components/common/EmptyState';
import ConfirmModal from '../components/common/ConfirmModal';
import Icon from '../components/common/Icon';
import { formatCurrency } from '../utils/format';

export default function SplitExpenseDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [expense, setExpense] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [payParticipantId, setPayParticipantId] = useState(null);
  const [savingPayment, setSavingPayment] = useState(false);
  const [pendingDeleteExpense, setPendingDeleteExpense] = useState(false);
  const [pendingDeletePayment, setPendingDeletePayment] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    getSplitExpense(id)
      .then((res) => setExpense(res.data?.data || res.data || null))
      .catch(() => setExpense(null))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleEditSubmit = async (payload) => {
    setSavingEdit(true);
    try {
      await updateSplitExpense(id, payload);
      toast.success('Split expense updated.');
      setEditOpen(false);
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not update split expense.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteExpense = async () => {
    setDeleting(true);
    try {
      await deleteSplitExpense(id);
      toast.success('Split expense deleted.');
      navigate('/split-expenses');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not delete split expense.');
      setDeleting(false);
    }
  };

  const openPayment = (participantId) => {
    setPayParticipantId(participantId);
    setPayOpen(true);
  };

  const handleRecordPayment = async (payload) => {
    setSavingPayment(true);
    try {
      await createSplitExpensePayment(id, payload);
      toast.success('Payment recorded.');
      setPayOpen(false);
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not record payment.');
    } finally {
      setSavingPayment(false);
    }
  };

  const handleDeletePayment = async () => {
    if (!pendingDeletePayment) return;
    setDeleting(true);
    try {
      await deleteSplitExpensePayment(id, pendingDeletePayment.id || pendingDeletePayment._id);
      toast.success('Payment removed.');
      setPendingDeletePayment(null);
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not remove payment.');
    } finally {
      setDeleting(false);
    }
  };

  if (loading) return <Spinner full label="Loading split expense…" />;

  if (!expense) {
    return (
      <EmptyState
        icon="users"
        title="Split expense not found"
        message="It may have been deleted, or you don't have access to it."
        action={<Link to="/split-expenses" className="btn btn-secondary btn-sm">Back to Split Expenses</Link>}
      />
    );
  }

  const findParticipantName = (participantId) =>
    expense.participants?.find((p) => (p._id || p.id) === participantId)?.name || 'Unknown';

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-4">
        <div>
          <Link to="/split-expenses" className="small d-inline-flex align-items-center gap-1 mb-2 text-muted">
            ← Back to Split Expenses
          </Link>
          <h2 className="h4 display-font mb-1">{expense.description}</h2>
          <div className="text-muted small">{expense.date ? format(new Date(expense.date), 'MMM d, yyyy') : '—'} · {expense.participants?.length || 0} participants</div>
          <div className="mt-2">
            <span className={`chip ${expense.status === 'settled' ? 'bg-positive-soft text-positive' : 'bg-accent-soft'}`}>
              {expense.status === 'settled' ? 'Settled' : 'Open'}
            </span>
          </div>
        </div>
        <div className="d-flex gap-2">
          <button type="button" className="btn btn-secondary d-flex align-items-center gap-2" onClick={() => openPayment(null)}>
            <Icon name="plus" size={16} /> Record payment
          </button>
          <button type="button" className="btn btn-light" onClick={() => setEditOpen(true)}>Edit</button>
          <button type="button" className="btn btn-light text-danger" onClick={() => setPendingDeleteExpense(true)} aria-label="Delete split expense">
            <Icon name="trash" size={16} />
          </button>
        </div>
      </div>

      <div className="row g-3 mb-4">
        <div className="col-sm-6 col-lg-3">
          <StatCard label="Total amount" value={<span className="money">{formatCurrency(expense.totalAmount)}</span>} icon="users" tone="teal" />
        </div>
        <div className="col-sm-6 col-lg-3">
          <StatCard label="Owed to you" value={<span className="money">{formatCurrency(expense.totalPending)}</span>} icon="loans" tone={expense.totalPending > 0 ? 'negative' : 'positive'} />
        </div>
        <div className="col-sm-6 col-lg-3">
          <StatCard label="Received so far" value={<span className="money">{formatCurrency(expense.totalPaid)}</span>} icon="check" tone="positive" />
        </div>
        <div className="col-sm-6 col-lg-3">
          <StatCard label="Split type" value={expense.splitType === 'custom' ? 'Custom' : 'Equal'} icon="category" tone="accent" />
        </div>
      </div>

      <div className="card mb-4">
        <div className="card-body">
          <h3 className="h6 display-font mb-3">Participants</h3>
          <div className="table-responsive">
            <table className="table app-table align-middle">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Contact</th>
                  <th className="text-end">Share</th>
                  <th className="text-end">Paid</th>
                  <th className="text-end">Pending</th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {expense.participants?.map((p) => (
                  <tr key={p._id || p.id}>
                    <td className="fw-semibold small">{p.name}</td>
                    <td className="text-muted small">{p.contact || '—'}</td>
                    <td className="text-end money small">{formatCurrency(p.shareAmount)}</td>
                    <td className="text-end money small text-positive">{formatCurrency(p.totalPaid)}</td>
                    <td className="text-end money fw-semibold" style={{ color: p.pending > 0 ? 'var(--negative)' : 'var(--positive)' }}>
                      {formatCurrency(p.pending)}
                    </td>
                    <td className="text-end">
                      {p.pending > 0 && (
                        <button type="button" className="btn btn-sm btn-light" onClick={() => openPayment(p._id || p.id)}>
                          Record payment
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {expense.notes && <div className="text-muted small mt-3 border-top pt-2">{expense.notes}</div>}
        </div>
      </div>

      <div className="card">
        <div className="card-body">
          <h3 className="h6 display-font mb-3">Payment history</h3>
          {!expense.payments || expense.payments.length === 0 ? (
            <EmptyState icon="users" title="No payments recorded yet" message="Record a payment as participants pay you back." />
          ) : (
            <div className="table-responsive">
              <table className="table app-table align-middle">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>From</th>
                    <th>Notes</th>
                    <th className="text-end">Amount</th>
                    <th className="text-end">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {expense.payments.map((p) => (
                    <tr key={p.id || p._id}>
                      <td>{p.date ? format(new Date(p.date), 'MMM d, yyyy') : '—'}</td>
                      <td className="small">{findParticipantName(p.participantId)}</td>
                      <td className="text-muted small">{p.notes || '—'}</td>
                      <td className="text-end money fw-semibold text-positive">+{formatCurrency(p.amount)}</td>
                      <td className="text-end">
                        <button type="button" className="btn btn-sm btn-light text-danger" onClick={() => setPendingDeletePayment(p)} aria-label="Delete payment">
                          <Icon name="trash" size={15} />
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

      <SplitExpenseForm show={editOpen} onClose={() => setEditOpen(false)} onSubmit={handleEditSubmit} initialData={expense} submitting={savingEdit} />
      <RecordSplitPaymentModal
        show={payOpen}
        onClose={() => setPayOpen(false)}
        onSubmit={handleRecordPayment}
        submitting={savingPayment}
        participants={expense.participants}
        defaultParticipantId={payParticipantId}
      />

      <ConfirmModal
        show={pendingDeleteExpense}
        title="Delete this split expense?"
        message={`This will permanently remove "${expense.description}" and its full payment history.`}
        onConfirm={handleDeleteExpense}
        onCancel={() => setPendingDeleteExpense(false)}
        loading={deleting}
      />

      <ConfirmModal
        show={!!pendingDeletePayment}
        title="Remove this payment?"
        message="This will recalculate the pending amount for this participant."
        onConfirm={handleDeletePayment}
        onCancel={() => setPendingDeletePayment(null)}
        loading={deleting}
      />
    </div>
  );
}
