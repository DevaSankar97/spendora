import { useAuth } from '../../context/AuthContext';
import Icon from '../common/Icon';

export default function Topbar({ onOpenMobile, title }) {
  const { user } = useAuth();
  const initials = user?.name
    ? user.name.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase()
    : 'U';

  return (
    <header className="topbar">
      <div className="d-flex align-items-center gap-3">
        <button
          type="button"
          className="btn btn-light d-lg-none p-2"
          onClick={onOpenMobile}
          aria-label="Open menu"
        >
          <Icon name="menu" />
        </button>
        <h1 className="h5 mb-0 display-font">{title}</h1>
      </div>
      <div className="d-flex align-items-center gap-3">
        <div className="text-end d-none d-sm-block">
          <div className="fw-semibold small">{user?.name}</div>
          <div className="text-muted" style={{ fontSize: '.75rem' }}>
            {user?.role === 'admin' ? 'Administrator' : 'Member'}
          </div>
        </div>
        <div className="avatar-circle">{initials}</div>
      </div>
    </header>
  );
}
