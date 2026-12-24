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
  Inbox,
  Bell,
  Send,
  CheckCheck,
} from 'lucide-react';
import { useStore } from '../store';
import { canAccessRoute, formatRoleLabel, formatShortDate, isClinicAdminRole } from '../utils';
import { navigate, softwarePath } from '../router';
import { NotificationAudience, NotificationPriority } from '../types';
import { Avatar, FormField, Modal, btnPrimary, btnSecondary, inputClass } from './UI';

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
  { label: 'Inbox', shortLabel: 'Inbox', path: '/inbox', icon: Inbox },
  { label: 'Doctors & Schedule', shortLabel: 'Doctors', path: '/doctors', icon: Stethoscope },
  { label: 'Billing', shortLabel: 'Billing', path: '/billing', icon: Receipt, mobilePrimary: true },
  { label: 'Admins & Users', shortLabel: 'Users', path: '/staff', icon: UserCog },
  { label: 'Reports', shortLabel: 'Reports', path: '/reports', icon: BarChart3 },
  { label: 'Your Plan', shortLabel: 'Plan', path: '/your-plan', icon: CreditCard },
  { label: 'Settings', shortLabel: 'Settings', path: '/settings', icon: Settings },
];

const AUDIENCE_OPTIONS: Array<{ value: NotificationAudience; label: string }> = [
  { value: 'all_staff', label: 'All Clinic Staff' },
  { value: 'doctors', label: 'All Doctors' },
  { value: 'admins', label: 'Admins & Super Admin' },
  { value: 'receptionists', label: 'Receptionists' },
  { value: 'front_desk', label: 'Front Desk (Admins + Receptionists)' },
  { value: 'specific_user', label: 'Specific Staff Member' },
];

const PRIORITY_OPTIONS: NotificationPriority[] = ['Normal', 'High', 'Urgent'];

