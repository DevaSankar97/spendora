import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="d-flex flex-column align-items-center justify-content-center text-center" style={{ minHeight: '100vh', padding: '2rem' }}>
      <div className="display-font fw-800" style={{ fontSize: '5rem', color: 'var(--ink)', lineHeight: 1 }}>404</div>
      <h1 className="h4 mt-3 mb-2">Page not found</h1>
      <p className="text-muted mb-4">The page you're looking for doesn't exist or has moved.</p>
      <Link to="/dashboard" className="btn btn-secondary">Back to dashboard</Link>
    </div>
  );
}
