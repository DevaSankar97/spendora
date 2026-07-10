import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { format } from 'date-fns';
import { getLoan, updateLoan, deleteLoan, createLoanPayment, deleteLoanPayment } from '../api/loans';
import LoanForm from '../components/loans/LoanForm';
import RecordPaymentModal from '../components/loans/RecordPaymentModal';
import StatCard from '../components/common/StatCard';
import Spinner from '../components/common/Spinner';
import EmptyState from '../components/common/EmptyState';
import ConfirmModal from '../components/common/ConfirmModal';
import Icon from '../components/common/Icon';
import { formatCurrency } from '../utils/format';

export default function LoanDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [loan, setLoan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [savingPayment, setSavingPayment] = useState(false);
  const [pendingDeleteLoan, setPendingDeleteLoan] = useState(false);
  const [pendingDeletePayment, setPendingDeletePayment] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    getLoan(id)
      .then((res) => setLoan(res.data?.data || res.data || null))
      .catch(() => setLoan(null))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleEditSubmit = async (payload) => {
    setSavingEdit(true);
    try {
      await updateLoan(id, payload);
      toast.success('Loan updated.');
      setEditOpen(false);
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not update loan.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteLoan = async () => {
    setDeleting(true);
    try {
      await deleteLoan(id);
      toast.success('Loan deleted.');
      navigate('/loans');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not delete loan.');
      setDeleting(false);
    }
  };

  const handleRecordPayment = async (payload) => {
    setSavingPayment(true);
    try {
      await createLoanPayment(id, payload);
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
      await deleteLoanPayment(id, pendingDeletePayment.id || pendingDeletePayment._id);
      toast.success('Payment removed.');
      setPendingDeletePayment(null);
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not remove payment.');
    } finally {
      setDeleting(false);
    }
  };

  const handleToggleClosed = async () => {
    setSavingEdit(true);
    try {
      await updateLoan(id, { status: loan.status === 'active' ? 'closed' : 'active' });
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not update loan status.');
    } finally {
      setSavingEdit(false);
    }
  };

  if (loading) return <Spinner full label="Loading loan…" />;

  if (!loan) {
    return (
      <EmptyState
        icon="loans"
        title="Loan not found"
        message="It may have been deleted, or you don't have access to it."
        action={<Link to="/loans" className="btn btn-secondary btn-sm">Back to Loans</Link>}
      />
    );
  }

  const isInstallments = loan.repaymentPlan === 'installments';
  const isTaken = loan.direction === 'taken';

  const interestLabel = isInstallments
    ? ''
    : loan.interestType === 'none'
      ? 'No interest'
      : loan.interestType === 'fixed_monthly'
        ? `${formatCurrency(loan.interestRate)} / month`
        : `${loan.interestRate}% / month`;

  const paymentTypeLabel = (type) => {
    if (type === 'interest') return 'Interest';
    if (type === 'principal') return 'Principal';
    if (type === 'installment') return 'Installment';
    if (type === 'late_fee') return 'Late fee';
    return type;
  };

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-4">
        <div>
          <Link to="/loans" className="small d-inline-flex align-items-center gap-1 mb-2 text-muted">
            ← Back to Loans
          </Link>
          <h2 className="h4 display-font mb-1">{loan.borrowerName}</h2>
          {loan.borrowerContact && <div className="text-muted small">{loan.borrowerContact}</div>}
          <div className="mt-2">
            <span className={`chip ${loan.status === 'active' ? 'bg-positive-soft text-positive' : 'bg-light'}`}>
              {loan.status === 'active' ? 'Active' : 'Closed'}
            </span>
            {loan.isOverdue && <span className="chip bg-negative-soft text-negative ms-1">Overdue</span>}
          </div>
        </div>
        <div className="d-flex gap-2">
          <button type="button" className="btn btn-secondary d-flex align-items-center gap-2" onClick={() => setPayOpen(true)}>
            <Icon name="plus" size={16} /> Record payment
          </button>
          <button type="button" className="btn btn-light" onClick={() => setEditOpen(true)}>Edit</button>
          <button type="button" className="btn btn-light" onClick={handleToggleClosed} disabled={savingEdit}>
            {loan.status === 'active' ? 'Mark closed' : 'Reopen'}
          </button>
          <button type="button" className="btn btn-light text-danger" onClick={() => setPendingDeleteLoan(true)} aria-label="Delete loan">
            <Icon name="trash" size={16} />
          </button>
        </div>
      </div>

      <div className="row g-3 mb-4">
        <div className="col-sm-6 col-xl-3">
          <StatCard label={isTaken ? 'Principal borrowed' : 'Principal given'} value={<span className="money">{formatCurrency(loan.principalAmount)}</span>} icon="loans" tone="teal" sub={loan.dateGiven ? format(new Date(loan.dateGiven), 'MMM d, yyyy') : null} />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard label={isInstallments ? 'Remaining balance' : isTaken ? 'Amount you owe' : 'Pending principal'} value={<span className="money">{formatCurrency(loan.pendingPrincipal)}</span>} icon="loans" tone={loan.pendingPrincipal > 0 ? 'negative' : 'positive'} />
        </div>
        {isInstallments ? (
          <div className="col-sm-6 col-xl-3">
            <StatCard
              label="Late fees accrued"
              value={<span className="money">{formatCurrency(loan.lateFeeAccrued)}</span>}
              icon="reports"
              tone="accent"
              sub={`${loan.installmentsPaidCount}/${loan.installmentCount} paid · ${loan.missedInstallmentsCount} missed`}
            />
          </div>
        ) : (
          <div className="col-sm-6 col-xl-3">
            <StatCard
              label="Interest accrued"
              value={<span className="money">{formatCurrency(loan.interestAccrued)}</span>}
              icon="reports"
              tone="accent"
              sub={`${interestLabel} · ${loan.monthsElapsed} mo elapsed`}
            />
          </div>
        )}
        <div className="col-sm-6 col-xl-3">
          <StatCard label={isInstallments ? 'Pending late fees' : 'Pending interest'} value={<span className="money">{formatCurrency(loan.pendingInterest)}</span>} icon="reports" tone={loan.pendingInterest > 0 ? 'negative' : 'positive'} />
        </div>
      </div>

      <div className="row g-3 mb-4">
        <div className="col-md-6">
          <div className="card h-100">
            <div className="card-body">
              <div className="text-muted small mb-1">Total pending</div>
              <div className="stat-figure fs-2 money" style={{ color: loan.totalPending > 0 ? 'var(--negative)' : 'var(--positive)' }}>
                {formatCurrency(loan.totalPending)}
              </div>
              {loan.dueDate && (
                <div className="text-muted small mt-2">
                  {isTaken ? 'Expected payoff by' : 'Expected back by'} {format(new Date(loan.dueDate), 'MMM d, yyyy')}
                </div>
              )}
              {isInstallments && loan.nextInstallmentDueDate && (
                <div className="text-muted small">
                  Next installment due {format(new Date(loan.nextInstallmentDueDate), 'MMM d, yyyy')}
                </div>
              )}
              {!isInstallments && loan.nextInterestDueDate && (
                <div className="text-muted small">
                  Next interest due {format(new Date(loan.nextInterestDueDate), 'MMM d, yyyy')}
                </div>
              )}
            </div>
          </div>
        </div>
        <div className="col-md-6">
          <div className="card h-100">
            <div className="card-body">
              <div className="text-muted small mb-1">Paid so far</div>
              <div className="d-flex justify-content-between small mt-2">
                <span>{isInstallments ? 'Installments paid' : 'Principal repaid'}</span>
                <span className="money fw-semibold">{formatCurrency(loan.totalPrincipalPaid)}</span>
              </div>
              <div className="d-flex justify-content-between small mt-1">
                <span>{isInstallments ? 'Late fees paid' : 'Interest paid'}</span>
                <span className="money fw-semibold">{formatCurrency(loan.totalInterestPaid)}</span>
              </div>
              {loan.notes && <div className="text-muted small mt-3 border-top pt-2">{loan.notes}</div>}
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-body">
          <h3 className="h6 display-font mb-3">Payment history</h3>
          {!loan.payments || loan.payments.length === 0 ? (
            <EmptyState icon="loans" title="No payments recorded yet" message="Record a payment as this loan is repaid." />
          ) : (
            <div className="table-responsive">
              <table className="table app-table align-middle">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Type</th>
                    <th>Notes</th>
                    <th className="text-end">Amount</th>
                    <th className="text-end">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loan.payments.map((p) => (
                    <tr key={p.id || p._id}>
                      <td>{p.date ? format(new Date(p.date), 'MMM d, yyyy') : '—'}</td>
                      <td>
                        <span className={`chip ${p.type === 'interest' || p.type === 'late_fee' ? 'bg-accent-soft' : 'bg-teal-soft'}`}>
                          {paymentTypeLabel(p.type)}
                        </span>
                      </td>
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

      <LoanForm show={editOpen} onClose={() => setEditOpen(false)} onSubmit={handleEditSubmit} initialData={loan} submitting={savingEdit} />
      <RecordPaymentModal show={payOpen} onClose={() => setPayOpen(false)} onSubmit={handleRecordPayment} submitting={savingPayment} loan={loan} />

      <ConfirmModal
        show={pendingDeleteLoan}
        title="Delete this loan?"
        message={`This will permanently remove the loan ${isTaken ? 'from' : 'to'} "${loan.borrowerName}" and its full payment history.`}
        onConfirm={handleDeleteLoan}
        onCancel={() => setPendingDeleteLoan(false)}
        loading={deleting}
      />

      <ConfirmModal
        show={!!pendingDeletePayment}
        title="Remove this payment?"
        message="This will recalculate the pending amount for this loan."
        onConfirm={handleDeletePayment}
        onCancel={() => setPendingDeletePayment(null)}
        loading={deleting}
      />
    </div>
  );
}
