import React, { useEffect, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { StoreProvider, useStore } from './store';
import { navigate, useHashRoute } from './router';
import { canAccessRoute, formatRoleLabel } from './utils';
import { AppLayout } from './components/Layout';
import { GuidanceVideoModal } from './components/GuidanceVideoModal';
import { ToastContainer } from './components/Toasts';
import { EmptyState, btnPrimary } from './components/UI';
import { LandingPage } from './pages/LandingPage';
import { PricingPage } from './pages/PricingPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { PlatformAdminPage } from './pages/PlatformAdminPage';
import { ChangeCredentialsPage } from './pages/ChangeCredentialsPage';
import { GuidanceVideoPage } from './pages/GuidanceVideoPage';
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
import { ClinicWebsitePage } from './pages/ClinicWebsitePage';
import { TokenStatusPage } from './pages/TokenStatusPage';

const PUBLIC_SALES_ROUTES = new Set(['/', '/pricing', '/checkout']);

const AppRoutes: React.FC = () => {
  const { state } = useStore();
  const route = useHashRoute();
  const user = state.currentUser;
  const [guidanceOpen, setGuidanceOpen] = useState(false);

  const isSalesPage = PUBLIC_SALES_ROUTES.has(route.path);
  const isPlatformAdminRoute = route.path === '/platform-admin';
  const isPublicClinicRoute =
    route.path === '/clinic/:slug' || route.path === '/clinic/:slug/token';
  const isAuthPage = route.path === '/login' || route.path === '/signup';

  useEffect(() => {
    if (isSalesPage || isPlatformAdminRoute || isPublicClinicRoute) return;
    if (!user && !isAuthPage) {
      navigate('/login');
    } else if (user && isAuthPage) {
      if (user.role === 'platform_admin') {
        navigate('/platform-admin');
      } else if (user.mustChangePassword) {
        navigate('/change-credentials');
      } else {
        navigate('/dashboard');
      }
    } else if (user && user.role === 'platform_admin' && !isPlatformAdminRoute) {
      navigate('/platform-admin');
    }
  }, [user, isAuthPage, isSalesPage, isPlatformAdminRoute, isPublicClinicRoute, route.path]);

  // Section 1: Public Sales Website
  if (route.path === '/') return <LandingPage />;
  if (route.path === '/pricing') return <PricingPage />;
  if (route.path === '/checkout') {
    return (
      <CheckoutPage
        initialPlan={route.query.plan}
        initialCycle={route.query.cycle}
      />
    );
  }
  if (isPlatformAdminRoute) return <PlatformAdminPage />;
  if (route.path === '/clinic/:slug') {
    return (
      <ClinicWebsitePage slug={route.param || ''} initialBook={route.query.book === '1'} />
    );
  }
  if (route.path === '/clinic/:slug/token') {
    return (
      <TokenStatusPage
        slug={route.param || ''}
        initialPhone={route.query.phone}
        initialToken={route.query.token}
      />
    );
  }

  // Auth pages
  if (!user) {
    if (route.path === '/signup') return <SignupPage />;
    return <LoginPage />;
  }

  // Forced first-login username & password change (cannot skip!)
  if (user.mustChangePassword && user.role !== 'platform_admin') {
    return (
      <>
        <ChangeCredentialsPage onOpenGuidance={() => setGuidanceOpen(true)} />
        <GuidanceVideoModal open={guidanceOpen} onClose={() => setGuidanceOpen(false)} />
      </>
    );
  }

  if (route.path === '/change-credentials') {
    return (
      <>
        <ChangeCredentialsPage onOpenGuidance={() => setGuidanceOpen(true)} />
        <GuidanceVideoModal open={guidanceOpen} onClose={() => setGuidanceOpen(false)} />
      </>
    );
  }

  if (!canAccessRoute(user.role, route.path)) {
    return (
      <>
        <AppLayout currentPath={route.path} onOpenGuidance={() => setGuidanceOpen(true)}>
          <div className="bg-white rounded-xl border border-slate-200 p-8">
            <EmptyState
              icon={<ShieldAlert className="w-6 h-6 text-amber-600" />}
              title="Access restricted"
              description={`Your current role (${formatRoleLabel(user.role)}) does not have permission to view this section.`}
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
        <GuidanceVideoModal open={guidanceOpen} onClose={() => setGuidanceOpen(false)} />
      </>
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
      page = <SettingsPage onOpenGuidance={() => setGuidanceOpen(true)} />;
      break;
    case '/guidance':
      page = <GuidanceVideoPage />;
      break;
    default:
      page = <DashboardPage />;
      break;
  }

  return (
    <>
      <AppLayout currentPath={route.path} onOpenGuidance={() => setGuidanceOpen(true)}>
        {page}
      </AppLayout>
      <GuidanceVideoModal open={guidanceOpen} onClose={() => setGuidanceOpen(false)} />
    </>
  );
};

export default function App() {
  return (
    <StoreProvider>
      <AppRoutes />
      <ToastContainer />
    </StoreProvider>
  );
}
