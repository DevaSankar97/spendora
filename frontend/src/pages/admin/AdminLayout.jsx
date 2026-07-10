import { Outlet, useLocation } from 'react-router-dom';
import AppLayout from '../../components/layout/AppLayout';

const TITLES = {
  '/admin': 'Admin Overview',
  '/admin/users': 'Admin — Users',
  '/admin/expenses': 'Admin — All Expenses',
  '/admin/categories': 'Admin — Categories',
  '/admin/payment-methods': 'Admin — Payment Methods',
  '/admin/interest-rates': 'Admin — Interest Rates',
};

export default function AdminLayout() {
  const location = useLocation();
  const title = TITLES[location.pathname] || 'Admin';

  return (
    <AppLayout title={title}>
      <Outlet />
    </AppLayout>
  );
}
