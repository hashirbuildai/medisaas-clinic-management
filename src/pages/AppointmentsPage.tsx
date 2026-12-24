import React, { useEffect, useState, useMemo } from 'react';
import {
  CalendarPlus,
  PhoneCall,
  CalendarClock,
  Sparkles,
  Search,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Eye,
  Download,
  Wallet,
  ReceiptText,
} from 'lucide-react';
import { useStore } from '../store';
import { navigate, softwarePath } from '../router';
import { Appointment, AppointmentPaymentStatus, AppointmentSource, AppointmentStatus } from '../types';
import { formatPKR, formatPKTTime, formatShortDate, normalizePhoneDigits, todayISO } from '../utils';
import {
  AppointmentStatusBadge,
  EmptyState,
  FormField,
  Modal,
  PageHeader,
  btnDanger,
  btnPrimary,
  btnSecondary,
  inputClass,
} from '../components/UI';

const STATUS_FILTERS: ('All' | AppointmentStatus)[] = [
  'All',
  'Waiting',
  'In Consultation',
  'Completed',
  'Cancelled',
];

type PaymentFilter = 'All' | AppointmentPaymentStatus;

const PAYMENT_FILTERS: Array<{ value: PaymentFilter; label: string }> = [
  { value: 'All', label: 'All Payments' },
  { value: 'advance_verified', label: 'Advance Verified-Paid' },
  { value: 'advance_pending_verification', label: 'Advance Pending' },
  { value: 'none', label: 'No Advance Required' },
  { value: 'advance_rejected', label: 'Advance Rejected' },
];

function SourceBadge({ source }: { source?: AppointmentSource }) {
  if (source === 'doctor_report') {
    return (
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200/80 text-[10px] font-semibold whitespace-nowrap">
        Doctor Report
      </span>
    );
  }
  if (source !== 'website_ai' && source !== 'website') return null;
  return (
    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200/80 text-[10px] font-semibold whitespace-nowrap">
      <Sparkles className="w-2.5 h-2.5" />
      {source === 'website_ai' ? 'Website / AI' : 'Website'}
    </span>
  );
}

function BillingChip({ apt }: { apt: Appointment }) {
  if (apt.status === 'Cancelled') return null;
  if (apt.billingStatus === 'paid') {
    return (
      <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold whitespace-nowrap">
        Billed · Paid
      </span>
    );
  }
  if (apt.billingStatus === 'partial') {
    return (
      <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-semibold whitespace-nowrap">
        Partial Bill
      </span>
    );
  }
  return null;
}

