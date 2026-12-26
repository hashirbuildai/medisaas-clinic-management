import React, { useEffect, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { StoreProvider, useStore } from './store';
import { navigate, softwarePath, useHashRoute } from './router';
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
import { YourPlanPage } from './pages/YourPlanPage';
import { ClinicWebsitePage } from './pages/ClinicWebsitePage';
import { TokenStatusPage } from './pages/TokenStatusPage';
import { InboxPage } from './pages/InboxPage';
import { useRouteSeo } from './seo';

const PUBLIC_SALES_ROUTES = new Set(['/', '/pricing', '/checkout']);

const AppRoutes: React.FC = () => {
  const { state, showToast } = useStore();
  const route = useHashRoute();
  const user = state.currentUser;
  const [guidanceOpen, setGuidanceOpen] = useState(false);

  useRouteSeo(route.path);

  const isSalesPage = PUBLIC_SALES_ROUTES.has(route.path);
  const isPlatformAdminRoute = route.path === '/platform-admin';
  const isPublicClinicRoute =
    route.path === '/clinic/:slug' || route.path === '/clinic/:slug/token';
  const isPerClinicLogin = route.path === '/software/:slug/login';
  const isGenericLogin = route.path === '/login';
  const isAuthPage = isPerClinicLogin || isGenericLogin || route.path === '/signup';
  const activeSlug = route.clinicSlug || user?.clinicSlug || state.settings.slug || '';

  useEffect(() => {
    // Generic #/login redirects to sales site with clear guidance to use per-clinic software link
    if (isGenericLogin && !user) {
      showToast('Use your clinic software link (e.g. #/software/your-clinic/login)', 'info');
      navigate('/');
      return;
    }
    if (isSalesPage || isPlatformAdminRoute || isPublicClinicRoute) return;
    if (!user && !isAuthPage) {
      if (route.clinicSlug) {
        navigate(`/software/${encodeURIComponent(route.clinicSlug)}/login`);
      } else {
        showToast('Use your clinic software link (e.g. #/software/your-clinic/login)', 'info');
        navigate('/');
      }
    } else if (user && isAuthPage) {
      if (user.role === 'platform_admin') {
        navigate('/platform-admin');
      } else if (user.mustChangePassword) {
        navigate(softwarePath(activeSlug, '/change-credentials'));
      } else {
        navigate(softwarePath(activeSlug, '/dashboard'));
      }
    } else if (user && user.role === 'platform_admin' && !isPlatformAdminRoute) {
      navigate('/platform-admin');
    }
  }, [
    user,
    isAuthPage,
    isGenericLogin,
    isSalesPage,
    isPlatformAdminRoute,
    isPublicClinicRoute,
    route.path,
    route.clinicSlug,
    activeSlug,
    showToast,
  ]);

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
    if (isPerClinicLogin) return <LoginPage clinicSlug={route.clinicSlug || ''} />;
    return <LandingPage />;
  }

  // Guard against accessing another clinic's software URL while signed in
  if (
    route.clinicSlug &&
    user.role !== 'platform_admin' &&
    user.clinicSlug &&
    user.clinicSlug.toLowerCase() !== route.clinicSlug.toLowerCase()
  ) {
    return (
      <>
        <AppLayout
          currentPath={route.path}
          clinicSlug={user.clinicSlug}
          onOpenGuidance={() => setGuidanceOpen(true)}
        >
          <div className="bg-white rounded-xl border border-slate-200 p-8">
            <EmptyState
              icon={<ShieldAlert className="w-6 h-6 text-amber-600" />}
              title="Different clinic portal"
              description={`You are currently signed in to "${user.clinicSlug}". Please return to your own clinic dashboard or log out to switch clinics.`}
              action={
                <button
                  type="button"
                  onClick={() => navigate(softwarePath(user.clinicSlug || '', '/dashboard'))}
                  className={btnPrimary}
                >
                  Go to My Clinic
                </button>
              }
            />
          </div>
        </AppLayout>
        <GuidanceVideoModal open={guidanceOpen} onClose={() => setGuidanceOpen(false)} />
      </>
    );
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
        <AppLayout
          currentPath={route.path}
          clinicSlug={activeSlug}
          onOpenGuidance={() => setGuidanceOpen(true)}
        >
          <div className="bg-white rounded-xl border border-slate-200 p-8">
            <EmptyState
              icon={<ShieldAlert className="w-6 h-6 text-amber-600" />}
              title="Access restricted"
              description={`Your current role (${formatRoleLabel(user.role)}) does not have permission to view this section.`}
              action={
                <button
                  type="button"
                  onClick={() => navigate(softwarePath(activeSlug, '/dashboard'))}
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
    case '/inbox':
      page = <InboxPage />;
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
    case '/your-plan':
      page = <YourPlanPage />;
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
      <AppLayout
        currentPath={route.path}
        clinicSlug={activeSlug}
        onOpenGuidance={() => setGuidanceOpen(true)}
      >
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
