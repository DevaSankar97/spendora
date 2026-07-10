import { useEffect, useState } from 'react';
import Icon from '../common/Icon';
import { SUPPORTED_CURRENCIES } from '../../utils/format';
import { useAuth } from '../../context/AuthContext';

const emptyParticipant = () => ({ name: '', contact: '', shareAmount: '' });

const DEFAULT_FORM = {
  description: '',
  totalAmount: '',
  date: new Date().toISOString().slice(0, 10),
  splitType: 'equal',
  participants: [emptyParticipant()],
  notes: '',
};

export default function SplitExpenseForm({ show, onClose, onSubmit, initialData, submitting }) {
  const { user } = useAuth();
  const currencySymbol = SUPPORTED_CURRENCIES.find((c) => c.code === (user?.currency || 'INR'))?.symbol || '₹';
  const [form, setForm] = useState(DEFAULT_FORM);
  const [error, setError] = useState('');

  useEffect(() => {
    if (initialData) {
      setForm({
        description: initialData.description || '',
        totalAmount: initialData.totalAmount ?? '',
        date: initialData.date ? initialData.date.slice(0, 10) : DEFAULT_FORM.date,
        splitType: initialData.splitType || 'equal',
        participants:
          initialData.participants && initialData.participants.length > 0
            ? initialData.participants.map((p) => ({ name: p.name || '', contact: p.contact || '', shareAmount: p.shareAmount ?? '' }))
            : [emptyParticipant()],
        notes: initialData.notes || '',
      });
    } else {
      setForm(DEFAULT_FORM);
    }
    setError('');
  }, [initialData, show]);

  if (!show) return null;

  const handleChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const handleParticipantChange = (index, field, value) => {
    setForm((f) => ({
      ...f,
      participants: f.participants.map((p, i) => (i === index ? { ...p, [field]: value } : p)),
    }));
  };

  const addParticipant = () => setForm((f) => ({ ...f, participants: [...f.participants, emptyParticipant()] }));
  const removeParticipant = (index) =>
    setForm((f) => ({ ...f, participants: f.participants.filter((_, i) => i !== index) }));

  const totalAmountNum = Number(form.totalAmount || 0);
  const equalShare = form.participants.length > 0 ? totalAmountNum / form.participants.length : 0;
  const customSum = form.participants.reduce((sum, p) => sum + Number(p.shareAmount || 0), 0);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.description.trim()) {
      setError('Enter a description.');
      return;
    }
    if (!totalAmountNum || totalAmountNum <= 0) {
      setError('Enter a total amount greater than 0.');
      return;
    }
    const cleanParticipants = form.participants.filter((p) => p.name.trim());
    if (cleanParticipants.length === 0) {
      setError('Add at least one participant.');
      return;
    }
    if (form.splitType === 'custom' && Math.abs(customSum - totalAmountNum) > 0.01) {
      setError(`Participant shares (${customSum.toFixed(2)}) must add up to the total amount (${totalAmountNum.toFixed(2)}).`);
      return;
    }
    setError('');
    onSubmit({
      description: form.description.trim(),
      totalAmount: totalAmountNum,
      date: form.date,
      splitType: form.splitType,
      participants: cleanParticipants.map((p) => ({
        name: p.name.trim(),
        contact: p.contact.trim(),
        ...(form.splitType === 'custom' ? { shareAmount: Number(p.shareAmount || 0) } : {}),
      })),
      notes: form.notes.trim(),
    });
  };

  return (
    <>
      <div className="slide-over-backdrop" onClick={onClose} />
      <div
        className="position-fixed top-50 start-50 translate-middle bg-white rounded-4 shadow-lg p-4"
        style={{ zIndex: 1042, width: '92%', maxWidth: 560, maxHeight: '90vh', overflowY: 'auto' }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="split-expense-title"
      >
        <h5 id="split-expense-title" className="display-font mb-3">{initialData ? 'Edit split expense' : 'Add a split expense'}</h5>
        <form onSubmit={handleSubmit}>
          <div className="mb-3">
            <label htmlFor="se-description" className="form-label small fw-semibold">What was it for?</label>
            <input id="se-description" name="description" type="text" className="form-control" value={form.description} onChange={handleChange} placeholder="e.g. Dinner at Cafe Blue" autoFocus />
          </div>

          <div className="row g-3 mb-3">
            <div className="col-6">
              <label className="form-label small fw-semibold">Total amount</label>
              <div className="input-group">
                <span className="input-group-text">{currencySymbol}</span>
                <input name="totalAmount" type="number" min="0" step="0.01" className="form-control" value={form.totalAmount} onChange={handleChange} placeholder="0.00" />
              </div>
            </div>
            <div className="col-6">
              <label className="form-label small fw-semibold">Date</label>
              <input name="date" type="date" className="form-control" value={form.date} onChange={handleChange} />
            </div>
          </div>

          <div className="mb-3">
            <span className="form-label small fw-semibold d-block">How should it be split?</span>
            <div className="btn-group" role="group">
              <button type="button" className={`btn btn-sm ${form.splitType === 'equal' ? 'btn-secondary' : 'btn-light'}`} onClick={() => setForm((f) => ({ ...f, splitType: 'equal' }))}>
                Equal split
              </button>
              <button type="button" className={`btn btn-sm ${form.splitType === 'custom' ? 'btn-secondary' : 'btn-light'}`} onClick={() => setForm((f) => ({ ...f, splitType: 'custom' }))}>
                Custom amounts
              </button>
            </div>
            <div className="form-text">
              You're assumed to have already covered your own share - only list the OTHER people who owe you.
              {form.splitType === 'equal' && totalAmountNum > 0 && form.participants.length > 0 && (
                <> Each person owes ~{currencySymbol}{equalShare.toFixed(2)}.</>
              )}
            </div>
          </div>

          <div className="mb-3">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <span className="form-label small fw-semibold mb-0">Participants</span>
              <button type="button" className="btn btn-sm btn-light d-flex align-items-center gap-1" onClick={addParticipant}>
                <Icon name="plus" size={14} /> Add person
              </button>
            </div>
            {form.participants.map((p, index) => (
              <div className="row g-2 mb-2 align-items-center" key={index}>
                <div className={form.splitType === 'custom' ? 'col-5' : 'col-7'}>
                  <input type="text" className="form-control form-control-sm" placeholder="Name" value={p.name} onChange={(e) => handleParticipantChange(index, 'name', e.target.value)} />
                </div>
                <div className={form.splitType === 'custom' ? 'col-4' : 'col-4'}>
                  <input type="text" className="form-control form-control-sm" placeholder="Contact (optional)" value={p.contact} onChange={(e) => handleParticipantChange(index, 'contact', e.target.value)} />
                </div>
                {form.splitType === 'custom' && (
                  <div className="col-3">
                    <div className="input-group input-group-sm">
                      <span className="input-group-text">{currencySymbol}</span>
                      <input type="number" min="0" step="0.01" className="form-control" placeholder="Share" value={p.shareAmount} onChange={(e) => handleParticipantChange(index, 'shareAmount', e.target.value)} />
                    </div>
                  </div>
                )}
                <div className="col-1 text-end">
                  {form.participants.length > 1 && (
                    <button type="button" className="btn btn-sm btn-light text-danger" onClick={() => removeParticipant(index)} aria-label="Remove participant">
                      <Icon name="close" size={14} />
                    </button>
                  )}
                </div>
              </div>
            ))}
            {form.splitType === 'custom' && totalAmountNum > 0 && (
              <div className={`small mt-1 ${Math.abs(customSum - totalAmountNum) > 0.01 ? 'text-negative' : 'text-positive'}`}>
                Shares add up to {currencySymbol}{customSum.toFixed(2)} of {currencySymbol}{totalAmountNum.toFixed(2)}
              </div>
            )}
          </div>

          <div className="mb-3">
            <label htmlFor="se-notes" className="form-label small fw-semibold">Notes <span className="text-muted fw-normal">(optional)</span></label>
            <input id="se-notes" name="notes" type="text" className="form-control" value={form.notes} onChange={handleChange} />
          </div>

          {error && <div className="text-danger small mb-3">{error}</div>}

          <div className="d-flex justify-content-end gap-2">
            <button type="button" className="btn btn-light" onClick={onClose} disabled={submitting}>Cancel</button>
            <button type="submit" className="btn btn-secondary" disabled={submitting}>
              {submitting ? 'Saving…' : initialData ? 'Save changes' : 'Add split expense'}
            </button>
          </div>
        </form>
      </div>
    </>
  );
}
