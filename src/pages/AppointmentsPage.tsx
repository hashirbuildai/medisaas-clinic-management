import React, { useEffect, useState, useMemo } from 'react';
import { CalendarPlus, PhoneCall, CalendarClock, Sparkles, Search, RefreshCw } from 'lucide-react';
import { useStore } from '../store';
import { navigate } from '../router';
import { AppointmentSource, AppointmentStatus } from '../types';
import { formatPKTTime, formatShortDate, todayISO } from '../utils';
import {
  AppointmentStatusBadge,
  EmptyState,
  FormField,
  Modal,
  PageHeader,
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

function SourceBadge({ source }: { source?: AppointmentSource }) {
  if (source !== 'website_ai' && source !== 'website') return null;
  return (
    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200/80 text-[10px] font-semibold whitespace-nowrap">
      <Sparkles className="w-2.5 h-2.5" />
      {source === 'website_ai' ? 'Website / AI' : 'Website'}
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
    callNextToken,
    refreshAppointments,
  } = useStore();
  const isDoctor = state.currentUser?.role === 'doctor' && Boolean(state.currentUser.doctorId);

  const [doctorFilter, setDoctorFilter] = useState(
    isDoctor ? state.currentUser!.doctorId! : 'All'
  );
  const [dateFilter, setDateFilter] = useState(todayISO());
  const [statusFilter, setStatusFilter] = useState<'All' | AppointmentStatus>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  // Pull latest appointments (including online Website / AI bookings) whenever page opens
  useEffect(() => {
    if (dataMode === 'api') {
      void refreshAppointments();
    }
  }, [dataMode, refreshAppointments]);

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
    return state.appointments
      .filter((a) => {
        const matchDoc = effectiveDoctorFilter === 'All' || a.doctorId === effectiveDoctorFilter;
        const matchDate = !dateFilter || a.date === dateFilter;
        const matchStatus = statusFilter === 'All' || a.status === statusFilter;
        const matchSearch =
          !q ||
          a.patientName.toLowerCase().includes(q) ||
          a.doctorName.toLowerCase().includes(q) ||
          a.reason.toLowerCase().includes(q) ||
          `#${a.tokenNumber}`.includes(q) ||
          String(a.tokenNumber) === q;
        return matchDoc && matchDate && matchStatus && matchSearch;
      })
      .sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return a.tokenNumber - b.tokenNumber;
      });
  }, [state.appointments, effectiveDoctorFilter, dateFilter, statusFilter, searchQuery]);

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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search patient, doctor, token..."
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

          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className={inputClass}
            aria-label="Filter by date"
          />

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDateFilter(todayStr)}
              className={`${dateFilter === todayStr ? btnPrimary : btnSecondary} flex-1 px-2 text-xs`}
            >
              Today ({todayCount})
            </button>
            <button
              type="button"
              onClick={() => setDateFilter('')}
              className={`${!dateFilter ? btnPrimary : btnSecondary} flex-1 px-2 text-xs`}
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
              {dateFilter ? formatShortDate(dateFilter) : 'All Dates (incl. upcoming)'}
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
                            onClick={() => navigate(`/patient/${apt.patientId}`)}
                            className="text-base font-bold text-slate-900 truncate block text-left"
                          >
                            {apt.patientName}
                          </button>
                          <SourceBadge source={apt.source} />
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5 truncate tabular-nums">
                          {apt.doctorName} · {formatShortDate(apt.date)} · {apt.time}
                        </div>
                      </div>
                    </div>
                    <AppointmentStatusBadge status={apt.status} />
                  </div>
                  <div className="text-xs text-slate-600">{apt.reason}</div>
                  <div className="flex flex-wrap gap-2">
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
                    <th className="py-3 px-4 whitespace-nowrap">Reason</th>
                    <th className="py-3 px-4 whitespace-nowrap">Status</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filtered.map((apt) => (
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
                            onClick={() => navigate(`/patient/${apt.patientId}`)}
                            className="font-semibold text-slate-900 hover:text-teal-700 cursor-pointer"
                          >
                            {apt.patientName}
                          </button>
                          <SourceBadge source={apt.source} />
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-700 whitespace-nowrap">{apt.doctorName}</td>
                      <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap tabular-nums">
                        {formatShortDate(apt.date)} · {apt.time}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 max-w-[200px] truncate">
                        {apt.reason}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <AppointmentStatusBadge status={apt.status} />
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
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
                  ))}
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
    </div>
  );
};
