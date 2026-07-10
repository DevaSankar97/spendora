import { useEffect, useState, useCallback } from 'react';
import { toast } from 'react-toastify';
import { getReport, exportCsv } from '../api/reports';
import CategoryDoughnut from '../components/dashboard/CategoryDoughnut';
import Spinner from '../components/common/Spinner';
import EmptyState from '../components/common/EmptyState';
import Icon from '../components/common/Icon';
import { formatCurrency } from '../utils/format';
import { downloadBlob } from '../utils/download';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const currentYear = new Date().getFullYear();
const YEARS = Array.from({ length: 6 }, (_, i) => currentYear - i);

export default function Reports() {
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [year, setYear] = useState(currentYear);
  const [report, setReport] = useState({ breakdown: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    getReport({ month, year })
      .then((res) => {
        const data = res.data?.data || res.data || {};
        setReport({ breakdown: data.breakdown || [], total: data.total || 0 });
      })
      .catch(() => setReport({ breakdown: [], total: 0 }))
      .finally(() => setLoading(false));
  }, [month, year]);

  useEffect(() => {
    load();
  }, [load]);

  const handleExport = async () => {
    setExporting(true);
    try {
      const res = await exportCsv({ month, year });
      downloadBlob(res.data, `expense-report-${year}-${String(month).padStart(2, '0')}.csv`);
      toast.success('Export started — check your downloads.');
    } catch (err) {
      toast.error('Could not export report. Please try again.');
    } finally {
      setExporting(false);
    }
  };

  const handlePrint = () => window.print();

  return (
    <div>
      <div className="card mb-4 no-print">
        <div className="card-body d-flex flex-wrap align-items-end gap-3 justify-content-between">
          <div className="d-flex gap-3">
            <div>
              <label htmlFor="month" className="form-label small fw-semibold">Month</label>
              <select id="month" className="form-select" value={month} onChange={(e) => setMonth(Number(e.target.value))}>
                {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="year" className="form-label small fw-semibold">Year</label>
              <select id="year" className="form-select" value={year} onChange={(e) => setYear(Number(e.target.value))}>
                {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            </div>
          </div>
          <div className="d-flex gap-2">
            <button type="button" className="btn btn-light d-flex align-items-center gap-2" onClick={handlePrint}>
              <Icon name="reports" size={17} />
              Print / Save as PDF
            </button>
            <button type="button" className="btn btn-secondary d-flex align-items-center gap-2" onClick={handleExport} disabled={exporting}>
              <Icon name="download" size={17} />
              {exporting ? 'Exporting…' : 'Export CSV'}
            </button>
          </div>
        </div>
      </div>

      <div className="mb-4 d-none d-print-block">
        <h1 className="h4 display-font">Expense report — {MONTHS[month - 1]} {year}</h1>
      </div>

      {loading ? (
        <Spinner full label="Loading report…" />
      ) : report.breakdown.length === 0 ? (
        <EmptyState icon="reports" title="No data for this period" message="Try selecting a different month or year." />
      ) : (
        <div className="row g-4">
          <div className="col-lg-5">
            <div className="card h-100">
              <div className="card-body">
                <h2 className="h6 display-font mb-3">Category breakdown</h2>
                <CategoryDoughnut data={report.breakdown} />
              </div>
            </div>
          </div>
          <div className="col-lg-7">
            <div className="card h-100">
              <div className="card-body">
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <h2 className="h6 display-font mb-0">Details</h2>
                  <span className="money fw-semibold">{formatCurrency(report.total)} total</span>
                </div>
                <div className="table-responsive">
                  <table className="table app-table align-middle">
                    <thead>
                      <tr>
                        <th>Category</th>
                        <th className="text-end">Amount</th>
                        <th className="text-end">% of total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.breakdown.map((row) => (
                        <tr key={row.category}>
                          <td>{row.category}</td>
                          <td className="text-end money">{formatCurrency(row.amount)}</td>
                          <td className="text-end text-muted">
                            {report.total > 0 ? `${((row.amount / report.total) * 100).toFixed(1)}%` : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
