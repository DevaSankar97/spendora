import { useEffect, useState, useCallback } from 'react';
import { toast } from 'react-toastify';
import { getAdminUsers, toggleUserActive, changeUserRole, deleteUser } from '../../api/admin';
import Spinner from '../../components/common/Spinner';
import EmptyState from '../../components/common/EmptyState';
import ConfirmModal from '../../components/common/ConfirmModal';
import Icon from '../../components/common/Icon';

const PAGE_SIZE = 10;

export default function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(() => {
    setLoading(true);
    getAdminUsers({ page, limit: PAGE_SIZE, search })
      .then((res) => {
        const body = res.data?.data ? res.data : { data: res.data, total: res.data?.length };
        setUsers(body.data || []);
        setTotal(body.total ?? body.data?.length ?? 0);
      })
      .catch(() => {
        setUsers([]);
        setTotal(0);
      })
      .finally(() => setLoading(false));
  }, [page, search]);

  useEffect(() => {
    load();
  }, [load]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const handleToggleActive = async (user) => {
    setBusyId(user.id || user._id);
    try {
      const nextActive = !user.isActive;
      await toggleUserActive(user.id || user._id, nextActive);
      toast.success(`${user.name} is now ${nextActive ? 'active' : 'inactive'}.`);
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not update user status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRoleChange = async (user, role) => {
    setBusyId(user.id || user._id);
    try {
      await changeUserRole(user.id || user._id, role);
      toast.success(`${user.name}'s role updated to ${role}.`);
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not update role.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteUser(pendingDelete.id || pendingDelete._id);
      toast.success('User deleted.');
      setPendingDelete(null);
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not delete user.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <div className="card mb-4">
        <div className="card-body">
          <div className="input-group" style={{ maxWidth: 360 }}>
            <span className="input-group-text"><Icon name="search" size={16} /></span>
            <input
              type="text"
              className="form-control"
              placeholder="Search by name or email…"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            />
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-body">
          {loading ? (
            <Spinner label="Loading users…" />
          ) : users.length === 0 ? (
            <EmptyState icon="users" title="No users found" message="Try a different search term." />
          ) : (
            <>
              <div className="table-responsive">
                <table className="table app-table align-middle">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Email</th>
                      <th>Role</th>
                      <th>Status</th>
                      <th className="text-end">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => {
                      const id = u.id || u._id;
                      return (
                        <tr key={id}>
                          <td className="fw-semibold">{u.name}</td>
                          <td className="text-muted">{u.email}</td>
                          <td>
                            <select
                              className="form-select form-select-sm"
                              style={{ width: 130 }}
                              value={u.role}
                              disabled={busyId === id}
                              onChange={(e) => handleRoleChange(u, e.target.value)}
                            >
                              <option value="user">User</option>
                              <option value="admin">Admin</option>
                            </select>
                          </td>
                          <td>
                            <span className={`chip ${u.isActive ? 'bg-positive-soft text-positive' : 'bg-negative-soft text-negative'}`}>
                              {u.isActive ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                          <td className="text-end">
                            <button
                              type="button"
                              className="btn btn-sm btn-light me-1"
                              disabled={busyId === id}
                              onClick={() => handleToggleActive(u)}
                            >
                              {u.isActive ? 'Deactivate' : 'Activate'}
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-light text-danger"
                              onClick={() => setPendingDelete(u)}
                              aria-label="Delete user"
                            >
                              <Icon name="trash" size={16} />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {totalPages > 1 && (
                <div className="d-flex justify-content-between align-items-center mt-3">
                  <span className="text-muted small">Page {page} of {totalPages}</span>
                  <div className="d-flex gap-2">
                    <button type="button" className="btn btn-sm btn-light" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                      Previous
                    </button>
                    <button type="button" className="btn btn-sm btn-light" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                      Next
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <ConfirmModal
        show={!!pendingDelete}
        title="Delete this user?"
        message={`This will permanently delete "${pendingDelete?.name}" and cannot be undone.`}
        onConfirm={handleDelete}
        onCancel={() => setPendingDelete(null)}
        loading={deleting}
      />
    </div>
  );
}
