import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { getLoans } from '../api/loans';
import { formatCurrency } from '../utils/format';
import StatCard from '../components/common/StatCard';

// One loan's inputs to the payoff simulation, derived from its current
// computed status (see backend/src/services/loanService.js):
//   - balance: pendingPrincipal right now.
//   - minPayment: the amount that's owed each month WITHOUT any extra effort.
//     For a fixed-installment/EMI loan that's the installment amount, and
//     paying it DOES reduce the balance on schedule. For an open-ended
//     interest-only loan, the "minimum" is just the interest - paying only
//     that leaves the balance completely flat, same as in real life, so it
//     never gets paid off unless you throw extra money at the principal.
//   - monthlyRatePercent: only meaningful for percent_monthly interest-only
//     loans, used purely to RANK loans for the avalanche method. Installment
//     loans and fixed_monthly loans don't have a comparable "rate" so they
//     rank behind percent_monthly loans, ordered by balance as a tiebreak.
const buildSimInput = (loan) => {
  const balance = loan.pendingPrincipal || 0;
  if (loan.repaymentPlan === 'installments') {
    return {
      id: loan._id,
      name: loan.borrowerName,
      balance,
      minPayment: Math.min(loan.installmentAmount || 0, balance),
      monthlyRatePercent: 0,
      reducesWithMinPayment: true,
      kind: 'Installments',
    };
  }
  const monthlyInterest =
    loan.interestType === 'percent_monthly' ? loan.principalAmount * ((loan.interestRate || 0) / 100) : loan.interestType === 'fixed_monthly' ? loan.interestRate || 0 : 0;
  return {
    id: loan._id,
    name: loan.borrowerName,
    balance,
    minPayment: monthlyInterest,
    monthlyRatePercent: loan.interestType === 'percent_monthly' ? loan.interestRate || 0 : 0,
    reducesWithMinPayment: false,
    kind: 'Interest-only',
  };
};

const sortLoans = (loans, strategy) => {
  const copy = [...loans];
  if (strategy === 'avalanche') {
    copy.sort((a, b) => b.monthlyRatePercent - a.monthlyRatePercent || a.balance - b.balance);
  } else {
    copy.sort((a, b) => a.balance - b.balance);
  }
  return copy;
};

// Classic snowball/avalanche simulation: pay the minimum on everything every
// month, and pile all "extra" money onto whichever loan is first in the
// given priority order. Once that loan hits zero, its minimum AND the extra
// both roll onto the next loan in line. Capped at 600 months (50 years) as
// a safety net for loans that can never be paid off from minimums alone
// (interest-only loans with no extra applied).
const simulate = (loans, extraPerMonth) => {
  const balances = new Map(loans.map((l) => [l.id, l.balance]));
  const payoffMonth = new Map();
  const order = loans.map((l) => l.id);
  let month = 0;
  const CAP = 600;

  while (order.some((id) => balances.get(id) > 0.01) && month < CAP) {
    month += 1;
    let extra = extraPerMonth;
    for (const id of order) {
      const loan = loans.find((l) => l.id === id);
      let bal = balances.get(id);
      if (bal <= 0.01) continue;

      let payment = Math.min(loan.minPayment, bal);
      if (loan.reducesWithMinPayment) {
        bal -= payment;
      }
      // Any loan currently at the front of the (still-unpaid) priority list
      // gets the extra money on top of its minimum.
      const isTarget = id === order.find((oid) => balances.get(oid) > 0.01);
      if (isTarget && extra > 0) {
        const applied = Math.min(extra, bal);
        bal -= applied;
        extra -= applied;
      }
      balances.set(id, Math.max(bal, 0));
      if (balances.get(id) <= 0.01 && !payoffMonth.has(id)) {
        payoffMonth.set(id, month);
      }
    }
  }

  const neverPaidOff = order.filter((id) => balances.get(id) > 0.01);
  return { payoffMonth, monthsToDebtFree: neverPaidOff.length > 0 ? null : month, neverPaidOff };
};

const monthsFromNow = (n) => {
  const d = new Date();
  d.setMonth(d.getMonth() + n);
  return d.toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
};

