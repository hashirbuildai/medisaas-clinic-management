import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  LayoutDashboard,
  Users,
  CalendarClock,
  Stethoscope,
  Receipt,
  UserCog,
  BarChart3,
  Settings,
  LogOut,
  Search,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  Plus,
  PlayCircle,
  CreditCard,
} from 'lucide-react';
import { useStore } from '../store';
import { canAccessRoute, formatRoleLabel } from '../utils';
import { navigate, softwarePath } from '../router';
import { Avatar } from './UI';

interface NavItem {
  label: string;
  shortLabel: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
  mobilePrimary?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', shortLabel: 'Home', path: '/dashboard', icon: LayoutDashboard, mobilePrimary: true },
  { label: 'Patients', shortLabel: 'Patients', path: '/patients', icon: Users, mobilePrimary: true },
  { label: 'Appointments', shortLabel: 'Queue', path: '/appointments', icon: CalendarClock, mobilePrimary: true },
  { label: 'Doctors & Schedule', shortLabel: 'Doctors', path: '/doctors', icon: Stethoscope },
  { label: 'Billing', shortLabel: 'Billing', path: '/billing', icon: Receipt, mobilePrimary: true },
  { label: 'Admins & Users', shortLabel: 'Users', path: '/staff', icon: UserCog },
  { label: 'Reports', shortLabel: 'Reports', path: '/reports', icon: BarChart3 },
  { label: 'Your Plan', shortLabel: 'Plan', path: '/your-plan', icon: CreditCard },
  { label: 'Settings', shortLabel: 'Settings', path: '/settings', icon: Settings },
];

export const BrandMark: React.FC<{
  collapsed?: boolean;
  logoUrl?: string;
  clinicName?: string;
  primaryColor?: string;
}> = ({ collapsed = false, logoUrl, clinicName, primaryColor }) => (
  <div className="flex items-center gap-2.5 min-w-0">
    {logoUrl ? (
      <img
        src={logoUrl}
        alt="Clinic logo"
        className="w-8 h-8 rounded-lg object-contain bg-white p-0.5 shrink-0"
      />
    ) : (
      <div
        className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
        style={{ backgroundColor: primaryColor || '#0F766E' }}
      >
        <Plus className="w-5 h-5 text-white stroke-[3]" />
      </div>
    )}
    {!collapsed && (
      <span className="font-display text-base font-extrabold tracking-tight text-white truncate max-w-[140px]">
        {clinicName || 'MediSaaS'}
      </span>
    )}
  </div>
);

