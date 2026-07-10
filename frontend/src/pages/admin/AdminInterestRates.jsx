import { useEffect, useState, useCallback } from 'react';
import { toast } from 'react-toastify';
import {
  getAdminInterestPresets,
  createAdminInterestPreset,
  updateAdminInterestPreset,
  deleteAdminInterestPreset,
} from '../../api/admin';
import Spinner from '../../components/common/Spinner';
import EmptyState from '../../components/common/EmptyState';
import ConfirmModal from '../../components/common/ConfirmModal';
import Icon from '../../components/common/Icon';

const EMPTY_FORM = { name: '', interestType: 'percent_monthly', rate: '1' };

const rateLabel = (type) => {
  if (type === 'none') return null;
  if (type === 'fixed_monthly') return 'Flat amount / month';
  return '% per month';
};

const describe = (preset) => {
  if (preset.interestType === 'none') return 'No interest';
  if (preset.interestType === 'fixed_monthly') return `${preset.rate} / month (flat)`;
  return `${preset.rate}% / month`;
};

export default function AdminInterestRates() {
  const [presets, setPresets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(EMPTY_FORM);
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState(EMPTY_FORM);
  const [savingEdit, setSavingEdit] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    getAdminInterestPresets()
      .then((res) => setPresets(res.data?.data || res.data || []))
      .catch(() => setPresets([]))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error('Enter a preset name.');
      return;
    }
    setCreating(true);
    try {
      await createAdminInterestPreset({
        name: form.name.trim(),
        interestType: form.interestType,
        rate: form.interestType === 'none' ? 0 : Number(form.rate || 0),
      });
      toast.success('Interest preset created.');
      setForm(EMPTY_FORM);
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not create interest preset.');
    } finally {
      setCreating(false);
    }
  };

  const startEdit = (preset) => {
    setEditingId(preset.id || preset._id);
    setEditForm({ name: preset.name, interestType: preset.interestType, rate: String(preset.rate ?? '') });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditForm(EMPTY_FORM);
  };

  const saveEdit = async (preset) => {
    if (!editForm.name.trim()) {
      toast.error('Preset name cannot be empty.');
      return;
    }
    setSavingEdit(true);
    try {
      await updateAdminInterestPreset(preset.id || preset._id, {
        name: editForm.name.trim(),
        interestType: editForm.interestType,
        rate: editForm.interestType === 'none' ? 0 : Number(editForm.rate || 0),
      });
      toast.success('Interest preset updated.');
      cancelEdit();
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not update interest preset.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteAdminInterestPreset(pendingDelete.id || pendingDelete._id);
      toast.success('Interest preset deleted.');
      setPendingDelete(null);
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not delete interest preset.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="row g-4">
      <div className="col-lg-4">
        <div className="card">
          <div className="card-body">
            <h2 className="h6 display-font mb-3">Add global interest preset</h2>
            <form onSubmit={handleCreate}>
              <div className="mb-3">
                <label className="form-label small fw-semibold">Name</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="e.g. 1% per month"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                />
              </div>
              <div className="row g-2 mb-3">
                <div className="col-6">
                  <label className="form-label small fw-semibold">Type</label>
                  <select
                    className="form-select"
                    value={form.interestType}
                    onChange={(e) => setForm((f) => ({ ...f, interestType: e.target.value }))}
                  >
                    <option value="percent_monthly">% per month</option>
                    <option value="fixed_monthly">Flat / month</option>
                    <option value="none">No interest</option>
                  </select>
                </div>
                <div className="col-6">
                  <label className="form-label small fw-semibold">{rateLabel(form.interestType) || 'Rate'}</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    className="form-control"
                    value={form.rate}
                    onChange={(e) => setForm((f) => ({ ...f, rate: e.target.value }))}
                    disabled={form.interestType === 'none'}
                    placeholder={form.interestType === 'none' ? '—' : '0'}
                  />
                </div>
              </div>
              <button type="submit" className="btn btn-secondary w-100 d-flex align-items-center justify-content-center gap-2" disabled={creating}>
                <Icon name="plus" size={16} /> Add preset
              </button>
            </form>
            <div className="form-text mt-2">
              Tip: "100 rupees loan means 1 rupee interest" is 1% per month on the principal — that's the default preset.
            </div>
          </div>
        </div>
      </div>

      <div className="col-lg-8">
        <div className="card">
          <div className="card-body">
            <h2 className="h6 display-font mb-3">All interest presets</h2>
            {loading ? (
              <Spinner label="Loading interest presets…" />
            ) : presets.length === 0 ? (
              <EmptyState icon="loans" title="No interest presets yet" message="Add your first global preset to get started." />
            ) : (
              <ul className="list-unstyled mb-0">
                {presets.map((preset) => {
                  const id = preset.id || preset._id;
                  const isEditing = editingId === id;
                  return (
                    <li key={id} className="d-flex align-items-center justify-content-between py-2 border-bottom gap-2 flex-wrap">
                      {isEditing ? (
                        <div className="d-flex gap-2 flex-grow-1 flex-wrap">
                          <input
                            type="text"
                            className="form-control form-control-sm"
                            style={{ maxWidth: 180 }}
                            value={editForm.name}
                            onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
                            autoFocus
                          />
                          <select
                            className="form-select form-select-sm"
                            style={{ maxWidth: 140 }}
                            value={editForm.interestType}
                            onChange={(e) => setEditForm((f) => ({ ...f, interestType: e.target.value }))}
                          >
                            <option value="percent_monthly">% / month</option>
                            <option value="fixed_monthly">Flat / month</option>
                            <option value="none">No interest</option>
                          </select>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            className="form-control form-control-sm"
                            style={{ maxWidth: 100 }}
                            value={editForm.rate}
                            onChange={(e) => setEditForm((f) => ({ ...f, rate: e.target.value }))}
                            disabled={editForm.interestType === 'none'}
                          />
                        </div>
                      ) : (
                        <div>
                          <span className="chip bg-light">{preset.name}</span>
                          <span className="text-muted small ms-2">{describe(preset)}</span>
                        </div>
                      )}
                      <div className="d-flex gap-1">
                        {isEditing ? (
                          <>
                            <button type="button" className="btn btn-sm btn-secondary" onClick={() => saveEdit(preset)} disabled={savingEdit}>
                              <Icon name="check" size={15} />
                            </button>
                            <button type="button" className="btn btn-sm btn-light" onClick={cancelEdit}>
                              <Icon name="close" size={15} />
                            </button>
                          </>
                        ) : (
                          <>
                            <button type="button" className="btn btn-sm btn-light" onClick={() => startEdit(preset)} aria-label="Edit preset">
                              <Icon name="edit" size={15} />
                            </button>
                            <button type="button" className="btn btn-sm btn-light text-danger" onClick={() => setPendingDelete(preset)} aria-label="Delete preset">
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
        title="Delete this interest preset?"
        message={`"${pendingDelete?.name}" will be removed globally. Loans that already used it keep their own stored rate — editing or deleting a preset never changes existing loans.`}
        onConfirm={handleDelete}
        onCancel={() => setPendingDelete(null)}
        loading={deleting}
      />
    </div>
  );
}