export default function DebtPayoffPlanner() {
  const [loans, setLoans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [strategy, setStrategy] = useState('avalanche');
  const [extra, setExtra] = useState('0');

  useEffect(() => {
    getLoans({ direction: 'taken', status: 'active' })
      .then((res) => setLoans(res.data?.data || []))
      .finally(() => setLoading(false));
  }, []);

  const simInputs = useMemo(() => loans.map(buildSimInput).filter((l) => l.balance > 0), [loans]);
  const ordered = useMemo(() => sortLoans(simInputs, strategy), [simInputs, strategy]);
  const result = useMemo(() => simulate(ordered, Number(extra || 0)), [ordered, extra]);

  const totalBalance = simInputs.reduce((sum, l) => sum + l.balance, 0);
  const totalMinPayments = simInputs.reduce((sum, l) => sum + l.minPayment, 0);
  const hasInterestOnlyStuck = result.neverPaidOff.length > 0 && Number(extra || 0) <= 0;

  if (loading) {
    return <div className="text-muted">Loading…</div>;
  }

  if (simInputs.length === 0) {
    return (
      <div className="card">
        <div className="card-body text-center py-5">
          <div className="text-muted mb-2">No active "loans I've taken" to plan around.</div>
          <Link to="/loans?direction=taken" className="small">Go to Loans I've taken</Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="row g-4 mb-1">
        <div className="col-lg-5">
          <div className="card">
            <div className="card-body">
              <h2 className="h6 display-font mb-3">Strategy</h2>
              <div className="btn-group w-100 mb-3" role="group">
                <button type="button" className={`btn btn-sm ${strategy === 'avalanche' ? 'btn-secondary' : 'btn-light'}`} onClick={() => setStrategy('avalanche')}>
                  Avalanche
                </button>
                <button type="button" className={`btn btn-sm ${strategy === 'snowball' ? 'btn-secondary' : 'btn-light'}`} onClick={() => setStrategy('snowball')}>
                  Snowball
                </button>
              </div>
              <div className="form-text mb-3">
                {strategy === 'avalanche'
                  ? 'Pay off the highest-interest loan first — saves the most money overall.'
                  : 'Pay off the smallest balance first — fewer loans to juggle, faster wins.'}
              </div>

              <label className="form-label small fw-semibold">Extra you can put toward debt each month</label>
              <div className="input-group mb-2">
                <span className="input-group-text">₹</span>
                <input type="number" min="0" className="form-control" value={extra} onChange={(e) => setExtra(e.target.value)} placeholder="0.00" />
              </div>
              <div className="form-text">
                On top of the {formatCurrency(totalMinPayments)}/month you're already required to pay across these loans. All of it goes to whichever loan is first in the order below; once that's paid off, the extra rolls to the next one.
              </div>

              {hasInterestOnlyStuck && (
                <div className="alert alert-warning small mt-3 mb-0">
                  {result.neverPaidOff.length} loan(s) are interest-only with no scheduled principal payment — without some extra amount, they'll never reach zero on minimums alone.
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="col-lg-7">
          <div className="row g-3 mb-3">
            <div className="col-sm-6">
              <StatCard
                label="Total remaining balance"
                value={<span className="money">{formatCurrency(totalBalance)}</span>}
                icon="loans"
                tone="negative"
                sub={`across ${simInputs.length} loan${simInputs.length === 1 ? '' : 's'}`}
              />
            </div>
            <div className="col-sm-6">
              <StatCard
                label="Debt-free by"
                value={result.monthsToDebtFree ? monthsFromNow(result.monthsToDebtFree) : '—'}
                icon="check"
                tone={result.monthsToDebtFree ? 'positive' : 'neutral'}
                sub={result.monthsToDebtFree ? `${result.monthsToDebtFree} months from now` : 'add extra to project a date'}
              />
            </div>
          </div>

          <div className="card">
            <div className="card-body">
              <h2 className="h6 display-font mb-3">Payoff order ({strategy})</h2>
              <div className="table-responsive">
                <table className="table app-table align-middle">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Lender</th>
                      <th>Type</th>
                      <th className="text-end">Balance</th>
                      <th className="text-end">Rate</th>
                      <th>Paid off</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ordered.map((loan, idx) => (
                      <tr key={loan.id}>
                        <td className="small text-muted">{idx + 1}</td>
                        <td className="small">{loan.name}</td>
                        <td className="small text-muted">{loan.kind}</td>
                        <td className="text-end money small">{formatCurrency(loan.balance)}</td>
                        <td className="text-end small text-muted">{loan.monthlyRatePercent ? `${loan.monthlyRatePercent}%/mo` : '—'}</td>
                        <td className="small">
                          {result.payoffMonth.has(loan.id) ? monthsFromNow(result.payoffMonth.get(loan.id)) : 'not projected'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="form-text mt-2">
                Projection only — it assumes payments continue on schedule and doesn't account for new loans, rate changes, or fees. Installment loans are treated as paying down at their fixed EMI regardless of extra applied elsewhere.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
