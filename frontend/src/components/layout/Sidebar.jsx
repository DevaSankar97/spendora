import { NavLink } from 'react-router-dom';
import Icon from '../common/Icon';
import { useAuth } from '../../context/AuthContext';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: 'dashboard' },
  { to: '/net-worth', label: 'Net Worth', icon: 'budgets' },
  { to: '/expenses', label: 'Expenses', icon: 'expenses' },
  { to: '/budgets', label: 'Budgets', icon: 'budgets' },
  { to: '/recurring', label: 'Recurring', icon: 'recurring' },
  { to: '/loans', label: 'Loans', icon: 'loans' },
  { to: '/split-expenses', label: 'Split Expenses', icon: 'users' },
  { to: '/reports', label: 'Reports', icon: 'reports' },
  { to: '/profile', label: 'Profile', icon: 'profile' },
];

const TOOLS_ITEMS = [
  { to: '/loan-calculator', label: 'Home Loan Calculator', icon: 'loans' },
  { to: '/expense-planner', label: 'Expense Planner', icon: 'reports' },
  { to: '/debt-payoff', label: 'Debt Payoff Planner', icon: 'loans' },
];

const ADMIN_ITEMS = [
  { to: '/admin', label: 'Overview', icon: 'admin', end: true },
  { to: '/admin/users', label: 'Users', icon: 'users' },
  { to: '/admin/expenses', label: 'All Expenses', icon: 'expenses' },
  { to: '/admin/categories', label: 'Categories', icon: 'category' },
  { to: '/admin/payment-methods', label: 'Payment Methods', icon: 'category' },
  { to: '/admin/interest-rates', label: 'Interest Rates', icon: 'loans' },
];

export default function Sidebar({ collapsed, mobileOpen, onCloseMobile, onToggleCollapse }) {
  const { isAdmin, logout } = useAuth();

  return (
    <>
      {mobileOpen && <div className="sidebar-backdrop d-lg-none" onClick={onCloseMobile} />}
      <aside
        className={`sidebar ${collapsed ? 'collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`}
        aria-label="Primary navigation"
      >
        <div className="sidebar-brand">
          <span className="brand-dot" />
          {!collapsed && <span>Ledger</span>}
        </div>

        <nav className="sidebar-nav">
          {!collapsed && <div className="sidebar-section-label">Money</div>}
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
              onClick={onCloseMobile}
              title={item.label}
            >
              <Icon name={item.icon} />
              {!collapsed && <span>{item.label}</span>}
            </NavLink>
          ))}

          {!collapsed && <div className="sidebar-section-label">Tools</div>}
          {TOOLS_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
              onClick={onCloseMobile}
              title={item.label}
            >
              <Icon name={item.icon} />
              {!collapsed && <span>{item.label}</span>}
            </NavLink>
          ))}

          {isAdmin && (
            <>
              {!collapsed && <div className="sidebar-section-label">Admin</div>}
              {ADMIN_ITEMS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) => `sidebar-link admin-link ${isActive ? 'active' : ''}`}
                  onClick={onCloseMobile}
                  title={item.label}
                >
                  <Icon name={item.icon} />
                  {!collapsed && <span>{item.label}</span>}
                </NavLink>
              ))}
            </>
          )}
        </nav>

        <div className="sidebar-footer">
          <button
            type="button"
            className="sidebar-link w-100 border-0 bg-transparent text-start"
            onClick={logout}
            title="Log out"
          >
            <Icon name="logout" />
            {!collapsed && <span>Log out</span>}
          </button>
          <button
            type="button"
            className="sidebar-toggle mt-2 d-none d-lg-flex"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <Icon name="menu" size={16} />
          </button>
        </div>
      </aside>
    </>
  );
}
