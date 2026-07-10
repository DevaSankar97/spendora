import { useEffect, useState } from 'react';
import { SUPPORTED_CURRENCIES } from '../../utils/format';
import { useAuth } from '../../context/AuthContext';

export default function RecordPaymentModal({ show, onClose, onSubmit, submitting, loan }) {
  const { user } = useAuth();
  const currencySymbol = SUPPORTED_CURRENCIES.find((c) => c.code === (user?.currency || 'INR'))?.symbol || '₹';
  const isInstallments = loan?.repaymentPlan === 'installments';
  const [form, setForm] = useState({ amount: '', type: 'interest', date: new Date().toISOString().slice(0, 10), notes: '' });
  const [error, setError] = useState('');

  useEffect(() => {
    if (!show) return;
    setForm({
      amount: isInstallments && loan?.installmentAmount ? String(loan.installmentAmount) : '',
      type: isInstallments ? 'installment' : 'interest',
      date: new Date().toISOString().slice(0, 10),
      notes: '',
    });
    setError('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show, loan?.id, loan?._id]);

  if (!show) return null;

  const handleChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.amount || Number(form.amount) <= 0) {
      setError('Enter an amount greater than 0.');
      return;
    }
    setError('');
    onSubmit({ amount: Number(form.amount), type: form.type, date: form.date, notes: form.notes.trim() });
  };

  return (
    <>
      <div className="slide-over-backdrop" onClick={onClose} />
      <div
        className="position-fixed top-50 start-50 translate-middle bg-white rounded-4 shadow-lg p-4"
        style={{ zIndex: 1042, width: '90%', maxWidth: 420 }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="record-payment-title"
      >
        <h5 id="record-payment-title" className="display-font mb-3">Record a payment</h5>
        <form onSubmit={handleSubmit}>
          <div className="mb-3">
            <label htmlFor="pay-amount" className="form-label small fw-semibold">Amount received</label>
            <div className="input-group">
              <span className="input-group-text">{currencySymbol}</span>
              <input
                id="pay-amount"
                name="amount"
                type="number"
                step="0.01"
                min="0"
                className={`form-control ${error ? 'is-invalid' : ''}`}
                value={form.amount}
                onChange={handleChange}
                placeholder="0.00"
                autoFocus
              />
            </div>
            {error && <div className="text-danger small mt-1">{error}</div>}
          </div>

          <div className="mb-3">
            <span className="form-label small fw-semibold d-block">This payment is for</span>
            <div className="d-flex gap-3 flex-wrap">
              {isInstallments ? (
                <>
                  <label className="d-flex align-items-center gap-2">
                    <input type="radio" name="type" value="installment" checked={form.type === 'installment'} onChange={handleChange} />
                    Installment
                  </label>
                  <label className="d-flex align-items-center gap-2">
                    <input type="radio" name="type" value="late_fee" checked={form.type === 'late_fee'} onChange={handleChange} />
                    Late fee
                  </label>
                </>
              ) : (
                <>
                  <label className="d-flex align-items-center gap-2">
                    <input type="radio" name="type" value="interest" checked={form.type === 'interest'} onChange={handleChange} />
                    Interest
                  </label>
                  <label className="d-flex align-items-center gap-2">
                    <input type="radio" name="type" value="principal" checked={form.type === 'principal'} onChange={handleChange} />
                    Principal
                  </label>
                </>
              )}
            </div>
          </div>

          <div className="mb-3">
            <label htmlFor="pay-date" className="form-label small fw-semibold">Date received</label>
            <input id="pay-date" name="date" type="date" className="form-control" value={form.date} onChange={handleChange} />
          </div>

          <div className="mb-3">
            <label htmlFor="pay-notes" className="form-label small fw-semibold">Notes <span className="text-muted fw-normal">(optional)</span></label>
            <input id="pay-notes" name="notes" type="text" className="form-control" value={form.notes} onChange={handleChange} />
          </div>

          <div className="d-flex justify-content-end gap-2">
            <button type="button" className="btn btn-light" onClick={onClose} disabled={submitting}>Cancel</button>
            <button type="submit" className="btn btn-secondary" disabled={submitting}>
              {submitting ? 'Saving…' : 'Record payment'}
            </button>
          </div>
        </form>
      </div>
    </>
  );
}
