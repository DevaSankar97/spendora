import { useEffect, useState, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { format } from 'date-fns';
import { getLoans, getLoanSummary, createLoan, updateLoan, deleteLoan } from '../api/loans';
import LoanForm from '../components/loans/LoanForm';
import StatCard from '../components/common/StatCard';
import Spinner from '../components/common/Spinner';
import EmptyState from '../components/common/EmptyState';
import ConfirmModal from '../components/common/ConfirmModal';
import Icon from '../components/common/Icon';
import { formatCurrency } from '../utils/format';

const EMPTY_SUMMARY = {
  activeCount: 0,
  closedCount: 0,
  overdueCount: 0,
  totalPrincipal: 0,
  totalPendingPrincipal: 0,
  totalPendingInterest: 0,
  totalPending: 0,
};

// Copy that changes depending on whether we're looking at money lent out
// ('given') or money borrowed ('taken') - same data model and math either
// way (see backend/src/models/Loan.js), only the words differ.
const COPY = {
  given: {
    totalLabel: 'Total lent (active)',
    otherPartyColumn: 'Borrower',
    otherPartyLabel: "Borrower's name",
    dateColumn: 'Given',
    recordAction: 'Record money lent',
    emptyMessage: "Track money you've lent to friends or family - principal, interest, and what's still pending.",
    deleteVerb: 'to',
  },
  taken: {
    totalLabel: 'Total borrowed (active)',
    otherPartyColumn: 'Lender',
    otherPartyLabel: "Lender's name",
    dateColumn: 'Received',
    recordAction: 'Record a loan received',
    emptyMessage: "Track a loan you've taken - a bank home loan, a personal loan, or money borrowed from someone - and what you still owe.",
    deleteVerb: 'from',
  },
};

export default function Loans() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [direction, setDirection] = useState(searchParams.get('direction') === 'taken' ? 'taken' : 'given');
  const [loans, setLoans] = useState([]);
  const [summary, setSummary] = useState(EMPTY_SUMMARY);
  const [statusFilter, setStatusFilter] = useState('active');
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const copy = COPY[direction];

  const load = useCallback(() => {
    setLoading(true);
    const params = { direction };
    if (statusFilter) params.status = statusFilter;
    Promise.all([getLoans(params), getLoanSummary({ direction })])
      .then(([loansRes, summaryRes]) => {
        setLoans(loansRes.data?.data || loansRes.data || []);
        setSummary({ ...EMPTY_SUMMARY, ...(summaryRes.data?.data || summaryRes.data || {}) });
      })
      .catch(() => {
        setLoans([]);
      })
      .finally(() => setLoading(false));
  }, [statusFilter, direction]);

  useEffect(() => {
    load();
  }, [load]);

  const openAdd = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (loan) => {
    setEditing(loan);
    setFormOpen(true);
  };

  const handleSubmit = async (payload) => {
    setSubmitting(true);
    try {
      if (editing) {
        await updateLoan(editing.id || editing._id, payload);
        toast.success('Loan updated.');
      } else {
        await createLoan(payload);
        toast.success('Loan recorded.');
      }
      setFormOpen(false);
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not save loan.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteLoan(pendingDelete.id || pendingDelete._id);
      toast.success('Loan deleted.');
      setPendingDelete(null);
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not delete loan.');
    } finally {
      setDeleting(false);
    }
  };

  const interestLabel = (loan) => {
    if (loan.repaymentPlan === 'installments') {
      const freq = loan.installmentFrequency === 'monthly' ? 'mo' : 'wk';
      return `${loan.installmentCount}× ${formatCurrency(loan.installmentAmount)}/${freq}`;
    }
    if (loan.interestType === 'none') return 'No interest';
    if (loan.interestType === 'fixed_monthly') return `${formatCurrency(loan.interestRate)}/mo`;
    return `${loan.interestRate}%/mo`;
  };

  return (
    <div>
      <div className="btn-group mb-4" role="group" aria-label="Loan direction">
        <button
          type="button"
          className={`btn btn-sm ${direction === 'given' ? 'btn-secondary' : 'btn-light'}`}
          onClick={() => setDirection('given')}
        >
          Money I've lent
        </button>
        <button
          type="button"
          className={`btn btn-sm ${direction === 'taken' ? 'btn-secondary' : 'btn-light'}`}
          onClick={() => setDirection('taken')}
        >
          Loans I've taken
        </button>
      </div>

      <div className="row g-3 mb-4">
        <div className="col-sm-6 col-xl-3">
          <StatCard label={copy.totalLabel} value={<span className="money">{formatCurrency(summary.totalPrincipal)}</span>} icon="loans" tone="teal" />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard label="Pending principal" value={<span className="money">{formatCurrency(summary.totalPendingPrincipal)}</span>} icon="loans" tone="accent" />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard label="Pending interest" value={<span className="money">{formatCurrency(summary.totalPendingInterest)}</span>} icon="loans" tone="negative" />
        </div>
        <div className="col-sm-6 col-xl-3">
          <StatCard label="Overdue" value={summary.overdueCount} icon="alert" tone={summary.overdueCount > 0 ? 'negative' : 'positive'} />
        </div>
      </div>

      <div className="d-flex flex-wrap gap-3 justify-content-between align-items-center mb-4">
        <div className="btn-group" role="group" aria-label="Filter by status">
          {['active', 'closed', ''].map((s) => (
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
          {copy.recordAction}
        </button>
      </div>

      <div className="card">
        <div className="card-body">
          {loading ? (
            <Spinner label="Loading loans…" />
          ) : loans.length === 0 ? (
            <EmptyState
              icon="loans"
              title="No loans recorded"
              message={copy.emptyMessage}
              action={<button type="button" className="btn btn-secondary btn-sm" onClick={openAdd}>{copy.recordAction}</button>}
            />
          ) : (
            <div className="table-responsive">
              <table className="table app-table align-middle">
                <thead>
                  <tr>
                    <th>{copy.otherPartyColumn}</th>
                    <th>{copy.dateColumn}</th>
                    <th>Interest</th>
                    <th className="text-end">Pending</th>
                    <th>Status</th>
                    <th className="text-end">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loans.map((loan) => (
                    <tr key={loan.id || loan._id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/loans/${loan.id || loan._id}`)}>
                      <td>
                        <div className="fw-semibold small">{loan.borrowerName}</div>
                        {loan.borrowerContact && <div className="text-muted" style={{ fontSize: '.75rem' }}>{loan.borrowerContact}</div>}
                      </td>
                      <td className="text-muted small">
                        <span className="money">{formatCurrency(loan.principalAmount)}</span>
                        <div style={{ fontSize: '.75rem' }}>{loan.dateGiven ? format(new Date(loan.dateGiven), 'MMM d, yyyy') : '—'}</div>
                      </td>
                      <td className="text-muted small">{interestLabel(loan)}</td>
                      <td className="text-end money fw-semibold" style={{ color: loan.totalPending > 0 ? 'var(--negative)' : 'var(--positive)' }}>
                        {formatCurrency(loan.totalPending)}
                      </td>
                      <td>
                        <span className={`chip ${loan.status === 'active' ? 'bg-positive-soft text-positive' : 'bg-light'}`}>
                          {loan.status === 'active' ? 'Active' : 'Closed'}
                        </span>
                        {loan.isOverdue && <span className="chip bg-negative-soft text-negative ms-1">Overdue</span>}
                      </td>
                      <td className="text-end" onClick={(e) => e.stopPropagation()}>
                        <button type="button" className="btn btn-sm btn-light me-1" onClick={() => openEdit(loan)} aria-label="Edit">
                          <Icon name="edit" size={16} />
                        </button>
                        <button type="button" className="btn btn-sm btn-light text-danger" onClick={() => setPendingDelete(loan)} aria-label="Delete">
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

      <LoanForm show={formOpen} onClose={() => setFormOpen(false)} onSubmit={handleSubmit} initialData={editing} defaultDirection={direction} submitting={submitting} />

      <ConfirmModal
        show={!!pendingDelete}
        title="Delete this loan?"
        message={`This will permanently remove the loan ${copy.deleteVerb} "${pendingDelete?.borrowerName}" and its full payment history.`}
        onConfirm={handleDelete}
        onCancel={() => setPendingDelete(null)}
        loading={deleting}
      />
    </div>
  );
}
