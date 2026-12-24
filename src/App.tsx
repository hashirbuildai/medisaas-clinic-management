import React, { useEffect } from 'react';
import { ShieldAlert } from 'lucide-react';
import { StoreProvider, useStore } from './store';
import { navigate, useHashRoute } from './router';
import { canAccessRoute } from './utils';
import { AppLayout } from './components/Layout';
import { ToastContainer } from './components/Toasts';
import { EmptyState, btnPrimary } from './components/UI';
import { LoginPage } from './pages/LoginPage';
import { SignupPage } from './pages/SignupPage';
import { DashboardPage } from './pages/DashboardPage';
import { PatientsPage } from './pages/PatientsPage';
import { PatientDetailPage } from './pages/PatientDetailPage';
import { AppointmentsPage } from './pages/AppointmentsPage';
import { DoctorsPage } from './pages/DoctorsPage';
import { BillingPage } from './pages/BillingPage';
import { StaffPage } from './pages/StaffPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';

const AppRoutes: React.FC = () => {
  const { state } = useStore();
  const route = useHashRoute();
  const user = state.currentUser;

  const isAuthPage = route.path === '/login' || route.path === '/signup';

  useEffect(() => {
    if (!user && !isAuthPage) {
      navigate('/login');
    } else if (user && (route.path === '/' || isAuthPage)) {
      navigate('/dashboard');
    }
  }, [user, isAuthPage, route.path]);

  if (!user) {
    if (route.path === '/signup') return <SignupPage />;
    return <LoginPage />;
  }

  if (!canAccessRoute(user.role, route.path)) {
    return (
      <AppLayout currentPath={route.path}>
        <div className="bg-white rounded-xl border border-slate-200 p-8">
          <EmptyState
            icon={<ShieldAlert className="w-6 h-6 text-amber-600" />}
            title="Access restricted"
            description={`Your current role (${user.role}) does not have permission to view this section.`}
            action={
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className={btnPrimary}
              >
                Return to Dashboard
              </button>
            }
          />
        </div>
      </AppLayout>
    );
  }

  let page: React.ReactNode;
  switch (route.path) {
    case '/dashboard':
      page = <DashboardPage />;
      break;
    case '/patients':
      page = <PatientsPage />;
      break;
    case '/patient/:id':
      page = <PatientDetailPage patientId={route.param || ''} />;
      break;
    case '/appointments':
      page = <AppointmentsPage />;
      break;
    case '/doctors':
      page = <DoctorsPage />;
      break;
    case '/billing':
      page = <BillingPage />;
      break;
    case '/staff':
      page = <StaffPage />;
      break;
    case '/reports':
      page = <ReportsPage />;
      break;
    case '/settings':
      page = <SettingsPage />;
      break;
    default:
      page = <DashboardPage />;
      break;
  }

  return <AppLayout currentPath={route.path}>{page}</AppLayout>;
};

export default function App() {
  return (
    <StoreProvider>
      <AppRoutes />
      <ToastContainer />
    </StoreProvider>
  );
}