function AdvanceBadge({ apt }: { apt: Appointment }) {
  if (!apt.advanceRequired) return null;
  const st = apt.paymentStatus || 'none';
  const cls =
    st === 'advance_verified'
      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
      : st === 'advance_rejected'
        ? 'bg-rose-50 text-rose-800 border-rose-200'
        : 'bg-amber-50 text-amber-900 border-amber-200';
  const label =
    st === 'advance_verified'
      ? 'Advance Verified'
      : st === 'advance_rejected'
        ? 'Advance Rejected'
        : 'Advance Pending';
  return (
    <span
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-semibold whitespace-nowrap ${cls}`}
    >
      <Wallet className="w-2.5 h-2.5" />
      {label} · {formatPKR(apt.advanceAmount || 0)}
    </span>
  );
}

export const AppointmentsPage: React.FC = () => {
  const {
    state,
    dataMode,
    lastSyncedAt,
    bookAppointment,
    updateAppointmentStatus,
    verifyAppointmentAdvance,
    rejectAppointmentAdvance,
    resolveAdvanceScreenshotUrl,
    callNextToken,
    refreshAppointments,
  } = useStore();
  const role = state.currentUser?.role;
  const isDoctor = role === 'doctor' && Boolean(state.currentUser?.doctorId);
  const canVerifyAdvance = role === 'super_admin' || role === 'admin' || role === 'receptionist';
  const canBill = role === 'super_admin' || role === 'admin' || role === 'receptionist';
  const activeSlug = state.currentUser?.clinicSlug || state.settings.slug || '';

  const [doctorFilter, setDoctorFilter] = useState(
    isDoctor ? state.currentUser!.doctorId! : 'All'
  );
  const [dateFilter, setDateFilter] = useState(todayISO());
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | AppointmentStatus>('All');
  const [paymentFilter, setPaymentFilter] = useState<PaymentFilter>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  // Proof & Reject modals
  const [proofApt, setProofApt] = useState<Appointment | null>(null);
  const [proofUrl, setProofUrl] = useState<string | null>(null);
  const [proofLoading, setProofLoading] = useState(false);
  const [rejectApt, setRejectApt] = useState<Appointment | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState('');
  const [verifyingId, setVerifyingId] = useState<string | null>(null);

  // Pull latest appointments (including online Website / AI bookings) whenever page opens
  useEffect(() => {
    if (dataMode === 'api') {
      void refreshAppointments();
    }
  }, [dataMode, refreshAppointments]);

  const patientLookup = useMemo(() => {
    const map = new Map<string, { mrn: string; phone: string }>();
    state.patients.forEach((p) => map.set(p.id, { mrn: p.mrn || '', phone: p.phone || '' }));
    return map;
  }, [state.patients]);

  // Booking form
  const [patientId, setPatientId] = useState(state.patients[0]?.id || '');
  const [bookDoctorId, setBookDoctorId] = useState(
    isDoctor ? state.currentUser!.doctorId! : state.doctors[0]?.id || ''
  );
  const [bookDate, setBookDate] = useState(todayISO());
  const [bookTime, setBookTime] = useState('11:00');
  const [reason, setReason] = useState('');
  const [formError, setFormError] = useState('');

  const nextTokenPreview = useMemo(() => {
    const existing = state.appointments.filter(
      (a) => a.doctorId === bookDoctorId && a.date === bookDate
    );
    return existing.reduce((max, a) => Math.max(max, a.tokenNumber), 0) + 1;
  }, [state.appointments, bookDoctorId, bookDate]);

  const effectiveDoctorFilter = isDoctor ? state.currentUser!.doctorId! : doctorFilter;
  const todayStr = todayISO();

  const todayCount = useMemo(
    () =>
      state.appointments.filter(
        (a) =>
          a.date === todayStr &&
          (effectiveDoctorFilter === 'All' || a.doctorId === effectiveDoctorFilter)
      ).length,
    [state.appointments, todayStr, effectiveDoctorFilter]
  );

  const allDatesCount = useMemo(
    () =>
      state.appointments.filter(
        (a) => effectiveDoctorFilter === 'All' || a.doctorId === effectiveDoctorFilter
      ).length,
    [state.appointments, effectiveDoctorFilter]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const qDigits = normalizePhoneDigits(searchQuery);
    return state.appointments
      .filter((a) => {
        const matchDoc = effectiveDoctorFilter === 'All' || a.doctorId === effectiveDoctorFilter;
        const matchSingleDate = !dateFilter || a.date === dateFilter;
        const matchRangeStart = !startDate || a.date >= startDate;
        const matchRangeEnd = !endDate || a.date <= endDate;
        const matchDate = dateFilter ? matchSingleDate : matchRangeStart && matchRangeEnd;
        const matchStatus = statusFilter === 'All' || a.status === statusFilter;
        const paySt = a.paymentStatus || 'none';
        const matchPayment = paymentFilter === 'All' || paySt === paymentFilter;

        const patMeta = patientLookup.get(a.patientId);
        const mrn = (a.patientMrn || patMeta?.mrn || '').toLowerCase();
        const phone = a.patientPhone || patMeta?.phone || '';
        const phoneDigits = normalizePhoneDigits(phone);

        const matchSearch =
          !q ||
          a.patientName.toLowerCase().includes(q) ||
          a.doctorName.toLowerCase().includes(q) ||
          a.reason.toLowerCase().includes(q) ||
          mrn.includes(q) ||
          phone.toLowerCase().includes(q) ||
          (qDigits.length >= 4 && phoneDigits.includes(qDigits)) ||
          (a.transactionId || '').toLowerCase().includes(q) ||
          `#${a.tokenNumber}`.includes(q) ||
          String(a.tokenNumber) === q;
        return matchDoc && matchDate && matchStatus && matchPayment && matchSearch;
      })
      .sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return a.tokenNumber - b.tokenNumber;
      });
  }, [
    state.appointments,
    effectiveDoctorFilter,
    dateFilter,
    startDate,
    endDate,
    statusFilter,
    paymentFilter,
    searchQuery,
    patientLookup,
  ]);

  const handleOpenProof = async (apt: Appointment) => {
    setProofApt(apt);
    setProofUrl(null);
    setProofLoading(true);
    try {
      const url = await resolveAdvanceScreenshotUrl(apt, false);
      setProofUrl(url);
    } finally {
      setProofLoading(false);
    }
  };

  const handleDownloadProof = async (apt: Appointment) => {
    const url = await resolveAdvanceScreenshotUrl(apt, true);
    if (!url) return;
    const link = document.createElement('a');
    link.href = url;
    link.download = apt.advanceScreenshotName || `advance-token-${apt.tokenNumber}.png`;
    link.click();
  };

  const handleVerifyAdvance = async (apt: Appointment) => {
    setVerifyingId(apt.id);
    try {
      await verifyAppointmentAdvance(apt.id);
    } finally {
      setVerifyingId(null);
    }
  };

  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectApt) return;
    setRejectError('');
    setVerifyingId(rejectApt.id);
    try {
      const res = await rejectAppointmentAdvance(rejectApt.id, rejectReason);
      if (!res.ok) {
        setRejectError(res.error || 'Could not reject advance payment.');
        return;
      }
      setRejectApt(null);
      setRejectReason('');
    } finally {
      setVerifyingId(null);
    }
  };

  const handleBook = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!patientId || !bookDoctorId || !bookDate || !bookTime || !reason.trim()) {
      setFormError('Please fill in all fields including visit reason.');
      return;
    }
    bookAppointment({
      patientId,
      doctorId: bookDoctorId,
      date: bookDate,
      time: bookTime,
      reason,
    });
    setReason('');
    setDateFilter(bookDate);
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={isDoctor ? 'My Appointments & Token Queue' : 'Appointments & Token Queue'}
        description={
          isDoctor
            ? 'Your personal token queue · Auto-syncs every 15s (Asia/Karachi time).'
            : 'Manage daily tokens and Website/AI bookings · Auto-syncs every 15s (Asia/Karachi).'
        }
        actions={
          <>
            <button
              type="button"
              onClick={() =>
                callNextToken(
                  effectiveDoctorFilter === 'All' ? undefined : effectiveDoctorFilter,
                  dateFilter || todayISO()
                )
              }
              className={btnSecondary}
            >
              <PhoneCall className="w-4 h-4" />
              Call Next Token
            </button>
            <button type="button" onClick={() => setModalOpen(true)} className={btnPrimary}>
              <CalendarPlus className="w-4 h-4" />
              Book Appointment
            </button>
          </>
        }
      />

      {/* Filter Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search patient, MRN, phone, token (#3)..."
              className={`${inputClass} pl-9`}
              aria-label="Search appointments"
            />
          </div>

          <select
            value={effectiveDoctorFilter}
            disabled={isDoctor}
            onChange={(e) => setDoctorFilter(e.target.value)}
            className={inputClass}
            aria-label="Filter by doctor"
          >
            {!isDoctor && <option value="All">All doctors</option>}
            {state.doctors
              .filter((d) => !isDoctor || d.id === state.currentUser?.doctorId)
              .map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
          </select>

          <select
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value as PaymentFilter)}
            className={inputClass}
            aria-label="Filter by payment status"
          >
            {PAYMENT_FILTERS.map((pf) => (
              <option key={pf.value} value={pf.value}>
                {pf.label}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setDateFilter(todayStr);
                setStartDate('');
                setEndDate('');
              }}
              className={`${dateFilter === todayStr && !startDate && !endDate ? btnPrimary : btnSecondary} flex-1 px-2 text-xs`}
            >
              Today ({todayCount})
            </button>
            <button
              type="button"
              onClick={() => {
                setDateFilter('');
                setStartDate('');
                setEndDate('');
              }}
              className={`${!dateFilter && !startDate && !endDate ? btnPrimary : btnSecondary} flex-1 px-2 text-xs`}
            >
              All ({allDatesCount})
            </button>
            <button
              type="button"
              aria-label="Refresh appointments"
              onClick={async () => {
                setRefreshing(true);
                try {
                  await refreshAppointments();
                } finally {
                  setRefreshing(false);
                }
              }}
              className={`${btnSecondary} px-3 shrink-0`}
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="flex items-center gap-2 text-xs text-slate-600">
            <span className="shrink-0 font-medium">Exact Date:</span>
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => {
                setDateFilter(e.target.value);
                setStartDate('');
                setEndDate('');
              }}
              className={inputClass}
              aria-label="Filter by date"
            />
          </label>
          <label className="flex items-center gap-2 text-xs text-slate-600">
            <span className="shrink-0 font-medium">From:</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                if (e.target.value) setDateFilter('');
              }}
              className={inputClass}
              aria-label="Start date"
            />
          </label>
          <label className="flex items-center gap-2 text-xs text-slate-600">
            <span className="shrink-0 font-medium">To:</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                if (e.target.value) setDateFilter('');
              }}
              className={inputClass}
              aria-label="End date"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit max-w-full overflow-x-auto">
            {STATUS_FILTERS.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === st
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 tabular-nums">
            <span>
              Showing <span className="font-semibold text-slate-700">{filtered.length}</span>{' '}
              {filtered.length === 1 ? 'appointment' : 'appointments'} ·{' '}
              {dateFilter
                ? formatShortDate(dateFilter)
                : startDate || endDate
                  ? `${startDate || '…'} to ${endDate || '…'}`
                  : 'All Dates (incl. upcoming)'}
            </span>
            {lastSyncedAt && (
              <span className="font-mono text-[11px] text-teal-700">
                Last synced: {formatPKTTime(lastSyncedAt)} PKT
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Appointments List: Stacked Cards on Mobile, Table on Desktop */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState
            icon={<CalendarClock className="w-6 h-6" />}
            title="No appointments match"
            description="Switch dates or status filter, or book a new appointment."
            action={
              <button type="button" onClick={() => setModalOpen(true)} className={btnPrimary}>
                Book Appointment
              </button>
            }
          />
        ) : (
          <>
            {/* Mobile Stacked Cards */}
            <div className="md:hidden divide-y divide-slate-100">
              {filtered.map((apt) => (
                <div key={apt.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="inline-flex items-center justify-center w-11 h-11 rounded-lg bg-slate-100 font-mono font-bold text-slate-900 tabular-nums shrink-0">
                        #{apt.tokenNumber}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <button
                            type="button"
                            onClick={() => navigate(softwarePath(activeSlug, `/patient/${apt.patientId}`))}
                            className="text-base font-bold text-slate-900 truncate block text-left"
                          >
                            {apt.patientName}
                          </button>
                          <SourceBadge source={apt.source} />
                          <BillingChip apt={apt} />
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5 truncate tabular-nums">
                          {apt.doctorName} · {formatShortDate(apt.date)} · {apt.time}
                        </div>
                      </div>
                    </div>
                    <AppointmentStatusBadge status={apt.status} />
                  </div>
                  <div className="text-xs text-slate-600">{apt.reason}</div>
                  {apt.advanceRequired && (
                    <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5 space-y-2 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <AdvanceBadge apt={apt} />
                        <span className="font-mono text-slate-700 tabular-nums">
                          Bill: {formatPKR(apt.billTotal || 0)}
                        </span>
                      </div>
                      {apt.transactionId && (
                        <div className="text-[11px] text-slate-600 font-mono">
                          {apt.advancePaymentMethod || 'Transfer'} · Txn: {apt.transactionId}
                        </div>
                      )}
                      {apt.advanceRejectReason && apt.paymentStatus === 'advance_rejected' && (
                        <div className="text-[11px] text-rose-700">Reason: {apt.advanceRejectReason}</div>
                      )}
                      <div className="flex flex-wrap gap-1.5">
                        {apt.hasAdvanceScreenshot && (
                          <button
                            type="button"
                            onClick={() => void handleOpenProof(apt)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-slate-700 font-semibold cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            View Proof
                          </button>
                        )}
                        {canVerifyAdvance &&
                          (apt.paymentStatus === 'advance_pending_verification' ||
                            apt.paymentStatus === 'advance_rejected') && (
                            <button
                              type="button"
                              disabled={verifyingId === apt.id}
                              onClick={() => void handleVerifyAdvance(apt)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-emerald-600 text-white font-semibold disabled:opacity-50 cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Verify Advance
                            </button>
                          )}
                        {canVerifyAdvance && apt.paymentStatus === 'advance_pending_verification' && (
                          <button
                            type="button"
                            disabled={verifyingId === apt.id}
                            onClick={() => {
                              setRejectApt(apt);
                              setRejectReason('');
                              setRejectError('');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-rose-200 bg-white text-rose-700 font-semibold cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Reject
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2">
                    {canBill && apt.status !== 'Cancelled' && apt.billingStatus !== 'paid' && (
                      <button
                        type="button"
                        onClick={() =>
                          navigate(
                            softwarePath(
                              activeSlug,
                              `/billing?patientId=${encodeURIComponent(apt.patientId)}&appointmentId=${encodeURIComponent(apt.id)}`
                            )
                          )
                        }
                        className={`${btnSecondary} w-full`}
                      >
                        <ReceiptText className="w-4 h-4" />
                        {apt.billingStatus === 'partial' ? 'Collect Balance' : 'Create Bill'}
                      </button>
                    )}
                    {apt.status === 'Waiting' && (
                      <>
                        <button
                          type="button"
                          onClick={() => updateAppointmentStatus(apt.id, 'In Consultation')}
                          className={`${btnPrimary} flex-1`}
                        >
                          Call In
                        </button>
                        <button
                          type="button"
                          onClick={() => updateAppointmentStatus(apt.id, 'Cancelled')}
                          className={`${btnSecondary} flex-1 text-rose-700`}
                        >
                          Cancel
                        </button>
                      </>
                    )}
                    {apt.status === 'In Consultation' && (
                      <button
                        type="button"
                        onClick={() => updateAppointmentStatus(apt.id, 'Completed')}
                        className={`${btnPrimary} w-full`}
                      >
                        Mark Complete
                      </button>
                    )}
                    {(apt.status === 'Completed' || apt.status === 'Cancelled') && (
                      <button
                        type="button"
                        onClick={() => updateAppointmentStatus(apt.id, 'Waiting')}
                        className={`${btnSecondary} w-full`}
                      >
                        Reopen
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4 whitespace-nowrap">Token</th>
                    <th className="py-3 px-4 whitespace-nowrap">Patient</th>
                    <th className="py-3 px-4 whitespace-nowrap">Doctor</th>
                    <th className="py-3 px-4 whitespace-nowrap">Date & Time</th>
                    <th className="py-3 px-4 whitespace-nowrap">Advance / Proof</th>
                    <th className="py-3 px-4 whitespace-nowrap">Status</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filtered.map((apt) => {
                    const mrn = apt.patientMrn || patientLookup.get(apt.patientId)?.mrn;
                    return (
                      <tr key={apt.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-slate-100 font-mono font-bold text-slate-900 tabular-nums">
                            #{apt.tokenNumber}
                          </span>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => navigate(softwarePath(activeSlug, `/patient/${apt.patientId}`))}
                              className="font-semibold text-slate-900 hover:text-teal-700 cursor-pointer"
                            >
                              {apt.patientName}
                            </button>
                            <SourceBadge source={apt.source} />
                            <BillingChip apt={apt} />
                          </div>
                          <div className="text-[11px] text-slate-500 truncate max-w-[200px]">
                            {mrn ? <span className="font-mono">{mrn} · </span> : null}
                            {apt.reason}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-slate-700 whitespace-nowrap">{apt.doctorName}</td>
                        <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap tabular-nums">
                          {formatShortDate(apt.date)} · {apt.time}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          {apt.advanceRequired ? (
                            <div className="space-y-1">
                              <AdvanceBadge apt={apt} />
                              <div className="flex items-center gap-2 text-[11px] text-slate-500 font-mono">
                                {apt.transactionId && <span>{apt.transactionId}</span>}
                                {apt.hasAdvanceScreenshot && (
                                  <button
                                    type="button"
                                    onClick={() => void handleOpenProof(apt)}
                                    className="font-sans text-teal-700 hover:underline font-semibold inline-flex items-center gap-0.5 cursor-pointer"
                                  >
                                    <Eye className="w-3 h-3" />
                                    Proof
                                  </button>
                                )}
                              </div>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400">Pay at clinic</span>
                          )}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <AppointmentStatusBadge status={apt.status} />
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {canBill && apt.status !== 'Cancelled' && apt.billingStatus !== 'paid' && (
                              <button
                                type="button"
                                onClick={() =>
                                  navigate(
                                    softwarePath(
                                      activeSlug,
                                      `/billing?patientId=${encodeURIComponent(apt.patientId)}&appointmentId=${encodeURIComponent(apt.id)}`
                                    )
                                  )
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-md bg-white text-teal-800 hover:bg-teal-50 border border-teal-200 cursor-pointer"
                              >
                                <ReceiptText className="w-3.5 h-3.5" />
                                {apt.billingStatus === 'partial' ? 'Balance' : 'Create Bill'}
                              </button>
                            )}
                            {canVerifyAdvance &&
                              apt.advanceRequired &&
                              (apt.paymentStatus === 'advance_pending_verification' ||
                                apt.paymentStatus === 'advance_rejected') && (
                                <button
                                  type="button"
                                  disabled={verifyingId === apt.id}
                                  onClick={() => void handleVerifyAdvance(apt)}
                                  className="px-2.5 py-1.5 text-xs font-semibold rounded-md bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                                >
                                  Verify
                                </button>
                              )}
                            {canVerifyAdvance &&
                              apt.advanceRequired &&
                              apt.paymentStatus === 'advance_pending_verification' && (
                                <button
                                  type="button"
                                  disabled={verifyingId === apt.id}
                                  onClick={() => {
                                    setRejectApt(apt);
                                    setRejectReason('');
                                    setRejectError('');
                                  }}
                                  className="px-2.5 py-1.5 text-xs font-semibold rounded-md bg-white text-rose-700 hover:bg-rose-50 border border-rose-200 cursor-pointer"
                                >
                                  Reject
                                </button>
                              )}
                            {apt.status === 'Waiting' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => updateAppointmentStatus(apt.id, 'In Consultation')}
                                  className="px-2.5 py-1.5 text-xs font-semibold rounded-md bg-teal-50 text-teal-700 hover:bg-teal-100 border border-teal-200 cursor-pointer"
                                >
                                  Call In
                                </button>
                                <button
                                  type="button"
                                  onClick={() => updateAppointmentStatus(apt.id, 'Cancelled')}
                                  className="px-2.5 py-1.5 text-xs font-semibold rounded-md bg-white text-rose-700 hover:bg-rose-50 border border-rose-200 cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </>
                            )}
                            {apt.status === 'In Consultation' && (
                              <button
                                type="button"
                                onClick={() => updateAppointmentStatus(apt.id, 'Completed')}
                                className="px-2.5 py-1.5 text-xs font-semibold rounded-md bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 cursor-pointer"
                              >
                                Complete
                              </button>
                            )}
                            {(apt.status === 'Completed' || apt.status === 'Cancelled') && (
                              <button
                                type="button"
                                onClick={() => updateAppointmentStatus(apt.id, 'Waiting')}
                                className="px-2.5 py-1.5 text-xs font-semibold rounded-md bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200 cursor-pointer"
                              >
                                Reopen
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Sticky Mobile Primary Action */}
      <button
        type="button"
        onClick={() => setModalOpen(true)}
        className={`${btnPrimary} md:hidden fixed bottom-[76px] right-4 z-20 shadow-lg rounded-full px-5`}
      >
        <CalendarPlus className="w-4 h-4" />
        Book
      </button>

      {/* Book Appointment Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Book Appointment"
        subtitle="Token number is automatically assigned per doctor per day."
      >
        <form onSubmit={handleBook} className="space-y-4">
          {formError && (
            <div className="px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
              {formError}
            </div>
          )}

          <div className="flex items-center justify-between px-4 py-3 rounded-lg bg-teal-50 border border-teal-200/80 text-sm">
            <span className="text-teal-900 font-medium">Next token for selected doctor & date</span>
            <span className="font-mono font-bold text-lg text-teal-800 tabular-nums">
              #{nextTokenPreview}
            </span>
          </div>

          <FormField label="Patient" required>
            <select
              value={patientId}
              onChange={(e) => setPatientId(e.target.value)}
              className={inputClass}
            >
              {state.patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.mrn})
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Doctor" required>
            <select
              value={bookDoctorId}
              onChange={(e) => setBookDoctorId(e.target.value)}
              className={inputClass}
            >
              {state.doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} · {d.specialty} ({d.room})
                </option>
              ))}
            </select>
          </FormField>

          <div className="grid grid-cols-2 gap-4">
            <FormField label="Date" required>
              <input
                type="date"
                value={bookDate}
                onChange={(e) => setBookDate(e.target.value)}
                className={inputClass}
              />
            </FormField>
            <FormField label="Time" required>
              <input
                type="time"
                value={bookTime}
                onChange={(e) => setBookTime(e.target.value)}
                className={inputClass}
              />
            </FormField>
          </div>

          <FormField label="Reason for visit" required>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Fever and cough for 2 days"
              className={inputClass}
            />
          </FormField>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondary}>
              Cancel
            </button>
            <button type="submit" className={btnPrimary}>
              Confirm Token #{nextTokenPreview}
            </button>
          </div>
        </form>
      </Modal>

      {/* Advance Payment Proof Preview Modal */}
      <Modal
        open={Boolean(proofApt)}
        onClose={() => {
          setProofApt(null);
          setProofUrl(null);
        }}
        title={proofApt ? `Advance Proof · Token #${proofApt.tokenNumber}` : 'Payment Proof'}
        subtitle={
          proofApt
            ? `${proofApt.patientName} · ${proofApt.advancePaymentMethod || 'Transfer'} · Txn ${proofApt.transactionId || 'N/A'}`
            : ''
        }
        size="md"
      >
        {proofApt && (
          <div className="space-y-4">
            <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs flex flex-wrap justify-between gap-2 tabular-nums">
              <span>Bill Total: <strong>{formatPKR(proofApt.billTotal || 0)}</strong></span>
              <span>Advance (5%): <strong>{formatPKR(proofApt.advanceAmount || 0)}</strong></span>
              <AdvanceBadge apt={proofApt} />
            </div>
            {proofLoading ? (
              <div className="py-12 text-center text-sm text-slate-500">Loading payment screenshot...</div>
            ) : proofUrl ? (
              proofApt.advanceScreenshotType === 'application/pdf' || proofUrl.startsWith('data:application/pdf') ? (
                <iframe
                  title="Advance PDF Proof"
                  src={proofUrl}
                  className="w-full h-80 rounded-lg border border-slate-200"
                />
              ) : (
                <img
                  src={proofUrl}
                  alt="Advance payment screenshot"
                  className="w-full max-h-96 object-contain rounded-lg border border-slate-200 bg-slate-50"
                />
              )
            ) : (
              <div className="py-10 text-center text-sm text-slate-500">
                Payment screenshot preview unavailable in offline browser state.
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
              {proofApt.hasAdvanceScreenshot && (
                <button
                  type="button"
                  onClick={() => void handleDownloadProof(proofApt)}
                  className={btnSecondary}
                >
                  <Download className="w-4 h-4" />
                  Download
                </button>
              )}
              <div className="flex items-center gap-2 ml-auto">
                {canVerifyAdvance &&
                  (proofApt.paymentStatus === 'advance_pending_verification' ||
                    proofApt.paymentStatus === 'advance_rejected') && (
                    <button
                      type="button"
                      disabled={verifyingId === proofApt.id}
                      onClick={async () => {
                        await handleVerifyAdvance(proofApt);
                        setProofApt(null);
                      }}
                      className={btnPrimary}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Verify Advance
                    </button>
                  )}
                {canVerifyAdvance && proofApt.paymentStatus === 'advance_pending_verification' && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = proofApt;
                      setProofApt(null);
                      setRejectApt(target);
                      setRejectReason('');
                      setRejectError('');
                    }}
                    className={btnDanger}
                  >
                    <XCircle className="w-4 h-4" />
                    Reject
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Reject Advance Modal */}
      <Modal
        open={Boolean(rejectApt)}
        onClose={() => setRejectApt(null)}
        title={rejectApt ? `Reject Advance · Token #${rejectApt.tokenNumber}` : 'Reject Advance'}
        subtitle="The patient will see this reason on the Token Status page and can re-upload proof."
        size="sm"
      >
        <form onSubmit={(e) => void handleRejectSubmit(e)} className="space-y-4">
          <FormField label="Rejection reason" required>
            <textarea
              rows={3}
              required
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g. Blurry screenshot / Transaction ID mismatch"
              className={inputClass}
            />
          </FormField>
          {rejectError && (
            <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
              {rejectError}
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setRejectApt(null)} className={btnSecondary}>
              Cancel
            </button>
            <button type="submit" disabled={Boolean(verifyingId)} className={btnDanger}>
              Confirm Reject
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
