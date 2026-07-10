import { Fragment, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { createLoan } from '../api/loans';
import { SUPPORTED_CURRENCIES, formatCurrency } from '../utils/format';
import { useAuth } from '../context/AuthContext';
import StatCard from '../components/common/StatCard';
import Icon from '../components/common/Icon';

// Standard reducing-balance EMI formula: EMI = P x r x (1+r)^n / ((1+r)^n - 1),
// where r is the MONTHLY interest rate (annual / 12 / 100) and n is the
// tenure in months. This is the same formula banks use for home loans.
const computeEmi = (principal, monthlyRate, months) => {
  if (!principal || !months) return 0;
  if (!monthlyRate) return principal / months;
  const factor = Math.pow(1 + monthlyRate, months);
  return (principal * monthlyRate * factor) / (factor - 1);
};

// Inverse of the above: given an affordable EMI, how much principal does
// that support at this rate/tenure? Used in "how much can I afford" mode.
const computeEligiblePrincipal = (emi, monthlyRate, months) => {
  if (!emi || !months) return 0;
  if (!monthlyRate) return emi * months;
  const factor = Math.pow(1 + monthlyRate, months);
  return (emi * (factor - 1)) / (monthlyRate * factor);
};

const buildSchedule = (principal, monthlyRate, months, emi) => {
  const rows = [];
  let balance = principal;
  for (let month = 1; month <= months; month += 1) {
    const interestComponent = balance * monthlyRate;
    let principalComponent = emi - interestComponent;
    if (month === months) principalComponent = balance; // absorb rounding on the last row
    balance = Math.max(balance - principalComponent, 0);
    rows.push({ month, principalComponent, interestComponent, balance });
  }
  return rows;
};

export default function HomeLoanCalculator() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const currencySymbol = SUPPORTED_CURRENCIES.find((c) => c.code === (user?.currency || 'INR'))?.symbol || '₹';

  const [mode, setMode] = useState('amount'); // 'amount' | 'eligibility'
  const [loanAmount, setLoanAmount] = useState('3000000');
  const [salary, setSalary] = useState('');
  const [coSalary, setCoSalary] = useState('');
  const [existingEmis, setExistingEmis] = useState('');
  const [foirPercent, setFoirPercent] = useState('40');
  const [annualRate, setAnnualRate] = useState('8.5');
  const [tenureYears, setTenureYears] = useState('20');
  const [showSchedule, setShowSchedule] = useState(false);

  const [dateGiven, setDateGiven] = useState(new Date().toISOString().slice(0, 10));
  const [lenderName, setLenderName] = useState('');
  const [saving, setSaving] = useState(false);

  const monthlyRate = Number(annualRate || 0) / 12 / 100;
  const months = Math.round(Number(tenureYears || 0) * 12);
  const isJoint = Number(coSalary) > 0;

  const { principal, emi, isEligibilityMode } = useMemo(() => {
    if (mode === 'eligibility') {
      const combinedIncome = Number(salary || 0) + Number(coSalary || 0);
      const affordableEmi = Math.max((combinedIncome * Number(foirPercent || 0)) / 100 - Number(existingEmis || 0), 0);
      const eligiblePrincipal = computeEligiblePrincipal(affordableEmi, monthlyRate, months);
      return { principal: eligiblePrincipal, emi: affordableEmi, isEligibilityMode: true };
    }
    const p = Number(loanAmount || 0);
    return { principal: p, emi: computeEmi(p, monthlyRate, months), isEligibilityMode: false };
  }, [mode, loanAmount, salary, coSalary, existingEmis, foirPercent, monthlyRate, months]);

  const totalPayment = emi * months;
  const totalInterest = Math.max(totalPayment - principal, 0);
  const schedule = useMemo(
    () => (principal > 0 && months > 0 ? buildSchedule(principal, monthlyRate, months, emi) : []),
    [principal, monthlyRate, months, emi]
  );

  const canSave = principal > 0 && emi > 0 && months > 0;

  const handleSaveAsLoan = async () => {
    if (!lenderName.trim()) {
      toast.error("Enter the lender's name before saving.");
      return;
    }
    setSaving(true);
    try {
      await createLoan({
        direction: 'taken',
        borrowerName: lenderName.trim(),
        principalAmount: Math.round(principal),
        repaymentPlan: 'installments',
        installmentAmount: Math.round(emi * 100) / 100,
        installmentFrequency: 'monthly',
        installmentCount: months,
        lateFeeAmount: 0,
        dateGiven,
        notes: 'Created from the Home Loan Calculator.',
      });
      toast.success('Loan saved - track your EMI payments under Loans.');
      navigate('/loans?direction=taken');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not save this loan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="mb-4">
        <div className="btn-group" role="group" aria-label="Calculator mode">
          <button type="button" className={`btn btn-sm ${mode === 'amount' ? 'btn-secondary' : 'btn-light'}`} onClick={() => setMode('amount')}>
            I know the loan amount
          </button>
          <button type="button" className={`btn btn-sm ${mode === 'eligibility' ? 'btn-secondary' : 'btn-light'}`} onClick={() => setMode('eligibility')}>
            How much can I afford?
          </button>
        </div>
      </div>

      <div className="row g-4">
        <div className="col-lg-5">
          <div className="card">
            <div className="card-body">
              <h2 className="h6 display-font mb-3">Loan details</h2>

              {mode === 'amount' ? (
                <div className="mb-3">
                  <label className="form-label small fw-semibold">Loan amount</label>
                  <div className="input-group">
                    <span className="input-group-text">{currencySymbol}</span>
                    <input type="number" min="0" className="form-control" value={loanAmount} onChange={(e) => setLoanAmount(e.target.value)} />
                  </div>
                </div>
              ) : (
                <>
                  <div className="mb-3">
                    <label className="form-label small fw-semibold">Your monthly salary (take-home)</label>
                    <div className="input-group">
                      <span className="input-group-text">{currencySymbol}</span>
                      <input type="number" min="0" className="form-control" value={salary} onChange={(e) => setSalary(e.target.value)} placeholder="0.00" />
                    </div>
                  </div>
                  <div className="mb-3">
                    <label className="form-label small fw-semibold">
                      Co-applicant's monthly salary <span className="text-muted fw-normal">(optional, for a joint loan)</span>
                    </label>
                    <div className="input-group">
                      <span className="input-group-text">{currencySymbol}</span>
                      <input type="number" min="0" className="form-control" value={coSalary} onChange={(e) => setCoSalary(e.target.value)} placeholder="0.00" />
                    </div>
                    {isJoint && <div className="form-text">Joint loan: eligibility is based on combined income of {formatCurrency(Number(salary || 0) + Number(coSalary || 0))}/month.</div>}
                  </div>
                  <div className="row g-3 mb-3">
                    <div className="col-6">
                      <label className="form-label small fw-semibold">
                        Existing monthly EMIs <span className="text-muted fw-normal">(optional)</span>
                      </label>
                      <div className="input-group">
                        <span className="input-group-text">{currencySymbol}</span>
                        <input type="number" min="0" className="form-control" value={existingEmis} onChange={(e) => setExistingEmis(e.target.value)} placeholder="0.00" />
                      </div>
                    </div>
                    <div className="col-6">
                      <label className="form-label small fw-semibold">Max EMI as % of income</label>
                      <div className="input-group">
                        <input type="number" min="1" max="100" className="form-control" value={foirPercent} onChange={(e) => setFoirPercent(e.target.value)} />
                        <span className="input-group-text">%</span>
                      </div>
                    </div>
                  </div>
                  <div className="form-text mb-3">
                    Lenders typically cap your total EMIs at 40-50% of monthly income (this is called FOIR). 40% is a reasonable, conservative default.
                  </div>
                </>
              )}

              <div className="row g-3 mb-3">
                <div className="col-6">
                  <label className="form-label small fw-semibold">Interest rate (annual)</label>
                  <div className="input-group">
                    <input type="number" step="0.01" min="0" className="form-control" value={annualRate} onChange={(e) => setAnnualRate(e.target.value)} />
                    <span className="input-group-text">%</span>
                  </div>
                </div>
                <div className="col-6">
                  <label className="form-label small fw-semibold">Tenure</label>
                  <div className="input-group">
                    <input type="number" min="1" className="form-control" value={tenureYears} onChange={(e) => setTenureYears(e.target.value)} />
                    <span className="input-group-text">years</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {canSave && (
            <div className="card mt-4">
              <div className="card-body">
                <h2 className="h6 display-font mb-3">Save as a loan you're paying</h2>
                <div className="mb-3">
                  <label className="form-label small fw-semibold">Lender's name</label>
                  <input type="text" className="form-control" value={lenderName} onChange={(e) => setLenderName(e.target.value)} placeholder="e.g. HDFC Bank" />
                </div>
                <div className="mb-3">
                  <label className="form-label small fw-semibold">Disbursement date</label>
                  <input type="date" className="form-control" value={dateGiven} onChange={(e) => setDateGiven(e.target.value)} />
                </div>
                <button type="button" className="btn btn-secondary w-100 d-flex align-items-center justify-content-center gap-2" onClick={handleSaveAsLoan} disabled={saving}>
                  <Icon name="plus" size={16} />
                  {saving ? 'Saving…' : 'Save & track monthly EMI payments'}
                </button>
                <div className="form-text mt-2">
                  This creates a "loan I've taken" with a {months}-month fixed EMI plan of {formatCurrency(emi)}/month, under Loans → Loans I've taken.
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="col-lg-7">
          <div className="row g-3 mb-3">
            <div className="col-sm-6">
              <StatCard
                label={isEligibilityMode ? 'Loan amount you can afford' : 'Monthly EMI'}
                value={<span className="money">{formatCurrency(isEligibilityMode ? principal : emi)}</span>}
                icon="loans"
                tone="teal"
                sub={isEligibilityMode ? `at an EMI of ${formatCurrency(emi)}/month` : `for ${months} months`}
              />
            </div>
            <div className="col-sm-6">
              <StatCard
                label="Total interest payable"
                value={<span className="money">{formatCurrency(totalInterest)}</span>}
                icon="reports"
                tone="accent"
                sub={`Total payment ${formatCurrency(totalPayment)}`}
              />
            </div>
          </div>

          <div className="card">
            <div className="card-body">
              <div className="d-flex align-items-center justify-content-between mb-3">
                <h2 className="h6 display-font mb-0">Amortization schedule</h2>
                {schedule.length > 0 && (
                  <button type="button" className="btn btn-sm btn-light" onClick={() => setShowSchedule((s) => !s)}>
                    {showSchedule ? 'Hide' : 'Show'} all {schedule.length} months
                  </button>
                )}
              </div>
              {schedule.length === 0 ? (
                <div className="text-muted small">Enter the details on the left to see a month-by-month breakdown.</div>
              ) : (
                <div className="table-responsive" style={{ maxHeight: showSchedule ? 480 : 'none', overflowY: showSchedule ? 'auto' : 'visible' }}>
                  <table className="table app-table align-middle table-sm">
                    <thead>
                      <tr>
                        <th>Month</th>
                        <th className="text-end">Principal</th>
                        <th className="text-end">Interest</th>
                        <th className="text-end">Balance</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(showSchedule ? schedule : schedule.filter((r) => r.month <= 3 || r.month > schedule.length - 3)).map((row, idx) => (
                        <Fragment key={row.month}>
                          {!showSchedule && idx === 3 && (
                            <tr>
                              <td colSpan={4} className="text-center text-muted small">···</td>
                            </tr>
                          )}
                          <tr>
                            <td>{row.month}</td>
                            <td className="text-end money">{formatCurrency(row.principalComponent)}</td>
                            <td className="text-end money">{formatCurrency(row.interestComponent)}</td>
                            <td className="text-end money">{formatCurrency(row.balance)}</td>
                          </tr>
                        </Fragment>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
