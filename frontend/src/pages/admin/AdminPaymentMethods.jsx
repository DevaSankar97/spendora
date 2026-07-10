import { useEffect, useState, useCallback } from 'react';
import { toast } from 'react-toastify';
import {
  getAdminPaymentMethods,
  createAdminPaymentMethod,
  updateAdminPaymentMethod,
  deleteAdminPaymentMethod,
} from '../../api/admin';
import Spinner from '../../components/common/Spinner';
import EmptyState from '../../components/common/EmptyState';
import ConfirmModal from '../../components/common/ConfirmModal';
import Icon from '../../components/common/Icon';

export default function AdminPaymentMethods() {
  const [methods, setMethods] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    getAdminPaymentMethods()
      .then((res) => setMethods(res.data?.data || res.data || []))
      .catch(() => setMethods([]))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!newName.trim()) {
      toast.error('Enter a payment method name.');
      return;
    }
    setCreating(true);
    try {
      await createAdminPaymentMethod({ name: newName.trim() });
      toast.success('Payment method created.');
      setNewName('');
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not create payment method.');
    } finally {
      setCreating(false);
    }
  };

  const startEdit = (pm) => {
    setEditingId(pm.id || pm._id);
    setEditingName(pm.name);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditingName('');
  };

  const saveEdit = async (pm) => {
    if (!editingName.trim()) {
      toast.error('Payment method name cannot be empty.');
      return;
    }
    setSavingEdit(true);
    try {
      await updateAdminPaymentMethod(pm.id || pm._id, { name: editingName.trim() });
      toast.success('Payment method updated.');
      cancelEdit();
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not update payment method.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteAdminPaymentMethod(pendingDelete.id || pendingDelete._id);
      toast.success('Payment method deleted.');
      setPendingDelete(null);
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not delete payment method.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="row g-4">
      <div className="col-lg-4">
        <div className="card">
          <div className="card-body">
            <h2 className="h6 display-font mb-3">Add global payment method</h2>
            <form onSubmit={handleCreate} className="d-flex gap-2">
              <input
                type="text"
                className="form-control"
                placeholder="e.g. UPI"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
              />
              <button type="submit" className="btn btn-secondary d-flex align-items-center" disabled={creating}>
                <Icon name="plus" size={18} />
              </button>
            </form>
          </div>
        </div>
      </div>

      <div className="col-lg-8">
        <div className="card">
          <div className="card-body">
            <h2 className="h6 display-font mb-3">All payment methods</h2>
            {loading ? (
              <Spinner label="Loading payment methods…" />
            ) : methods.length === 0 ? (
              <EmptyState icon="category" title="No payment methods yet" message="Add your first global payment method to get started." />
            ) : (
              <ul className="list-unstyled mb-0">
                {methods.map((pm) => {
                  const id = pm.id || pm._id;
                  const isEditing = editingId === id;
                  return (
                    <li key={id} className="d-flex align-items-center justify-content-between py-2 border-bottom">
                      {isEditing ? (
                        <input
                          type="text"
                          className="form-control form-control-sm me-2"
                          style={{ maxWidth: 220 }}
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                          autoFocus
                        />
                      ) : (
                        <span className="chip bg-light">{pm.name}</span>
                      )}
                      <div className="d-flex gap-1">
                        {isEditing ? (
                          <>
                            <button type="button" className="btn btn-sm btn-secondary" onClick={() => saveEdit(pm)} disabled={savingEdit}>
                              <Icon name="check" size={15} />
                            </button>
                            <button type="button" className="btn btn-sm btn-light" onClick={cancelEdit}>
                              <Icon name="close" size={15} />
                            </button>
                          </>
                        ) : (
                          <>
                            <button type="button" className="btn btn-sm btn-light" onClick={() => startEdit(pm)} aria-label="Edit payment method">
                              <Icon name="edit" size={15} />
                            </button>
                            <button type="button" className="btn btn-sm btn-light text-danger" onClick={() => setPendingDelete(pm)} aria-label="Delete payment method">
                              <Icon name="trash" size={15} />
                            </button>
                          </>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>

      <ConfirmModal
        show={!!pendingDelete}
        title="Delete this payment method?"
        message={`"${pendingDelete?.name}" will be removed globally. Existing expenses keep their payment method label.`}
        onConfirm={handleDelete}
        onCancel={() => setPendingDelete(null)}
        loading={deleting}
      />
    </div>
  );
}
