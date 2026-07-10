import { useEffect, useState } from 'react';
import { SUPPORTED_CURRENCIES, formatCurrency } from '../../utils/format';
import { useAuth } from '../../context/AuthContext';

export default function RecordSplitPaymentModal({ show, onClose, onSubmit, submitting, participants, defaultParticipantId }) {
  const { user } = useAuth();
  const currencySymbol = SUPPORTED_CURRENCIES.find((c) => c.code === (user?.currency || 'INR'))?.symbol || '₹';
  const [form, setForm] = useState({ participantId: '', amount: '', date: new Date().toISOString().slice(0, 10), notes: '' });
  const [error, setError] = useState('');

  useEffect(() => {
    if (!show) return;
    const startId = defaultParticipantId || participants?.[0]?._id || '';
    const startParticipant = participants?.find((p) => p._id === startId);
    setForm({
      participantId: startId,
      amount: startParticipant?.pending ? String(startParticipant.pending) : '',
      date: new Date().toISOString().slice(0, 10),
      notes: '',
    });
    setError('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show, defaultParticipantId]);

  if (!show) return null;

  const handleParticipantChange = (e) => {
    const participantId = e.target.value;
    const participant = participants?.find((p) => p._id === participantId);
    setForm((f) => ({ ...f, participantId, amount: participant?.pending ? String(participant.pending) : f.amount }));
  };

  const handleChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.participantId) {
      setError('Choose who paid.');
      return;
    }
    if (!form.amount || Number(form.amount) <= 0) {
      setError('Enter an amount greater than 0.');
      return;
    }
    setError('');
    onSubmit({ participantId: form.participantId, amount: Number(form.amount), date: form.date, notes: form.notes.trim() });
  };

  return (
    <>
      <div className="slide-over-backdrop" onClick={onClose} />
      <div
        className="position-fixed top-50 start-50 translate-middle bg-white rounded-4 shadow-lg p-4"
        style={{ zIndex: 1042, width: '90%', maxWidth: 420 }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="record-split-payment-title"
      >
        <h5 id="record-split-payment-title" className="display-font mb-3">Record a payment</h5>
        <form onSubmit={handleSubmit}>
          <div className="mb-3">
            <label htmlFor="sep-participant" className="form-label small fw-semibold">Who paid?</label>
            <select id="sep-participant" name="participantId" className="form-select" value={form.participantId} onChange={handleParticipantChange}>
              {(participants || []).map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name} - {formatCurrency(p.pending)} pending
                </option>
              ))}
            </select>
          </div>

          <div className="mb-3">
            <label htmlFor="sep-amount" className="form-label small fw-semibold">Amount received</label>
            <div className="input-group">
              <span className="input-group-text">{currencySymbol}</span>
              <input
                id="sep-amount"
                name="amount"
                type="number"
                step="0.01"
                min="0"
                className={`form-control ${error ? 'is-invalid' : ''}`}
                value={form.amount}
                onChange={handleChange}
                placeholder="0.00"
              />
            </div>
            {error && <div className="text-danger small mt-1">{error}</div>}
          </div>

          <div className="mb-3">
            <label htmlFor="sep-date" className="form-label small fw-semibold">Date received</label>
            <input id="sep-date" name="date" type="date" className="form-control" value={form.date} onChange={handleChange} />
          </div>

          <div className="mb-3">
            <label htmlFor="sep-notes" className="form-label small fw-semibold">Notes <span className="text-muted fw-normal">(optional)</span></label>
            <input id="sep-notes" name="notes" type="text" className="form-control" value={form.notes} onChange={handleChange} />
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
