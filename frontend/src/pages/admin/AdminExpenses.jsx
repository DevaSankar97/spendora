import { useEffect, useState, useCallback } from 'react';
import { format } from 'date-fns';
import { getAdminExpenses, getAdminCategories } from '../../api/admin';
import Spinner from '../../components/common/Spinner';
import EmptyState from '../../components/common/EmptyState';
import { formatCurrency } from '../../utils/format';

export default function AdminExpenses() {
  const [expenses, setExpenses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ user: '', category: '', from: '', to: '' });

  const load = useCallback(() => {
    setLoading(true);
    const params = {};
    if (filters.user) params.user = filters.user;
    if (filters.category) params.category = filters.category;
    if (filters.from) params.dateFrom = filters.from;
    if (filters.to) params.dateTo = filters.to;

    getAdminExpenses(params)
      .then((res) => setExpenses(res.data?.data || res.data || []))
      .catch(() => setExpenses([]))
      .finally(() => setLoading(false));
  }, [filters]);

  useEffect(() => {
    getAdminCategories().then((res) => setCategories(res.data?.data || res.data || [])).catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleFilterChange = (e) => setFilters((f) => ({ ...f, [e.target.name]: e.target.value }));

  return (
    <div>
      <div className="card mb-4">
        <div className="card-body">
          <div className="row g-3 align-items-end">
            <div className="col-md-3">
              <label htmlFor="user" className="form-label small fw-semibold">User (name or email)</label>
              <input id="user" name="user" type="text" className="form-control" value={filters.user} onChange={handleFilterChange} placeholder="Search user…" />
            </div>
            <div className="col-md-3">
              <label htmlFor="category" className="form-label small fw-semibold">Category</label>
              <select id="category" name="category" className="form-select" value={filters.category} onChange={handleFilterChange}>
                <option value="">All categories</option>
                {categories.map((c) => (
                  <option key={c.id || c._id || c} value={c._id || c.id || c}>{c.name || c}</option>
                ))}
              </select>
            </div>
            <div className="col-md-3">
              <label htmlFor="from" className="form-label small fw-semibold">From</label>
              <input id="from" name="from" type="date" className="form-control" value={filters.from} onChange={handleFilterChange} />
            </div>
            <div className="col-md-3">
              <label htmlFor="to" className="form-label small fw-semibold">To</label>
              <input id="to" name="to" type="date" className="form-control" value={filters.to} onChange={handleFilterChange} />
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-body">
          {loading ? (
            <Spinner label="Loading all expenses…" />
          ) : expenses.length === 0 ? (
            <EmptyState icon="expenses" title="No expenses found" message="Try adjusting your filters." />
          ) : (
            <div className="table-responsive">
              <table className="table app-table align-middle">
                <thead>
                  <tr>
                    <th>User</th>
                    <th>Date</th>
                    <th>Description</th>
                    <th>Category</th>
                    <th className="text-end">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {expenses.map((e) => (
                    <tr key={e.id || e._id}>
                      <td>
                        <div className="fw-semibold small">{e.userName || e.user?.name}</div>
                        <div className="text-muted" style={{ fontSize: '.75rem' }}>{e.userEmail || e.user?.email}</div>
                      </td>
                      <td>{e.date ? format(new Date(e.date), 'MMM d, yyyy') : '—'}</td>
                      <td>{e.description || <span className="text-muted">No description</span>}</td>
                      <td><span className="chip bg-light">{e.category?.name || '—'}</span></td>
                      <td className="text-end money text-negative fw-semibold">-{formatCurrency(e.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
