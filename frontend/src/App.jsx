import { Routes, Route, Navigate } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

import ProtectedRoute from './routes/ProtectedRoute';
import AdminRoute from './routes/AdminRoute';
import AppLayout from './components/layout/AppLayout';
import PwaUpdatePrompt from './components/common/PwaUpdatePrompt';

import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import VerifyEmail from './pages/VerifyEmail';
import Dashboard from './pages/Dashboard';
import Expenses from './pages/Expenses';
import Budgets from './pages/Budgets';
import Recurring from './pages/Recurring';
import Loans from './pages/Loans';
import LoanDetail from './pages/LoanDetail';
import HomeLoanCalculator from './pages/HomeLoanCalculator';
import ExpensePlanner from './pages/ExpensePlanner';
import NetWorth from './pages/NetWorth';
import DebtPayoffPlanner from './pages/DebtPayoffPlanner';
import SplitExpenses from './pages/SplitExpenses';
import SplitExpenseDetail from './pages/SplitExpenseDetail';
import Reports from './pages/Reports';
import Profile from './pages/Profile';
import NotFound from './pages/NotFound';

import AdminLayout from './pages/admin/AdminLayout';
import AdminOverview from './pages/admin/AdminOverview';
import AdminUsers from './pages/admin/AdminUsers';
import AdminExpenses from './pages/admin/AdminExpenses';
import AdminCategories from './pages/admin/AdminCategories';
import AdminPaymentMethods from './pages/admin/AdminPaymentMethods';
import AdminInterestRates from './pages/admin/AdminInterestRates';

function App() {
  return (
    <>
      <PwaUpdatePrompt />
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password/:token" element={<ResetPassword />} />
        <Route path="/verify-email/:token" element={<VerifyEmail />} />

        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout title="Dashboard" />}>
            <Route path="/dashboard" element={<Dashboard />} />
          </Route>
          <Route element={<AppLayout title="Expenses" />}>
            <Route path="/expenses" element={<Expenses />} />
          </Route>
          <Route element={<AppLayout title="Budgets" />}>
            <Route path="/budgets" element={<Budgets />} />
          </Route>
          <Route element={<AppLayout title="Recurring Expenses" />}>
            <Route path="/recurring" element={<Recurring />} />
          </Route>
          <Route element={<AppLayout title="Loans" />}>
            <Route path="/loans" element={<Loans />} />
          </Route>
          <Route element={<AppLayout title="Loan Detail" />}>
            <Route path="/loans/:id" element={<LoanDetail />} />
          </Route>
          <Route element={<AppLayout title="Home Loan Calculator" />}>
            <Route path="/loan-calculator" element={<HomeLoanCalculator />} />
          </Route>
          <Route element={<AppLayout title="Expense Planner" />}>
            <Route path="/expense-planner" element={<ExpensePlanner />} />
          </Route>
          <Route element={<AppLayout title="Net Worth" />}>
            <Route path="/net-worth" element={<NetWorth />} />
          </Route>
          <Route element={<AppLayout title="Debt Payoff Planner" />}>
            <Route path="/debt-payoff" element={<DebtPayoffPlanner />} />
          </Route>
          <Route element={<AppLayout title="Split Expenses" />}>
            <Route path="/split-expenses" element={<SplitExpenses />} />
          </Route>
          <Route element={<AppLayout title="Split Expense Detail" />}>
            <Route path="/split-expenses/:id" element={<SplitExpenseDetail />} />
          </Route>
          <Route element={<AppLayout title="Reports" />}>
            <Route path="/reports" element={<Reports />} />
          </Route>
          <Route element={<AppLayout title="Profile" />}>
            <Route path="/profile" element={<Profile />} />
          </Route>

          <Route element={<AdminRoute />}>
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<AdminOverview />} />
              <Route path="users" element={<AdminUsers />} />
              <Route path="expenses" element={<AdminExpenses />} />
              <Route path="categories" element={<AdminCategories />} />
              <Route path="payment-methods" element={<AdminPaymentMethods />} />
              <Route path="interest-rates" element={<AdminInterestRates />} />
            </Route>
          </Route>
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>

      <ToastContainer
        position="top-right"
        autoClose={3000}
        newestOnTop
        theme="light"
      />
    </>
  );
}

export default App;
