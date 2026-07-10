import { useEffect, useState } from 'react';
import Icon from '../common/Icon';
import { resolveReceiptUrl } from '../../utils/resolveReceiptUrl';
import { SUPPORTED_CURRENCIES } from '../../utils/format';
import { useAuth } from '../../context/AuthContext';

const DEFAULT_FORM = {
  amount: '',
  category: '',
  description: '',
  date: new Date().toISOString().slice(0, 10),
  paymentMethod: '',
  tags: '',
};

export default function ExpenseForm({ show, onClose, onSubmit, categories = [], paymentMethods = [], initialData, submitting }) {
  const { user } = useAuth();
  const [form, setForm] = useState(DEFAULT_FORM);
  const [errors, setErrors] = useState({});
  const [receiptFile, setReceiptFile] = useState(null);
  const [receiptPreview, setReceiptPreview] = useState(null);

  const currencySymbol = SUPPORTED_CURRENCIES.find((c) => c.code === (user?.currency || 'INR'))?.symbol || '$';

  useEffect(() => {
    if (initialData) {
      setForm({
        amount: initialData.amount ?? '',
        category: initialData.category?._id ?? initialData.category ?? '',
        description: initialData.description ?? '',
        date: initialData.date ? initialData.date.slice(0, 10) : DEFAULT_FORM.date,
        paymentMethod: initialData.paymentMethod?._id ?? initialData.paymentMethod ?? '',
        tags: Array.isArray(initialData.tags) ? initialData.tags.join(', ') : (initialData.tags ?? ''),
      });
      setReceiptPreview(resolveReceiptUrl(initialData.receiptUrl) || null);
    } else {
      setForm(DEFAULT_FORM);
      setReceiptPreview(null);
    }
    setReceiptFile(null);
    setErrors({});
  }, [initialData, show]);

  if (!show) return null;

  const handleChange = (e) => {
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
  };

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setReceiptFile(file);
    setReceiptPreview(URL.createObjectURL(file));
  };

  const validate = () => {
    const errs = {};
    if (!form.amount || Number(form.amount) <= 0) errs.amount = 'Enter an amount greater than 0.';
    if (!form.category) errs.category = 'Select a category.';
    if (!form.date) errs.date = 'Select a date.';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;

    const tagsArray = form.tags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    if (receiptFile) {
      const fd = new FormData();
      fd.append('amount', form.amount);
      fd.append('category', form.category);
      fd.append('description', form.description);
      fd.append('date', form.date);
      fd.append('paymentMethod', form.paymentMethod);
      fd.append('tags', JSON.stringify(tagsArray));
      fd.append('receipt', receiptFile);
      onSubmit(fd);
    } else {
      onSubmit({
        amount: Number(form.amount),
        category: form.category,
        description: form.description,
        date: form.date,
        paymentMethod: form.paymentMethod,
        tags: tagsArray,
      });
    }
  };

  return (
    <>
      <div className="slide-over-backdrop" onClick={onClose} />
      <div className="slide-over" role="dialog" aria-modal="true" aria-labelledby="expense-form-title">
        <div className="d-flex align-items-center justify-content-between p-4 border-bottom">
          <h2 id="expense-form-title" className="h5 display-font mb-0">
            {initialData ? 'Edit expense' : 'Add expense'}
          </h2>
          <button type="button" className="btn btn-light p-2" onClick={onClose} aria-label="Close">
            <Icon name="close" size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="d-flex flex-column flex-grow-1 overflow-auto">
          <div className="p-4 flex-grow-1 overflow-auto">
            <div className="mb-3">
              <label htmlFor="amount" className="form-label small fw-semibold">Amount</label>
              <div className="input-group">
                <span className="input-group-text">{currencySymbol}</span>
                <input
                  id="amount"
                  name="amount"
                  type="number"
                  step="0.01"
                  min="0"
                  className={`form-control ${errors.amount ? 'is-invalid' : ''}`}
                  value={form.amount}
                  onChange={handleChange}
                  placeholder="0.00"
                />
              </div>
              {errors.amount && <div className="text-danger small mt-1">{errors.amount}</div>}
            </div>

            <div className="mb-3">
              <label htmlFor="category" className="form-label small fw-semibold">Category</label>
              <select
                id="category"
                name="category"
                className={`form-select ${errors.category ? 'is-invalid' : ''}`}
                value={form.category}
                onChange={handleChange}
              >
                <option value="">Select a category…</option>
                {categories.map((c) => (
                  <option key={c.id || c._id || c} value={c._id || c.id || c}>
                    {c.name || c}
                  </option>
                ))}
              </select>
              {errors.category && <div className="text-danger small mt-1">{errors.category}</div>}
            </div>

            <div className="mb-3">
              <label htmlFor="description" className="form-label small fw-semibold">Description</label>
              <input
                id="description"
                name="description"
                type="text"
                className="form-control"
                value={form.description}
                onChange={handleChange}
                placeholder="e.g. Grocery run at Whole Foods"
              />
            </div>

            <div className="row g-3 mb-3">
              <div className="col-6">
                <label htmlFor="date" className="form-label small fw-semibold">Date</label>
                <input
                  id="date"
                  name="date"
                  type="date"
                  className={`form-control ${errors.date ? 'is-invalid' : ''}`}
                  value={form.date}
                  onChange={handleChange}
                />
                {errors.date && <div className="text-danger small mt-1">{errors.date}</div>}
              </div>
              <div className="col-6">
                <label htmlFor="paymentMethod" className="form-label small fw-semibold">Payment method</label>
                <select
                  id="paymentMethod"
                  name="paymentMethod"
                  className="form-select"
                  value={form.paymentMethod}
                  onChange={handleChange}
                >
                  <option value="">Select a payment method…</option>
                  {paymentMethods.map((pm) => (
                    <option key={pm.id || pm._id} value={pm._id || pm.id}>{pm.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mb-3">
              <label htmlFor="tags" className="form-label small fw-semibold">Tags <span className="text-muted fw-normal">(comma separated)</span></label>
              <input
                id="tags"
                name="tags"
                type="text"
                className="form-control"
                value={form.tags}
                onChange={handleChange}
                placeholder="e.g. work, travel"
              />
            </div>

            <div className="mb-3">
              <label className="form-label small fw-semibold">Receipt <span className="text-muted fw-normal">(optional)</span></label>
              <label
                htmlFor="receipt"
                className="d-flex flex-column align-items-center justify-content-center border rounded-3 p-3 text-muted"
                style={{ borderStyle: 'dashed', cursor: 'pointer', minHeight: 110 }}
              >
                {receiptPreview ? (
                  <img src={receiptPreview} alt="Receipt preview" style={{ maxHeight: 90, objectFit: 'contain' }} />
                ) : (
                  <>
                    <Icon name="upload" size={22} />
                    <span className="small mt-1">Click to upload an image</span>
                  </>
                )}
              </label>
              <input id="receipt" type="file" accept="image/*" className="d-none" onChange={handleFile} />
            </div>
          </div>

          <div className="p-4 border-top d-flex gap-2">
            <button type="button" className="btn btn-light flex-grow-1" onClick={onClose} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className="btn btn-secondary flex-grow-1" disabled={submitting}>
              {submitting ? 'Saving…' : initialData ? 'Save changes' : 'Add expense'}
            </button>
          </div>
        </form>
      </div>
    </>
  );
}
