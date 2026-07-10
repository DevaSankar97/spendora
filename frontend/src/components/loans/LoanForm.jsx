import { useEffect, useState } from 'react';
import Icon from '../common/Icon';
import { SUPPORTED_CURRENCIES } from '../../utils/format';
import { useAuth } from '../../context/AuthContext';
import { getInterestPresets } from '../../api/interestPresets';

// Sensible default: "100 rupees loan means 1 rupee interest" per month is
// 1% per month on the principal - see docs/RECOMMENDATIONS.md. Pre-filling
// this instead of an empty field avoids the confusing 0%-by-default state
// that led to the "Flat amount" mix-up reported earlier.
const DEFAULT_FORM = {
  direction: 'given',
  borrowerName: '',
  borrowerContact: '',
  principalAmount: '',
  repaymentPlan: 'interest_only',
  interestType: 'percent_monthly',
  interestRate: '1',
  dateGiven: new Date().toISOString().slice(0, 10),
  dueDate: '',
  interestDueDay: '',
  installmentAmount: '',
  installmentFrequency: 'weekly',
  installmentCount: '',
  lateFeeAmount: '',
  notes: '',
};

export default function LoanForm({ show, onClose, onSubmit, initialData, defaultDirection, submitting }) {
  const { user } = useAuth();
  const currencySymbol = SUPPORTED_CURRENCIES.find((c) => c.code === (user?.currency || 'INR'))?.symbol || '₹';
  const [form, setForm] = useState(DEFAULT_FORM);
  const [errors, setErrors] = useState({});
  const [presets, setPresets] = useState([]);
  const [selectedPresetId, setSelectedPresetId] = useState(null);

  useEffect(() => {
    if (initialData) {
      setForm({
        direction: initialData.direction || 'given',
        borrowerName: initialData.borrowerName || '',
        borrowerContact: initialData.borrowerContact || '',
        principalAmount: initialData.principalAmount ?? '',
        repaymentPlan: initialData.repaymentPlan || 'interest_only',
        interestType: initialData.interestType || 'percent_monthly',
        interestRate: initialData.interestRate ?? '1',
        dateGiven: initialData.dateGiven ? initialData.dateGiven.slice(0, 10) : DEFAULT_FORM.dateGiven,
        dueDate: initialData.dueDate ? initialData.dueDate.slice(0, 10) : '',
        interestDueDay: initialData.interestDueDay ?? '',
        installmentAmount: initialData.installmentAmount ?? '',
        installmentFrequency: initialData.installmentFrequency || 'weekly',
        installmentCount: initialData.installmentCount ?? '',
        lateFeeAmount: initialData.lateFeeAmount ?? '',
        notes: initialData.notes || '',
      });
    } else {
      setForm({ ...DEFAULT_FORM, direction: defaultDirection || 'given' });
    }
    setErrors({});
    setSelectedPresetId(null);
  }, [initialData, show, defaultDirection]);

  useEffect(() => {
    if (!show) return;
    getInterestPresets()
      .then((res) => setPresets(res.data?.data || res.data || []))
      .catch(() => setPresets([]));
  }, [show]);

  if (!show) return null;

  const handleChange = (e) => {
    setSelectedPresetId(null);
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
  };

  const handlePlanChange = (repaymentPlan) => {
    setSelectedPresetId(null);
    setForm((f) => ({ ...f, repaymentPlan }));
  };

  // Switching interest type resets the rate to a sensible default for that
  // type instead of carrying over a value that means something different
  // (e.g. "2" meaning 2% doesn't make sense as a flat currency amount).
  const handleInterestTypeChange = (e) => {
    const interestType = e.target.value;
    setSelectedPresetId(null);
    setForm((f) => ({
      ...f,
      interestType,
      interestRate: interestType === 'none' ? '' : interestType === 'percent_monthly' ? '1' : f.interestRate || '',
    }));
  };

  const applyPreset = (preset) => {
    setSelectedPresetId(preset.id || preset._id);
    setForm((f) => ({ ...f, interestType: preset.interestType, interestRate: String(preset.rate ?? 0) }));
  };

  const isInstallments = form.repaymentPlan === 'installments';
  const isTaken = form.direction === 'taken';

  const validate = () => {
    const errs = {};
    if (!form.borrowerName.trim()) errs.borrowerName = 'Enter the borrower\'s name.';
    if (!form.principalAmount || Number(form.principalAmount) <= 0) errs.principalAmount = 'Enter an amount greater than 0.';
    if (!form.dateGiven) errs.dateGiven = 'Select the date the money was given.';

    if (isInstallments) {
      if (!form.installmentAmount || Number(form.installmentAmount) <= 0) {
        errs.installmentAmount = 'Enter the amount owed each period.';
      }
      if (!form.installmentCount || Number(form.installmentCount) < 1) {
        errs.installmentCount = 'Enter how many payments make up the plan.';
      }
      if (form.lateFeeAmount !== '' && Number(form.lateFeeAmount) < 0) {
        errs.lateFeeAmount = 'Late fee cannot be negative.';
      }
    } else {
      if (form.interestType !== 'none' && form.interestRate !== '' && Number(form.interestRate) < 0) {
        errs.interestRate = 'Interest cannot be negative.';
      }
      if (form.interestDueDay && (Number(form.interestDueDay) < 1 || Number(form.interestDueDay) > 31)) {
        errs.interestDueDay = 'Must be a day between 1 and 31.';
      }
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;

    const payload = {
      direction: form.direction,
      borrowerName: form.borrowerName.trim(),
      borrowerContact: form.borrowerContact.trim(),
      principalAmount: Number(form.principalAmount),
      repaymentPlan: form.repaymentPlan,
      dateGiven: form.dateGiven,
      notes: form.notes.trim(),
    };

    if (isInstallments) {
      payload.installmentAmount = Number(form.installmentAmount);
      payload.installmentFrequency = form.installmentFrequency;
      payload.installmentCount = Number(form.installmentCount);
      payload.lateFeeAmount = Number(form.lateFeeAmount || 0);
      payload.interestType = 'none';
      payload.interestRate = 0;
      payload.dueDate = null;
      payload.interestDueDay = null;
    } else {
      payload.interestType = form.interestType;
      payload.interestRate = form.interestType === 'none' ? 0 : Number(form.interestRate || 0);
      payload.dueDate = form.dueDate || null;
      payload.interestDueDay = form.interestDueDay ? Number(form.interestDueDay) : null;
    }

    onSubmit(payload);
  };

  const rateLabel = form.interestType === 'fixed_monthly' ? `Amount per month (${currencySymbol})` : '% per month';

  // A plain-language worked example so the rate's meaning is unambiguous -
  // this is what a user asked us to confirm: "100 rupees loan means 1
  // rupee interest" is exactly what a 1% per-month rate computes to below.
  const rate = Number(form.interestRate || 0);
  const examplePrincipal = Number(form.principalAmount) > 0 ? Number(form.principalAmount) : 100;
  let interestExample = '';
  if (form.interestType === 'percent_monthly' && rate > 0) {
    const exampleInterest = Math.round(examplePrincipal * (rate / 100) * 100) / 100;
    const verb = isTaken ? 'borrowed' : 'loaned';
    interestExample = `${currencySymbol}${examplePrincipal} ${verb} at ${rate}%/month accrues ${currencySymbol}${exampleInterest} interest every month it's outstanding.`;
  } else if (form.interestType === 'fixed_monthly' && rate > 0) {
    interestExample = `A flat ${currencySymbol}${rate} is owed each month, regardless of how much was lent.`;
  } else if (form.interestType === 'none') {
    interestExample = 'No interest will be calculated on this loan.';
  }

  // A plain-language worked example for the installment plan, mirroring the
  // interest example above - shows the total plan size and, if a late fee
  // is set, what missing a payment costs.
  let installmentExample = '';
  if (isInstallments && Number(form.installmentAmount) > 0 && Number(form.installmentCount) > 0) {
    const total = Number(form.installmentAmount) * Number(form.installmentCount);
    const freqWord = form.installmentFrequency === 'weekly' ? 'week' : 'month';
    installmentExample = `${form.installmentCount} payments of ${currencySymbol}${form.installmentAmount} every ${freqWord} = ${currencySymbol}${total} total.`;
    if (Number(form.lateFeeAmount) > 0) {
      installmentExample += ` Missing a due date adds a one-time ${currencySymbol}${form.lateFeeAmount} late fee for that ${freqWord} — due dates stay fixed, so a missed one just means two are owed next time.`;
    }
  }

  return (
    <>
      <div className="slide-over-backdrop" onClick={onClose} />
      <div className="slide-over" role="dialog" aria-modal="true" aria-labelledby="loan-form-title">
        <div className="d-flex align-items-center justify-content-between p-4 border-bottom">
          <h2 id="loan-form-title" className="h5 display-font mb-0">
            {initialData ? 'Edit loan' : isTaken ? 'Record a loan received' : 'Record money lent'}
          </h2>
          <button type="button" className="btn btn-light p-2" onClick={onClose} aria-label="Close">
            <Icon name="close" size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="d-flex flex-column flex-grow-1 overflow-auto">
          <div className="p-4 flex-grow-1 overflow-auto">
            <div className="mb-3">
              <label htmlFor="borrowerName" className="form-label small fw-semibold">{isTaken ? "Lender's name" : "Borrower's name"}</label>
              <input
                id="borrowerName"
                name="borrowerName"
                type="text"
                className={`form-control ${errors.borrowerName ? 'is-invalid' : ''}`}
                value={form.borrowerName}
                onChange={handleChange}
                placeholder={isTaken ? 'e.g. HDFC Bank, or a person\'s name' : 'e.g. Ramesh Kumar'}
              />
              {errors.borrowerName && <div className="text-danger small mt-1">{errors.borrowerName}</div>}
            </div>

            <div className="mb-3">
              <label htmlFor="borrowerContact" className="form-label small fw-semibold">
                Contact <span className="text-muted fw-normal">(optional)</span>
              </label>
              <input
                id="borrowerContact"
                name="borrowerContact"
                type="text"
                className="form-control"
                value={form.borrowerContact}
                onChange={handleChange}
                placeholder="Phone or email"
              />
            </div>

            <div className="mb-3">
              <label htmlFor="principalAmount" className="form-label small fw-semibold">{isTaken ? 'Amount received' : 'Amount given'}</label>
              <div className="input-group">
                <span className="input-group-text">{currencySymbol}</span>
                <input
                  id="principalAmount"
                  name="principalAmount"
                  type="number"
                  step="0.01"
                  min="0"
                  className={`form-control ${errors.principalAmount ? 'is-invalid' : ''}`}
                  value={form.principalAmount}
                  onChange={handleChange}
                  placeholder="0.00"
                />
              </div>
              {errors.principalAmount && <div className="text-danger small mt-1">{errors.principalAmount}</div>}
            </div>

            <div className="mb-3">
              <span className="form-label small fw-semibold d-block">How will they pay it back?</span>
              <div className="btn-group w-100" role="group">
                <button
                  type="button"
                  className={`btn btn-sm ${!isInstallments ? 'btn-secondary' : 'btn-light'}`}
                  onClick={() => handlePlanChange('interest_only')}
                >
                  Open-ended + interest
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${isInstallments ? 'btn-secondary' : 'btn-light'}`}
                  onClick={() => handlePlanChange('installments')}
                >
                  Fixed installments
                </button>
              </div>
              <div className="form-text">
                {isInstallments
                  ? 'A set number of equal payments on a fixed schedule (e.g. 10 weekly payments) - use this when the repayment amount and count are agreed upfront.'
                  : 'No fixed end date - interest accrues monthly until the full amount is returned, whenever that is.'}
              </div>
            </div>

            {!isInstallments && (
              <>
                {presets.length > 0 && (
                  <div className="mb-3">
                    <span className="form-label small fw-semibold d-block">Interest presets</span>
                    <div className="d-flex flex-wrap gap-2">
                      {presets.map((preset) => {
                        const id = preset.id || preset._id;
                        return (
                          <button
                            key={id}
                            type="button"
                            className={`chip border-0 ${selectedPresetId === id ? 'bg-secondary text-white' : 'bg-light'}`}
                            onClick={() => applyPreset(preset)}
                          >
                            {preset.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="row g-3 mb-2">
                  <div className="col-6">
                    <label htmlFor="interestType" className="form-label small fw-semibold">Interest</label>
                    <select
                      id="interestType"
                      name="interestType"
                      className="form-select"
                      value={form.interestType}
                      onChange={handleInterestTypeChange}
                    >
                      <option value="percent_monthly">% per month</option>
                      <option value="fixed_monthly">Flat amount / month</option>
                      <option value="none">No interest</option>
                    </select>
                  </div>
                  <div className="col-6">
                    <label htmlFor="interestRate" className="form-label small fw-semibold">
                      {form.interestType === 'none' ? 'Rate' : rateLabel}
                    </label>
                    <input
                      id="interestRate"
                      name="interestRate"
                      type="number"
                      step="0.01"
                      min="0"
                      className={`form-control ${errors.interestRate ? 'is-invalid' : ''}`}
                      value={form.interestRate}
                      onChange={handleChange}
                      disabled={form.interestType === 'none'}
                      placeholder={form.interestType === 'none' ? '—' : '0'}
                    />
                    {errors.interestRate && <div className="text-danger small mt-1">{errors.interestRate}</div>}
                  </div>
                </div>
                <div className="form-text mb-3">{interestExample}</div>

                <div className="row g-3 mb-3">
                  <div className="col-6">
                    <label htmlFor="dateGiven" className="form-label small fw-semibold">{isTaken ? 'Date received' : 'Date given'}</label>
                    <input
                      id="dateGiven"
                      name="dateGiven"
                      type="date"
                      className={`form-control ${errors.dateGiven ? 'is-invalid' : ''}`}
                      value={form.dateGiven}
                      onChange={handleChange}
                    />
                    {errors.dateGiven && <div className="text-danger small mt-1">{errors.dateGiven}</div>}
                  </div>
                  <div className="col-6">
                    <label htmlFor="dueDate" className="form-label small fw-semibold">
                      {isTaken ? 'Expected payoff date' : 'Expected return date'} <span className="text-muted fw-normal">(optional)</span>
                    </label>
                    <input
                      id="dueDate"
                      name="dueDate"
                      type="date"
                      className="form-control"
                      value={form.dueDate}
                      onChange={handleChange}
                    />
                  </div>
                </div>

                <div className="mb-3">
                  <label htmlFor="interestDueDay" className="form-label small fw-semibold">
                    Interest due day of month <span className="text-muted fw-normal">(optional, 1-31)</span>
                  </label>
                  <input
                    id="interestDueDay"
                    name="interestDueDay"
                    type="number"
                    min="1"
                    max="31"
                    className={`form-control ${errors.interestDueDay ? 'is-invalid' : ''}`}
                    value={form.interestDueDay}
                    onChange={handleChange}
                    placeholder="e.g. 5"
                    disabled={form.interestType === 'none'}
                  />
                  {errors.interestDueDay && <div className="text-danger small mt-1">{errors.interestDueDay}</div>}
                  <div className="form-text">Just a reminder date — nothing is charged or generated automatically.</div>
                </div>
              </>
            )}

            {isInstallments && (
              <>
                <div className="mb-3">
                  <label htmlFor="dateGiven" className="form-label small fw-semibold">{isTaken ? 'Date received' : 'Date given'}</label>
                  <input
                    id="dateGiven"
                    name="dateGiven"
                    type="date"
                    className={`form-control ${errors.dateGiven ? 'is-invalid' : ''}`}
                    value={form.dateGiven}
                    onChange={handleChange}
                  />
                  {errors.dateGiven && <div className="text-danger small mt-1">{errors.dateGiven}</div>}
                  <div className="form-text">The first payment is due one period after this date.</div>
                </div>

                <div className="row g-3 mb-2">
                  <div className="col-6">
                    <label htmlFor="installmentAmount" className="form-label small fw-semibold">Amount per payment</label>
                    <div className="input-group">
                      <span className="input-group-text">{currencySymbol}</span>
                      <input
                        id="installmentAmount"
                        name="installmentAmount"
                        type="number"
                        step="0.01"
                        min="0"
                        className={`form-control ${errors.installmentAmount ? 'is-invalid' : ''}`}
                        value={form.installmentAmount}
                        onChange={handleChange}
                        placeholder="0.00"
                      />
                    </div>
                    {errors.installmentAmount && <div className="text-danger small mt-1">{errors.installmentAmount}</div>}
                  </div>
                  <div className="col-6">
                    <label htmlFor="installmentFrequency" className="form-label small fw-semibold">Frequency</label>
                    <select
                      id="installmentFrequency"
                      name="installmentFrequency"
                      className="form-select"
                      value={form.installmentFrequency}
                      onChange={handleChange}
                    >
                      <option value="weekly">Weekly</option>
                      <option value="monthly">Monthly</option>
                    </select>
                  </div>
                </div>

                <div className="row g-3 mb-2">
                  <div className="col-6">
                    <label htmlFor="installmentCount" className="form-label small fw-semibold">Number of payments</label>
                    <input
                      id="installmentCount"
                      name="installmentCount"
                      type="number"
                      min="1"
                      className={`form-control ${errors.installmentCount ? 'is-invalid' : ''}`}
                      value={form.installmentCount}
                      onChange={handleChange}
                      placeholder="e.g. 10"
                    />
                    {errors.installmentCount && <div className="text-danger small mt-1">{errors.installmentCount}</div>}
                  </div>
                  <div className="col-6">
                    <label htmlFor="lateFeeAmount" className="form-label small fw-semibold">
                      Late fee if missed <span className="text-muted fw-normal">(optional)</span>
                    </label>
                    <div className="input-group">
                      <span className="input-group-text">{currencySymbol}</span>
                      <input
                        id="lateFeeAmount"
                        name="lateFeeAmount"
                        type="number"
                        step="0.01"
                        min="0"
                        className={`form-control ${errors.lateFeeAmount ? 'is-invalid' : ''}`}
                        value={form.lateFeeAmount}
                        onChange={handleChange}
                        placeholder="0.00"
                      />
                    </div>
                    {errors.lateFeeAmount && <div className="text-danger small mt-1">{errors.lateFeeAmount}</div>}
                  </div>
                </div>
                <div className="form-text mb-3">{installmentExample}</div>
              </>
            )}

            <div className="mb-3">
              <label htmlFor="notes" className="form-label small fw-semibold">
                Notes <span className="text-muted fw-normal">(optional)</span>
              </label>
              <textarea
                id="notes"
                name="notes"
                className="form-control"
                rows={2}
                value={form.notes}
                onChange={handleChange}
                placeholder="Purpose, agreement details, etc."
              />
            </div>
          </div>

          <div className="p-4 border-top d-flex gap-2">
            <button type="button" className="btn btn-light flex-grow-1" onClick={onClose} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className="btn btn-secondary flex-grow-1" disabled={submitting}>
              {submitting ? 'Saving…' : initialData ? 'Save changes' : 'Record loan'}
            </button>
          </div>
        </form>
      </div>
    </>
  );
}