export const AppLayout: React.FC<{
  currentPath: string;
  clinicSlug?: string;
  onOpenGuidance?: () => void;
  children: React.ReactNode;
}> = ({ currentPath, clinicSlug, onOpenGuidance, children }) => {
  const { state, dataMode, logout } = useStore();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  const user = state.currentUser;
  const role = user?.role || 'receptionist';
  const isDemo = dataMode !== 'api';
  const brandColor = state.settings.primaryColor || '#0F766E';
  const activeSlug = clinicSlug || user?.clinicSlug || state.settings.slug || '';

  const visibleNav = useMemo(
    () => NAV_ITEMS.filter((item) => canAccessRoute(role, item.path)),
    [role]
  );

  const mobileNav = useMemo(
    () => visibleNav.filter((item) => item.mobilePrimary).slice(0, 4),
    [visibleNav]
  );

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { patients: [], doctors: [], bills: [] };
    return {
      patients: state.patients
        .filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.phone.toLowerCase().includes(q) ||
            p.mrn.toLowerCase().includes(q)
        )
        .slice(0, 4),
      doctors: state.doctors
        .filter(
          (d) =>
            d.name.toLowerCase().includes(q) ||
            d.specialty.toLowerCase().includes(q)
        )
        .slice(0, 3),
      bills: state.bills
        .filter(
          (b) =>
            b.receiptNo.toLowerCase().includes(q) ||
            b.patientName.toLowerCase().includes(q)
        )
        .slice(0, 3),
    };
  }, [searchQuery, state.patients, state.doctors, state.bills]);

  const hasSearchHits =
    searchResults.patients.length > 0 ||
    searchResults.doctors.length > 0 ||
    searchResults.bills.length > 0;

  const isActive = (path: string) => {
    if (path === '/patients' && currentPath === '/patient/:id') return true;
    return currentPath === path;
  };

  const handleNavClick = (path: string) => {
    navigate(softwarePath(activeSlug, path));
    setMobileMenuOpen(false);
  };

  const handleLogout = () => {
    const slugForLogin = activeSlug;
    logout();
    if (slugForLogin) {
      navigate(`/software/${encodeURIComponent(slugForLogin)}/login`);
    } else {
      navigate('/');
    }
  };

  const handleGuidanceClick = () => {
    if (onOpenGuidance) onOpenGuidance();
    else navigate(softwarePath(activeSlug, '/guidance'));
  };

  return (
    <div className="min-h-screen flex bg-[#F4F7F9] text-slate-900">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 bg-[#0B1526] text-slate-300 sticky top-0 h-screen transition-[width] duration-200 border-r border-slate-800 no-print ${
          collapsed ? 'w-[76px]' : 'w-[248px]'
        }`}
      >
        <div
          className={`h-16 flex items-center border-b border-slate-800/80 shrink-0 ${
            collapsed ? 'justify-center px-3' : 'justify-between px-4'
          }`}
        >
          <a
            href={`#${softwarePath(activeSlug, '/dashboard')}`}
            className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 rounded-lg min-w-0"
          >
            <BrandMark
              collapsed={collapsed}
              logoUrl={state.settings.logoDataUrl}
              clinicName={state.settings.clinicName}
              primaryColor={brandColor}
            />
          </a>
          {!collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Collapse sidebar"
              className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer shrink-0"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          )}
        </div>

        {collapsed && (
          <div className="flex justify-center pt-3">
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              aria-label="Expand sidebar"
              className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Main navigation">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.path);
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => handleNavClick(item.path)}
                title={collapsed ? item.label : undefined}
                style={active ? { backgroundColor: `${brandColor}33` } : undefined}
                className={`w-full flex items-center gap-3 rounded-lg text-sm font-medium transition-colors min-h-[42px] cursor-pointer whitespace-nowrap ${
                  collapsed ? 'justify-center px-2' : 'px-3.5'
                } ${
                  active
                    ? 'text-white'
                    : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-800/80 p-3 space-y-2 shrink-0">
          {!collapsed && (
            <div className="px-3 py-2 rounded-lg bg-slate-900/90 border border-slate-800 text-xs text-slate-400">
              <div className="font-semibold text-teal-400">
                {isDemo ? 'Offline demo mode' : 'Cloudflare D1 + KV live'}
              </div>
              <div className="mt-0.5 truncate">
                {state.settings.logoInitials || 'MS'} · {state.settings.plan} · {state.settings.city}
              </div>
            </div>
          )}

          <div
            className={`flex items-center gap-2.5 px-2 py-1.5 ${
              collapsed ? 'justify-center' : ''
            }`}
          >
            <Avatar name={user?.name || 'User'} size="sm" className="border-slate-700 bg-slate-800 text-teal-300" />
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-white truncate">
                  {user?.name || 'Staff User'}
                </div>
                <div className="text-xs text-slate-400 truncate">{formatRoleLabel(role)}</div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleLogout}
            title={collapsed ? 'Logout' : undefined}
            className={`w-full flex items-center gap-3 rounded-lg text-sm font-medium text-slate-300 hover:text-white hover:bg-slate-800 transition-colors min-h-[40px] cursor-pointer ${
              collapsed ? 'justify-center px-2' : 'px-3.5'
            }`}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!collapsed && <span>Logout</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-slate-950/50 backdrop-blur-[2px] no-print"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            className="w-72 max-w-[85vw] h-full bg-[#0B1526] text-slate-200 flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-14 flex items-center justify-between px-4 border-b border-slate-800">
              <BrandMark
                logoUrl={state.settings.logoDataUrl}
                clinicName={state.settings.clinicName}
                primaryColor={brandColor}
              />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="p-2 text-slate-400 hover:text-white rounded-lg min-h-[40px] min-w-[40px] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
              {visibleNav.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.path);
                return (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => handleNavClick(item.path)}
                    style={active ? { backgroundColor: `${brandColor}33` } : undefined}
                    className={`w-full flex items-center gap-3 px-3.5 rounded-lg text-sm font-medium min-h-[46px] ${
                      active ? 'text-white' : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    <Icon className="w-5 h-5 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleGuidanceClick();
                }}
                className="w-full flex items-center gap-3 px-3.5 rounded-lg text-sm font-medium min-h-[46px] text-teal-300 hover:bg-slate-800"
              >
                <PlayCircle className="w-5 h-5 shrink-0" />
                <span>Guidance Video</span>
              </button>
            </nav>
            <div className="p-4 border-t border-slate-800 space-y-3">
              <div className="text-xs text-slate-400">
                <span className="text-teal-400 font-semibold">
                  {isDemo ? 'Offline demo mode' : 'Cloudflare D1 + KV live'}
                </span>{' '}
                · {state.settings.clinicName}
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-slate-800 text-white text-sm font-semibold min-h-[44px]"
              >
                <LogOut className="w-4 h-4" />
                Logout
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="sticky top-0 z-30 h-14 lg:h-16 bg-white border-b border-slate-200 px-3 sm:px-4 lg:px-6 flex items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1 max-w-xl">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 -ml-1 text-slate-600 hover:bg-slate-100 rounded-lg min-h-[40px] min-w-[40px] flex items-center justify-center shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="relative flex-1 min-w-0" ref={searchRef}>
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search patient, phone, MRN..."
                className="w-full pl-9 pr-3 py-2 text-base sm:text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600 min-h-[40px]"
              />
              {searchFocused && searchQuery.trim() && (
                <div className="absolute left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden z-40 max-h-80 overflow-y-auto">
                  {!hasSearchHits ? (
                    <div className="px-4 py-5 text-sm text-slate-500 text-center">
                      No matching records for "{searchQuery}"
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {searchResults.patients.length > 0 && (
                        <div className="p-2">
                          <div className="px-2 py-1 text-xs font-semibold text-slate-500">Patients</div>
                          {searchResults.patients.map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => {
                                setSearchFocused(false);
                                setSearchQuery('');
                                navigate(softwarePath(activeSlug, `/patient/${p.id}`));
                              }}
                              className="w-full flex items-center justify-between px-2.5 py-2 text-left text-sm hover:bg-slate-50 rounded-lg cursor-pointer"
                            >
                              <span className="font-medium text-slate-900 truncate">{p.name}</span>
                              <span className="text-xs font-mono text-slate-500 shrink-0 ml-2">{p.mrn}</span>
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.doctors.length > 0 && (
                        <div className="p-2">
                          <div className="px-2 py-1 text-xs font-semibold text-slate-500">Doctors</div>
                          {searchResults.doctors.map((d) => (
                            <button
                              key={d.id}
                              type="button"
                              onClick={() => {
                                setSearchFocused(false);
                                setSearchQuery('');
                                navigate(softwarePath(activeSlug, '/doctors'));
                              }}
                              className="w-full flex items-center justify-between px-2.5 py-2 text-left text-sm hover:bg-slate-50 rounded-lg cursor-pointer"
                            >
                              <span className="font-medium text-slate-900 truncate">{d.name}</span>
                              <span className="text-xs text-slate-500 shrink-0 ml-2">{d.specialty}</span>
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.bills.length > 0 && (
                        <div className="p-2">
                          <div className="px-2 py-1 text-xs font-semibold text-slate-500">Receipts</div>
                          {searchResults.bills.map((b) => (
                            <button
                              key={b.id}
                              type="button"
                              onClick={() => {
                                setSearchFocused(false);
                                setSearchQuery('');
                                navigate(softwarePath(activeSlug, '/billing'));
                              }}
                              className="w-full flex items-center justify-between px-2.5 py-2 text-left text-sm hover:bg-slate-50 rounded-lg cursor-pointer"
                            >
                              <span className="font-medium text-slate-900 truncate">{b.patientName}</span>
                              <span className="text-xs font-mono text-slate-500 shrink-0 ml-2">{b.receiptNo}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 text-sm shrink-0">
            {/* Permanent Guidance Video button — always visible for all roles */}
            <button
              type="button"
              onClick={handleGuidanceClick}
              title="Watch Guidance Video"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg border border-teal-200 bg-teal-50 hover:bg-teal-100 text-teal-800 text-xs font-semibold transition-colors cursor-pointer min-h-[40px] whitespace-nowrap"
            >
              <PlayCircle className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Guidance Video</span>
            </button>

            <div className="hidden md:flex items-center gap-2.5">
              {state.settings.logoDataUrl ? (
                <img
                  src={state.settings.logoDataUrl}
                  alt={state.settings.clinicName}
                  className="w-8 h-8 rounded-md object-contain border border-slate-200 bg-white p-0.5 shrink-0"
                />
              ) : (
                <div
                  className="w-7 h-7 rounded-md text-white text-xs font-bold flex items-center justify-center shrink-0"
                  style={{ backgroundColor: brandColor }}
                >
                  {(state.settings.logoInitials || 'MS').slice(0, 3).toUpperCase()}
                </div>
              )}
              <span className="font-semibold text-slate-900 truncate max-w-[160px] hidden xl:inline">
                {state.settings.clinicName}
              </span>
              <span className="px-2.5 py-1 rounded-md bg-slate-100 text-slate-800 border border-slate-200 text-xs font-semibold whitespace-nowrap">
                {formatRoleLabel(role)}
              </span>
            </div>
          </div>
        </header>

        {/* Page body */}
        <main className="flex-1 p-4 lg:p-6 pb-32 lg:pb-8 max-w-[1440px] w-full mx-auto overflow-x-hidden">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 h-16 bg-white border-t border-slate-200 grid grid-cols-5 items-center no-print pb-[env(safe-area-inset-bottom)]"
        aria-label="Mobile navigation"
      >
        {mobileNav.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.path);
          return (
            <button
              key={item.path}
              type="button"
              onClick={() => handleNavClick(item.path)}
              style={active ? { color: brandColor } : undefined}
              className={`flex flex-col items-center justify-center h-full min-h-[44px] gap-1 text-[11px] font-medium transition-colors ${
                active ? 'font-semibold' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="whitespace-nowrap">{item.shortLabel}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="flex flex-col items-center justify-center h-full min-h-[44px] gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-800"
        >
          <Menu className="w-5 h-5" />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
};