const LINK_OPTIONS = [
  { value: '', label: 'None (Information only)' },
  { value: '/inbox', label: 'Clinic Inbox / Send to Admin' },
  { value: '/appointments', label: 'Appointments & Token Queue' },
  { value: '/billing', label: 'Billing & Receipts' },
  { value: '/dashboard', label: 'Clinic Dashboard' },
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
  const {
    state,
    dataMode,
    logout,
    inboxUnreadCount,
    notificationUnreadCount,
    visibleNotifications,
    notificationRecipients,
    markNotificationRead,
    markAllNotificationsRead,
    sendBroadcastNotification,
  } = useStore();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  // Notification Bell popover & Broadcast Modal
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const [broadcastOpen, setBroadcastOpen] = useState(false);
  const [bTitle, setBTitle] = useState('');
  const [bMessage, setBMessage] = useState('');
  const [bAudience, setBAudience] = useState<NotificationAudience>('all_staff');
  const [bTargetUserId, setBTargetUserId] = useState('');
  const [bPriority, setBPriority] = useState<NotificationPriority>('Normal');
  const [bLink, setBLink] = useState('');
  const [bError, setBError] = useState('');
  const [bSending, setBSending] = useState(false);

  const user = state.currentUser;
  const role = user?.role || 'receptionist';
  const canBroadcast = isClinicAdminRole(role);
  const isDemo = dataMode !== 'api';
  const brandColor = state.settings.primaryColor || '#0F766E';
  const activeSlug = clinicSlug || user?.clinicSlug || state.settings.slug || '';

  const visibleNav = useMemo(
    () =>
      NAV_ITEMS.filter((item) => canAccessRoute(role, item.path)).map((item) =>
        item.path === '/inbox'
          ? {
              ...item,
              label: role === 'doctor' ? 'Send to Admin' : 'Inbox',
              shortLabel: role === 'doctor' ? 'Send' : 'Inbox',
            }
          : item
      ),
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
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNotifOpen(false);
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKey);
    };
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

  const openBroadcastModal = () => {
    setNotifOpen(false);
    setBTitle('');
    setBMessage('');
    setBAudience('all_staff');
    setBTargetUserId(notificationRecipients[0]?.id || '');
    setBPriority('Normal');
    setBLink('');
    setBError('');
    setBroadcastOpen(true);
  };

  const handleBroadcastSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBError('');
    if (!bTitle.trim() || !bMessage.trim()) {
      setBError('Title and message are required.');
      return;
    }
    if (bAudience === 'specific_user' && !bTargetUserId) {
      setBError('Select a specific staff member.');
      return;
    }
    setBSending(true);
    try {
      const res = await sendBroadcastNotification({
        title: bTitle.trim(),
        message: bMessage.trim(),
        audience: bAudience,
        targetUserId: bAudience === 'specific_user' ? bTargetUserId : undefined,
        priority: bPriority,
        link: bLink || undefined,
      });
      if (!res.ok) {
        setBError(res.error || 'Could not send notification.');
        return;
      }
      setBroadcastOpen(false);
    } finally {
      setBSending(false);
    }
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
            const showInboxBadge = item.path === '/inbox' && inboxUnreadCount > 0;
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => handleNavClick(item.path)}
                title={collapsed ? item.label : undefined}
                style={active ? { backgroundColor: `${brandColor}33` } : undefined}
                className={`relative w-full flex items-center gap-3 rounded-lg text-sm font-medium transition-colors min-h-[42px] cursor-pointer whitespace-nowrap ${
                  collapsed ? 'justify-center px-2' : 'px-3.5'
                } ${
                  active
                    ? 'text-white'
                    : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" />
                {!collapsed && <span className="truncate flex-1 text-left">{item.label}</span>}
                {showInboxBadge && (
                  <span
                    className={`inline-flex items-center justify-center rounded-full bg-teal-500 text-white font-mono text-[11px] font-bold tabular-nums ${
                      collapsed ? 'absolute top-1.5 right-2 min-w-[16px] h-4 px-1 text-[10px]' : 'min-w-[20px] h-5 px-1.5'
                    }`}
                  >
                    {inboxUnreadCount > 99 ? '99+' : inboxUnreadCount}
                  </span>
                )}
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
                const showInboxBadge = item.path === '/inbox' && inboxUnreadCount > 0;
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
                    <span className="flex-1 text-left">{item.label}</span>
                    {showInboxBadge && (
                      <span className="inline-flex items-center justify-center rounded-full bg-teal-500 text-white font-mono text-[11px] font-bold tabular-nums min-w-[20px] h-5 px-1.5">
                        {inboxUnreadCount}
                      </span>
                    )}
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
            {/* Notification Bell & Dropdown */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-label="Notifications"
                aria-expanded={notifOpen}
                className="relative inline-flex items-center justify-center p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition-colors cursor-pointer min-h-[40px] min-w-[40px]"
              >
                <Bell className="w-4 h-4" />
                {notificationUnreadCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white font-mono text-[10px] font-bold tabular-nums flex items-center justify-center border border-white">
                    {notificationUnreadCount > 99 ? '99+' : notificationUnreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div
                  role="dialog"
                  aria-label="Clinic notifications"
                  className="fixed sm:absolute left-3 right-3 sm:left-auto sm:right-0 top-16 sm:top-full sm:mt-2 sm:w-96 bg-white border border-slate-200 rounded-xl shadow-xl z-50 overflow-hidden"
                >
                  <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-100 bg-slate-50/70">
                    <div>
                      <div className="text-sm font-bold text-slate-900">Notifications</div>
                      <div className="text-[11px] text-slate-500 tabular-nums">
                        {notificationUnreadCount} unread
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {notificationUnreadCount > 0 && (
                        <button
                          type="button"
                          onClick={() => void markAllNotificationsRead()}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold text-teal-700 hover:bg-teal-50 cursor-pointer"
                        >
                          <CheckCheck className="w-3.5 h-3.5" />
                          Mark all read
                        </button>
                      )}
                      {canBroadcast && (
                        <button
                          type="button"
                          onClick={openBroadcastModal}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-teal-700 text-white text-xs font-semibold hover:bg-teal-800 cursor-pointer"
                        >
                          <Send className="w-3 h-3" />
                          Send
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
                    {visibleNotifications.length === 0 ? (
                      <div className="px-4 py-8 text-center text-sm text-slate-500">
                        No notifications yet.
                      </div>
                    ) : (
                      visibleNotifications.slice(0, 20).map((n) => (
                        <div
                          key={n.id}
                          className={`px-4 py-3 transition-colors ${
                            !n.read ? 'bg-teal-50/40' : 'bg-white'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                void markNotificationRead(n.id);
                                if (n.link) {
                                  setNotifOpen(false);
                                  navigate(softwarePath(activeSlug, n.link));
                                }
                              }}
                              className="text-left min-w-0 flex-1 cursor-pointer"
                            >
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {!n.read && (
                                  <span
                                    aria-hidden="true"
                                    className="w-2 h-2 rounded-full bg-teal-600 shrink-0"
                                  />
                                )}
                                <span className="text-xs font-bold text-slate-900">
                                  {n.title}
                                </span>
                                {n.priority !== 'Normal' && (
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
                                      n.priority === 'Urgent'
                                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                                        : 'bg-amber-50 text-amber-800 border-amber-200'
                                    }`}
                                  >
                                    {n.priority}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-slate-600 mt-1 line-clamp-2">
                                {n.message}
                              </p>
                              <div className="text-[11px] text-slate-400 mt-1">
                                {n.senderName ? `${n.senderName} · ` : ''}
                                {formatShortDate(n.createdAt)}
                              </div>
                            </button>
                            {!n.read && (
                              <button
                                type="button"
                                onClick={() => void markNotificationRead(n.id)}
                                className="text-[11px] font-semibold text-teal-700 hover:underline shrink-0 cursor-pointer py-1"
                              >
                                Mark read
                              </button>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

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

      {/* Admin Broadcast Notification Modal */}
      {canBroadcast && (
        <Modal
          open={broadcastOpen}
          onClose={() => setBroadcastOpen(false)}
          title="Send Staff Notification"
          subtitle="Broadcast an instant alert to clinic teams, doctors, or a specific staff member."
          size="md"
        >
          <form onSubmit={(e) => void handleBroadcastSubmit(e)} className="space-y-4">
            {bError && (
              <div className="px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
                {bError}
              </div>
            )}

            <FormField label="Title" required>
              <input
                type="text"
                value={bTitle}
                onChange={(e) => setBTitle(e.target.value)}
                placeholder="e.g. Morning Queue & Lab Timing Update"
                className={inputClass}
              />
            </FormField>

            <div className="grid sm:grid-cols-2 gap-4">
              <FormField label="Audience" required>
                <select
                  value={bAudience}
                  onChange={(e) => setBAudience(e.target.value as NotificationAudience)}
                  className={inputClass}
                >
                  {AUDIENCE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </FormField>
              <FormField label="Priority" required>
                <select
                  value={bPriority}
                  onChange={(e) => setBPriority(e.target.value as NotificationPriority)}
                  className={inputClass}
                >
                  {PRIORITY_OPTIONS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </FormField>
            </div>

            {bAudience === 'specific_user' && (
              <FormField label="Select Staff Member" required>
                <select
                  value={bTargetUserId}
                  onChange={(e) => setBTargetUserId(e.target.value)}
                  className={inputClass}
                >
                  {notificationRecipients.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({formatRoleLabel(r.role)})
                    </option>
                  ))}
                </select>
              </FormField>
            )}

            <FormField label="Message" required>
              <textarea
                rows={3}
                value={bMessage}
                onChange={(e) => setBMessage(e.target.value)}
                placeholder="Write clear instructions or clinic announcement..."
                className={inputClass}
              />
            </FormField>

            <FormField label="Destination Link (Optional)">
              <select
                value={bLink}
                onChange={(e) => setBLink(e.target.value)}
                className={inputClass}
              >
                {LINK_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </FormField>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setBroadcastOpen(false)}
                className={btnSecondary}
              >
                Cancel
              </button>
              <button type="submit" disabled={bSending} className={btnPrimary}>
                <Send className="w-4 h-4" />
                {bSending ? 'Sending...' : 'Send Notification'}
              </button>
            </div>
          </form>
        </Modal>
      )}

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
