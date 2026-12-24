import React, { useMemo, useState } from 'react';
import {
  UserPlus,
  CalendarPlus,
  ReceiptText,
  ArrowRight,
  PhoneCall,
  Users,
  CalendarClock,
  Wallet,
  Clock,
  Sparkles,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Inbox,
} from 'lucide-react';
import { useStore } from '../store';
import { navigate, softwarePath } from '../router';
import { formatDayLabel, formatPKR, formatPKTTime, offsetDateISO, todayISO } from '../utils';
import {
  AppointmentStatusBadge,
  Avatar,
  EmptyState,
  PageHeader,
  btnPrimary,
  btnSecondary,
} from '../components/UI';

export const DashboardPage: React.FC = () => {
  const {
    state,
    dataMode,
    lastSyncedAt,
    refreshAppointments,
    callNextToken,
    updateAppointmentStatus,
    resetDemoData,
    inboxUnreadCount,
  } = useStore();
  const [dismissEmptyBanner, setDismissEmptyBanner] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const isEmptyClinic = state.patients.length === 0 && state.doctors.length === 0;
  const isDemo = dataMode !== 'api';
  const today = todayISO();
  const user = state.currentUser;
  const isDoctor = user?.role === 'doctor' && Boolean(user.doctorId);
  const activeSlug = user?.clinicSlug || state.settings.slug || '';

  const todayAppointments = useMemo(() => {
    const list = state.appointments.filter((a) => a.date === today);
    if (isDoctor) {
      return list.filter((a) => a.doctorId === user?.doctorId);
    }
    return list;
  }, [state.appointments, today, isDoctor, user?.doctorId]);

  const activeTodayAppointments = useMemo(
    () => todayAppointments.filter((a) => a.status !== 'Cancelled'),
    [todayAppointments]
  );

  const waitingQueue = useMemo(
    () =>
      activeTodayAppointments
        .filter((a) => a.status === 'Waiting' || a.status === 'In Consultation')
        .sort((a, b) => {
          if (a.status === 'In Consultation' && b.status !== 'In Consultation') return -1;
          if (b.status === 'In Consultation' && a.status !== 'In Consultation') return 1;
          return a.tokenNumber - b.tokenNumber;
        }),
    [activeTodayAppointments]
  );

  const todayPatientsCount = useMemo(() => {
    const ids = new Set(activeTodayAppointments.map((a) => a.patientId));
    return ids.size;
  }, [activeTodayAppointments]);

  const todayIncome = useMemo(
    () =>
      state.bills
        .filter((b) => b.date === today)
        .reduce((sum, b) => sum + b.paidAmount, 0),
    [state.bills, today]
  );

  const pendingPayments = useMemo(
    () =>
      state.bills
        .filter((b) => b.status !== 'Paid')
        .reduce((sum, b) => sum + (b.totalAmount - b.paidAmount), 0),
    [state.bills]
  );

  const advanceSummary = useMemo(() => {
    let pendingCount = 0;
    let pendingAmount = 0;
    let verifiedTodayCount = 0;
    let verifiedTodayAmount = 0;

    for (const apt of state.appointments) {
      if (isDoctor && apt.doctorId !== user?.doctorId) continue;
      if (!isDoctor && apt.advanceRequired && apt.paymentStatus === 'advance_pending_verification') {
        pendingCount += 1;
        pendingAmount += Number(apt.advanceAmount || 0);
      }
      if (apt.paymentStatus === 'advance_verified') {
        const verifiedDate = (apt.advanceVerifiedAt || apt.date || '').slice(0, 10);
        if (verifiedDate === today) {
          verifiedTodayCount += 1;
          verifiedTodayAmount += Number(apt.advanceAmount || 0);
        }
      }
    }

    return { pendingCount, pendingAmount, verifiedTodayCount, verifiedTodayAmount };
  }, [state.appointments, isDoctor, user?.doctorId, today]);

  const weeklyBars = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, i) => offsetDateISO(i - 6));
    const totals = days.map((date) => {
      const amount = state.bills
        .filter((b) => b.date === date)
        .reduce((sum, b) => sum + b.paidAmount, 0);
      return {
        date,
        label: formatDayLabel(date),
        amount,
        isToday: date === today,
      };
    });
    const max = Math.max(...totals.map((t) => t.amount), 1);
    return { totals, max, weekSum: totals.reduce((s, t) => s + t.amount, 0) };
  }, [state.bills, today]);

  const recentPatients = useMemo(() => state.patients.slice(0, 5), [state.patients]);

  const upcomingAppointments = useMemo(
    () =>
      todayAppointments
        .filter((a) => a.status !== 'Cancelled')
        .sort((a, b) => a.time.localeCompare(b.time))
        .slice(0, 5),
    [todayAppointments]
  );

  const unpaidBookingsCount = useMemo(
    () =>
      state.appointments.filter(
        (a) =>
          a.status !== 'Cancelled' &&
          a.billingStatus !== 'paid' &&
          (!isDoctor || a.doctorId === user?.doctorId)
      ).length,
    [state.appointments, isDoctor, user?.doctorId]
  );

  const activeDoctor = isDoctor
    ? state.doctors.find((d) => d.id === user?.doctorId)
    : undefined;

  return (
    <div className="space-y-6">
      <PageHeader
        title={isDoctor && activeDoctor ? `${activeDoctor.name}'s Queue` : 'Clinic Overview'}
        description={`${state.settings.clinicName} · ${state.settings.city}${isDemo ? ' · Demo data' : ''}`}
        actions={
          <>
            <button
              type="button"
              onClick={() => navigate('/patients')}
              className={btnSecondary}
            >
              <UserPlus className="w-4 h-4" />
              Add Patient
            </button>
            <button
              type="button"
              onClick={() => navigate('/appointments')}
              className={btnSecondary}
            >
              <CalendarPlus className="w-4 h-4" />
              Book Appointment
            </button>
            <button
              type="button"
              onClick={() => navigate('/billing')}
              className={btnPrimary}
            >
              <ReceiptText className="w-4 h-4" />
              Create Bill
            </button>
          </>
        }
      />

      {/* Empty / Demo-Seed Choice for Newly Provisioned Clinics */}
      {isEmptyClinic && !dismissEmptyBanner && (
        <div className="bg-white border-2 border-teal-200 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display font-bold text-slate-900">
                Welcome to {state.settings.clinicName}
              </h2>
              <p className="text-sm text-slate-600 mt-0.5">
                Your clinic workspace is clean and ready. Start empty by adding your first doctor, or load sample Pakistani clinic data to explore right away.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/doctors')}
              className={btnPrimary}
            >
              Start Empty — Add Doctor
            </button>
            {isDemo && (
              <button
                type="button"
                onClick={() => {
                  resetDemoData();
                  setDismissEmptyBanner(true);
                }}
                className={btnSecondary}
              >
                Load Sample Demo Data
              </button>
            )}
            <button
              type="button"
              onClick={() => setDismissEmptyBanner(true)}
              className="px-3 py-2 text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Data Mode Notice Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm">
        <div className="flex flex-wrap items-center gap-2 text-slate-600">
          <span className="px-2 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200/70 text-xs font-semibold">
            {isDemo ? 'Offline demo mode' : 'Cloudflare D1'}
          </span>
          <span>
            {isDemo
              ? 'Demo data active. Changes save automatically in this browser.'
              : isDoctor
                ? 'Showing your personal token queue synced with your clinic database.'
                : 'Synced with your multi-tenant Cloudflare D1 clinic database.'}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {lastSyncedAt && (
            <span className="font-mono text-[11px] text-teal-700 tabular-nums">
              Last synced: {formatPKTTime(lastSyncedAt)} PKT
            </span>
          )}
          <button
            type="button"
            onClick={async () => {
              setRefreshing(true);
              try {
                await refreshAppointments();
              } finally {
                setRefreshing(false);
              }
            }}
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Sync
          </button>
          <button
            type="button"
            onClick={() => callNextToken(isDoctor ? user?.doctorId : undefined)}
            className="text-xs font-semibold text-teal-700 hover:text-teal-800 hover:underline whitespace-nowrap cursor-pointer min-h-[36px]"
          >
            Call next token now
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between text-slate-500 text-sm font-medium">
            <span>{isDoctor ? 'My Patients Today' : "Today's Patients"}</span>
            <Users className="w-4 h-4 text-teal-700" />
          </div>
          <div className="mt-3 text-3xl font-bold font-mono tabular-nums text-slate-900">
            {todayPatientsCount}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {state.patients.length} total registered
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between text-slate-500 text-sm font-medium">
            <span>Appointments Today</span>
            <CalendarClock className="w-4 h-4 text-teal-700" />
          </div>
          <div className="mt-3 text-3xl font-bold font-mono tabular-nums text-slate-900">
            {activeTodayAppointments.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {waitingQueue.filter((w) => w.status === 'Waiting').length} waiting ·{' '}
            {activeTodayAppointments.filter((a) => a.status === 'Completed').length} completed
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between text-slate-500 text-sm font-medium">
            <span>{isDoctor ? 'My Income Today' : "Today's Income"}</span>
            <Wallet className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="mt-3 text-2xl xl:text-3xl font-bold font-mono tabular-nums text-slate-900">
            {formatPKR(todayIncome)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {state.bills.filter((b) => b.date === today).length} receipts issued today
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between text-slate-500 text-sm font-medium">
            <span>{isDoctor ? 'My Pending Payments' : 'Pending Payments'}</span>
            <Clock className="w-4 h-4 text-amber-700" />
          </div>
          <div className="mt-3 text-2xl xl:text-3xl font-bold font-mono tabular-nums text-slate-900">
            {formatPKR(pendingPayments)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {state.bills.filter((b) => b.status !== 'Paid').length} unpaid or partial bills
          </div>
        </div>
      </div>

      {/* Advance Payment Tracking Strip */}
      <div className={`grid grid-cols-1 ${isDoctor ? '' : 'sm:grid-cols-2'} gap-4`}>
        {!isDoctor && (
          <button
            type="button"
            onClick={() => navigate('/appointments')}
            className="text-left bg-amber-50/70 hover:bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-center justify-between gap-4 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-10 h-10 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold uppercase tracking-wide text-amber-800">
                  Advance Pending Verification
                </div>
                <div className="mt-0.5 flex flex-wrap items-baseline gap-2">
                  <span className="text-xl font-bold font-mono tabular-nums text-slate-900">
                    {advanceSummary.pendingCount} {advanceSummary.pendingCount === 1 ? 'booking' : 'bookings'}
                  </span>
                  <span className="text-sm font-mono font-semibold text-amber-900 tabular-nums">
                    ({formatPKR(advanceSummary.pendingAmount)})
                  </span>
                </div>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-900 shrink-0">
              Review
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </button>
        )}

        <div className="bg-emerald-50/60 border border-emerald-200 rounded-xl p-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
                {isDoctor ? 'My Advance Verified Today' : 'Advance Verified Today'}
              </div>
              <div className="mt-0.5 flex flex-wrap items-baseline gap-2">
                <span className="text-xl font-bold font-mono tabular-nums text-slate-900">
                  {formatPKR(advanceSummary.verifiedTodayAmount)}
                </span>
                <span className="text-xs text-emerald-800 font-medium">
                  {advanceSummary.verifiedTodayCount} verified today
                </span>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate(softwarePath(activeSlug, '/reports'))}
            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-900 hover:underline shrink-0 cursor-pointer"
          >
            Reports
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Inbox & Unpaid Bookings Quick Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <button
          type="button"
          onClick={() => navigate(softwarePath(activeSlug, '/inbox'))}
          className="text-left bg-white hover:bg-slate-50 border border-slate-200 rounded-xl p-4 flex items-center justify-between gap-4 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-teal-50 text-teal-700 border border-teal-200/70 flex items-center justify-center shrink-0">
              <Inbox className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                {isDoctor ? 'Send to Admin & Replies' : 'Doctor Inbox & Treatment Reports'}
              </div>
              <div className="mt-0.5 flex items-baseline gap-2">
                <span className="text-xl font-bold font-mono tabular-nums text-slate-900">
                  {inboxUnreadCount} unread
                </span>
                <span className="text-xs text-slate-500">
                  {state.inboxMessages.length} total
                </span>
              </div>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 shrink-0">
            Open Inbox
            <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => navigate(softwarePath(activeSlug, '/billing'))}
          className="text-left bg-white hover:bg-slate-50 border border-slate-200 rounded-xl p-4 flex items-center justify-between gap-4 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 flex items-center justify-center shrink-0">
              <ReceiptText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Unpaid / Partial Bookings
              </div>
              <div className="mt-0.5 flex items-baseline gap-2">
                <span className="text-xl font-bold font-mono tabular-nums text-slate-900">
                  {unpaidBookingsCount} {unpaidBookingsCount === 1 ? 'booking' : 'bookings'}
                </span>
                <span className="text-xs text-slate-500">ready for billing</span>
              </div>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 shrink-0">
            Create Bill
            <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </button>
      </div>

      {/* Main Grid: Waiting Queue + Weekly Income Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Waiting Queue */}
        <section className="xl:col-span-7 bg-white rounded-xl border border-slate-200 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-100">
            <div>
              <h2 className="text-base font-bold text-slate-900">Live Token Queue</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {waitingQueue.length} active patients in queue today
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => callNextToken(isDoctor ? user?.doctorId : undefined)}
                className={btnPrimary}
              >
                <PhoneCall className="w-4 h-4" />
                Call Next Token
              </button>
            </div>
          </div>

          {waitingQueue.length === 0 ? (
            <EmptyState
              icon={<CalendarClock className="w-6 h-6" />}
              title="No patients waiting"
              description="All tokens for today are cleared. Book a walk-in or scheduled appointment."
              action={
                <button
                  type="button"
                  onClick={() => navigate('/appointments')}
                  className={btnSecondary}
                >
                  Book Appointment
                </button>
              }
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {waitingQueue.map((apt) => (
                <div
                  key={apt.id}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-lg flex flex-col items-center justify-center shrink-0 font-mono ${
                        apt.status === 'In Consultation'
                          ? 'bg-teal-700 text-white'
                          : 'bg-slate-100 text-slate-900'
                      }`}
                    >
                      <span className="text-[10px] leading-none opacity-80">TKN</span>
                      <span className="text-base font-bold leading-tight tabular-nums">
                        {apt.tokenNumber}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => navigate(`/patient/${apt.patientId}`)}
                        className="text-sm font-semibold text-slate-900 hover:text-teal-700 truncate block text-left cursor-pointer"
                      >
                        {apt.patientName}
                      </button>
                      <div className="text-xs text-slate-500 mt-0.5 truncate">
                        {apt.doctorName} · {apt.time} · {apt.reason}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                    <AppointmentStatusBadge status={apt.status} />
                    {apt.status === 'In Consultation' ? (
                      <button
                        type="button"
                        onClick={() => updateAppointmentStatus(apt.id, 'Completed')}
                        className="px-3 py-1.5 text-xs font-semibold rounded-md bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 cursor-pointer whitespace-nowrap"
                      >
                        Complete
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => updateAppointmentStatus(apt.id, 'In Consultation')}
                        className="px-3 py-1.5 text-xs font-semibold rounded-md bg-teal-50 text-teal-700 hover:bg-teal-100 border border-teal-200 cursor-pointer whitespace-nowrap"
                      >
                        Start
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Weekly Income Chart (CSS Bars) */}
        <section className="xl:col-span-5 bg-white rounded-xl border border-slate-200 p-5 flex flex-col">
          <div className="flex items-start justify-between gap-2 mb-6">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {isDoctor ? 'My Weekly Income' : 'Weekly Income'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">Last 7 days collected payments</p>
            </div>
            <div className="text-right">
              <div className="text-sm font-bold font-mono tabular-nums text-slate-900">
                {formatPKR(weeklyBars.weekSum)}
              </div>
              <div className="text-xs text-slate-500">7-day total</div>
            </div>
          </div>

          <div className="flex-1 flex items-end justify-between gap-2 sm:gap-3 min-h-[210px] pt-6 border-b border-slate-200 pb-2">
            {weeklyBars.totals.map((bar) => {
              const heightPct = bar.amount > 0 ? Math.max(10, Math.round((bar.amount / weeklyBars.max) * 100)) : 4;
              return (
                <div
                  key={bar.date}
                  className="flex-1 flex flex-col items-center justify-end h-full gap-2 group"
                  title={`${bar.date}: ${formatPKR(bar.amount)}`}
                >
                  <div className="text-[10px] font-mono tabular-nums text-slate-500 hidden sm:block">
                    {bar.amount > 0 ? `${Math.round(bar.amount / 1000)}k` : '0'}
                  </div>
                  <div className="w-full max-w-[40px] flex items-end h-[145px]">
                    <div
                      className={`w-full rounded-t-md transition-all duration-300 ${
                        bar.isToday
                          ? 'bg-teal-700'
                          : bar.amount > 0
                            ? 'bg-slate-800/80 group-hover:bg-teal-600'
                            : 'bg-slate-200'
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex items-center justify-between gap-2 sm:gap-3 pt-2.5">
            {weeklyBars.totals.map((bar) => (
              <div
                key={bar.date}
                className={`flex-1 text-center text-xs font-medium ${
                  bar.isToday ? 'text-teal-700 font-bold' : 'text-slate-500'
                }`}
              >
                {bar.isToday ? 'Today' : bar.label}
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Bottom Grid: Doctor Availability + Recent Patients + Upcoming */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Doctor Availability */}
        <section className="bg-white rounded-xl border border-slate-200">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <h2 className="text-base font-bold text-slate-900">Doctor Availability</h2>
            <button
              type="button"
              onClick={() => navigate('/doctors')}
              className="text-xs font-semibold text-teal-700 hover:underline flex items-center gap-1 cursor-pointer"
            >
              Schedule
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {state.doctors.map((doc) => {
              const docTodayCount = state.appointments.filter(
                (a) => a.doctorId === doc.id && a.date === today && a.status !== 'Cancelled'
              ).length;
              return (
                <div key={doc.id} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={doc.name} src={doc.avatarUrl} size="md" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 truncate">{doc.name}</div>
                      <div className="text-xs text-slate-500 truncate">
                        {doc.specialty} · {doc.room}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div
                      className={`text-xs font-semibold ${
                        doc.available ? 'text-emerald-700' : 'text-slate-500'
                      }`}
                    >
                      {doc.available ? 'Available' : 'Off duty'}
                    </div>
                    <div className="text-xs text-slate-500 font-mono tabular-nums">
                      {docTodayCount} tokens
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Recent Patients */}
        <section className="bg-white rounded-xl border border-slate-200">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <h2 className="text-base font-bold text-slate-900">Recent Patients</h2>
            <button
              type="button"
              onClick={() => navigate('/patients')}
              className="text-xs font-semibold text-teal-700 hover:underline flex items-center gap-1 cursor-pointer"
            >
              View all
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {recentPatients.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => navigate(`/patient/${p.id}`)}
                className="w-full px-5 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 text-left transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 truncate">{p.name}</div>
                  <div className="text-xs text-slate-500 mt-0.5 truncate">
                    {p.age}y {p.gender} · {p.city} · {p.bloodGroup}
                  </div>
                </div>
                <span className="text-xs font-mono text-slate-500 shrink-0">{p.mrn}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Upcoming Appointments */}
        <section className="bg-white rounded-xl border border-slate-200">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <h2 className="text-base font-bold text-slate-900">Today's Schedule</h2>
            <button
              type="button"
              onClick={() => navigate('/appointments')}
              className="text-xs font-semibold text-teal-700 hover:underline flex items-center gap-1 cursor-pointer"
            >
              Manage
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {upcomingAppointments.length === 0 ? (
              <div className="px-5 py-8 text-center text-sm text-slate-500">
                No appointments scheduled for today.
              </div>
            ) : (
              upcomingAppointments.map((apt) => (
                <div key={apt.id} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate">
                      {apt.patientName}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5 truncate">
                      {apt.time} · Token #{apt.tokenNumber} · {apt.doctorName}
                    </div>
                  </div>
                  <AppointmentStatusBadge status={apt.status} />
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
