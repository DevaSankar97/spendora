const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const API_ORIGIN = API_URL.replace(/\/api\/?$/, '');

// Resolves a receipt path returned by the API into a fully-qualified URL.
// Absolute URLs (e.g. Cloudinary) are returned unchanged; relative paths
// (e.g. local uploads) are prefixed with the backend origin.
export const resolveReceiptUrl = (receiptUrl) => {
  if (!receiptUrl) return receiptUrl;
  if (/^https?:\/\//i.test(receiptUrl)) return receiptUrl;
  return receiptUrl.startsWith('/') ? `${API_ORIGIN}${receiptUrl}` : `${API_ORIGIN}/${receiptUrl}`;
};
