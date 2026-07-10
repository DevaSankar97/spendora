import { useEffect, useState, useCallback } from 'react';
import { toast } from 'react-toastify';
import {
  getAdminCategories,
  createAdminCategory,
  updateAdminCategory,
  deleteAdminCategory,
} from '../../api/admin';
import Spinner from '../../components/common/Spinner';
import EmptyState from '../../components/common/EmptyState';
import ConfirmModal from '../../components/common/ConfirmModal';
import Icon from '../../components/common/Icon';

export default function AdminCategories() {
  const [categories, setCategories] = useState([]);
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
    getAdminCategories()
      .then((res) => setCategories(res.data?.data || res.data || []))
      .catch(() => setCategories([]))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!newName.trim()) {
      toast.error('Enter a category name.');
      return;
    }
    setCreating(true);
    try {
      await createAdminCategory({ name: newName.trim() });
      toast.success('Category created.');
      setNewName('');
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not create category.');
    } finally {
      setCreating(false);
    }
  };

  const startEdit = (cat) => {
    setEditingId(cat.id || cat._id);
    setEditingName(cat.name);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditingName('');
  };

  const saveEdit = async (cat) => {
    if (!editingName.trim()) {
      toast.error('Category name cannot be empty.');
      return;
    }
    setSavingEdit(true);
    try {
      await updateAdminCategory(cat.id || cat._id, { name: editingName.trim() });
      toast.success('Category updated.');
      cancelEdit();
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not update category.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteAdminCategory(pendingDelete.id || pendingDelete._id);
      toast.success('Category deleted.');
      setPendingDelete(null);
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not delete category.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="row g-4">
      <div className="col-lg-4">
        <div className="card">
          <div className="card-body">
            <h2 className="h6 display-font mb-3">Add global category</h2>
            <form onSubmit={handleCreate} className="d-flex gap-2">
              <input
                type="text"
                className="form-control"
                placeholder="e.g. Subscriptions"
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
            <h2 className="h6 display-font mb-3">All categories</h2>
            {loading ? (
              <Spinner label="Loading categories…" />
            ) : categories.length === 0 ? (
              <EmptyState icon="category" title="No categories yet" message="Add your first global category to get started." />
            ) : (
              <ul className="list-unstyled mb-0">
                {categories.map((c) => {
                  const id = c.id || c._id;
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
                        <span className="chip bg-light">{c.name}</span>
                      )}
                      <div className="d-flex gap-1">
                        {isEditing ? (
                          <>
                            <button type="button" className="btn btn-sm btn-secondary" onClick={() => saveEdit(c)} disabled={savingEdit}>
                              <Icon name="check" size={15} />
                            </button>
                            <button type="button" className="btn btn-sm btn-light" onClick={cancelEdit}>
                              <Icon name="close" size={15} />
                            </button>
                          </>
                        ) : (
                          <>
                            <button type="button" className="btn btn-sm btn-light" onClick={() => startEdit(c)} aria-label="Edit category">
                              <Icon name="edit" size={15} />
                            </button>
                            <button type="button" className="btn btn-sm btn-light text-danger" onClick={() => setPendingDelete(c)} aria-label="Delete category">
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
        title="Delete this category?"
        message={`"${pendingDelete?.name}" will be removed globally. Existing expenses keep their category label.`}
        onConfirm={handleDelete}
        onCancel={() => setPendingDelete(null)}
        loading={deleting}
      />
    </div>
  );
}
