import React, { useEffect, useMemo, useState } from 'react';
import {
  Inbox,
  Send,
  Search,
  Paperclip,
  Eye,
  Download,
  CalendarCheck2,
  CheckCircle2,
  Plus,
  Trash2,
  UserCheck,
  FileText,
  Clock,
  MessageSquareReply,
} from 'lucide-react';
import { useStore } from '../store';
import { navigate, softwarePath } from '../router';
import {
  InboxMessage,
  InboxMessageType,
  InboxPriority,
  InboxStatus,
  Patient,
  TreatmentVisitItem,
} from '../types';
import { formatPKR, formatShortDate, offsetDateISO, todayISO } from '../utils';
import {
  EmptyState,
  FormField,
  Modal,
  PageHeader,
  btnPrimary,
  btnSecondary,
  inputClass,
} from '../components/UI';

const MESSAGE_TYPES: InboxMessageType[] = [
  'Treatment Schedule Report',
  'Patient Note',
  'Leave Request',
  'Stock/Equipment Request',
  'General Message',
];

const PRIORITIES: InboxPriority[] = ['Low', 'Normal', 'High', 'Urgent'];
const STATUS_FILTERS: ('All' | InboxStatus)[] = [
  'All',
  'New',
  'Replied',
  'Partially Booked',
  'Booked',
  'Done',
];

interface DraftVisit {
  date: string;
  time: string;
  reason: string;
  feeEstimate: string;
  notes: string;
}

interface VisitBookingDraft {
  id: string;
  date: string;
  time: string;
  reason: string;
  feeEstimate: string;
  action: 'book' | 'skip' | 'hold';
}

function PriorityBadge({ priority }: { priority: InboxPriority }) {
  const cls =
    priority === 'Urgent'
      ? 'bg-rose-50 text-rose-800 border-rose-200'
      : priority === 'High'
        ? 'bg-amber-50 text-amber-800 border-amber-200'
        : priority === 'Low'
          ? 'bg-slate-50 text-slate-600 border-slate-200'
          : 'bg-sky-50 text-sky-800 border-sky-200';
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-semibold whitespace-nowrap ${cls}`}>
      {priority}
    </span>
  );
}

function InboxStatusBadge({ status }: { status: InboxStatus }) {
  const cls =
    status === 'Booked' || status === 'Done'
      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
      : status === 'Partially Booked'
        ? 'bg-teal-50 text-teal-800 border-teal-200'
        : status === 'Replied'
          ? 'bg-sky-50 text-sky-800 border-sky-200'
          : 'bg-amber-50 text-amber-900 border-amber-200';
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-semibold whitespace-nowrap ${cls}`}>
      {status}
    </span>
  );
}

function TypeBadge({ type }: { type: InboxMessageType }) {
  const isReport = type === 'Treatment Schedule Report';
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-semibold whitespace-nowrap ${
        isReport
          ? 'bg-teal-50 text-teal-800 border-teal-200'
          : 'bg-slate-100 text-slate-700 border-slate-200'
      }`}
    >
      {isReport ? <CalendarCheck2 className="w-3 h-3" /> : <FileText className="w-3 h-3" />}
      {type}
    </span>
  );
}

export const InboxPage: React.FC = () => {
  const {
    state,
    dataMode,
    inboxUnreadCount,
    refreshInbox,
    sendInboxMessage,
    replyInboxMessage,
    markInboxRead,
    bookInboxVisits,
    resolveInboxAttachmentUrl,
    showToast,
  } = useStore();

  const user = state.currentUser;
  const role = user?.role;
  const isDoctor = role === 'doctor';
  const canManageInbox = role === 'super_admin' || role === 'admin' || role === 'receptionist';
  const activeSlug = user?.clinicSlug || state.settings.slug || '';

  useEffect(() => {
    if (dataMode === 'api') {
      void refreshInbox();
    }
  }, [dataMode, refreshInbox]);

  // Scoped patients for doctors (strictly patients seen/consulted by this doctor)
  const selectablePatients = useMemo<Patient[]>(() => {
    if (!isDoctor || !user?.doctorId) return state.patients;
    const allowedIds = new Set<string>();
    state.appointments.forEach((a) => {
      if (a.doctorId === user.doctorId) allowedIds.add(a.patientId);
    });
    state.prescriptions.forEach((rx) => {
      if (rx.doctorId === user.doctorId) allowedIds.add(rx.patientId);
    });
    state.inboxMessages.forEach((m) => {
      if (m.doctorId === user.doctorId && m.patientId) allowedIds.add(m.patientId);
    });
    return state.patients.filter((p) => allowedIds.has(p.id));
  }, [isDoctor, user?.doctorId, state.patients, state.appointments, state.prescriptions, state.inboxMessages]);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'All' | InboxMessageType>('All');
  const [doctorFilter, setDoctorFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | InboxStatus>('All');

  // Selected message
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Composer modal (Doctors)
  const [composerOpen, setComposerOpen] = useState(false);
  const [messageType, setMessageType] = useState<InboxMessageType>('Treatment Schedule Report');
  const [priority, setPriority] = useState<InboxPriority>('Normal');
  const [patientSearch, setPatientSearch] = useState('');
  const [patientId, setPatientId] = useState('');
  const [subject, setSubject] = useState('');
  const [messageBody, setMessageBody] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [treatmentPlan, setTreatmentPlan] = useState('');
  const [visits, setVisits] = useState<DraftVisit[]>([
    {
      date: offsetDateISO(7),
      time: '11:00',
      reason: 'Follow-up consultation',
      feeEstimate: String(state.doctors.find((d) => d.id === user?.doctorId)?.fee || 2000),
      notes: '',
    },
  ]);
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [composerError, setComposerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Reply state (Admin/Receptionist)
  const [replyText, setReplyText] = useState('');
  const [replying, setReplying] = useState(false);

  // Book Appointments Modal
  const [bookModalMsg, setBookModalMsg] = useState<InboxMessage | null>(null);
  const [visitDrafts, setVisitDrafts] = useState<VisitBookingDraft[]>([]);
  const [bookingBusy, setBookingBusy] = useState(false);
  const [bookError, setBookError] = useState('');

  // Attachment Preview Modal
  const [previewMsg, setPreviewMsg] = useState<InboxMessage | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const visibleMessages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.inboxMessages
      .filter((m) => {
        if (isDoctor) {
          const matchesDoc =
            (user?.doctorId && m.doctorId === user.doctorId) ||
            (user?.id && m.senderUserId === user.id);
          if (!matchesDoc) return false;
        }
        if (typeFilter !== 'All' && m.messageType !== typeFilter) return false;
        if (!isDoctor && doctorFilter !== 'All' && m.doctorId !== doctorFilter) return false;
        if (statusFilter !== 'All' && m.status !== statusFilter) return false;
        if (!q) return true;
        return (
          m.subject.toLowerCase().includes(q) ||
          m.message.toLowerCase().includes(q) ||
          (m.patientName || '').toLowerCase().includes(q) ||
          (m.patientMrn || '').toLowerCase().includes(q) ||
          (m.doctorName || '').toLowerCase().includes(q) ||
          (m.diagnosis || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  }, [
    state.inboxMessages,
    isDoctor,
    user?.doctorId,
    user?.id,
    typeFilter,
    doctorFilter,
    statusFilter,
    searchQuery,
  ]);

  const selectedMessage = useMemo(() => {
    if (visibleMessages.length === 0) return null;
    return visibleMessages.find((m) => m.id === selectedId) || visibleMessages[0];
  }, [visibleMessages, selectedId]);

  useEffect(() => {
    if (!selectedMessage) return;
    setReplyText(selectedMessage.adminReply || '');
    const needsRead = isDoctor ? !selectedMessage.doctorRead : !selectedMessage.adminRead;
    if (needsRead) {
      void markInboxRead(selectedMessage.id);
    }
  }, [selectedMessage, isDoctor, markInboxRead]);

  const filteredComposerPatients = useMemo(() => {
    const q = patientSearch.trim().toLowerCase();
    if (!q) return selectablePatients;
    return selectablePatients.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.mrn.toLowerCase().includes(q) ||
        p.phone.toLowerCase().includes(q)
    );
  }, [selectablePatients, patientSearch]);

  const summary = useMemo(() => {
    const base = isDoctor
      ? state.inboxMessages.filter(
          (m) =>
            (user?.doctorId && m.doctorId === user.doctorId) ||
            (user?.id && m.senderUserId === user.id)
        )
      : state.inboxMessages;
    return {
      total: base.length,
      unread: inboxUnreadCount,
      reports: base.filter((m) => m.messageType === 'Treatment Schedule Report').length,
      pendingReports: base.filter(
        (m) =>
          m.messageType === 'Treatment Schedule Report' &&
          m.visits.some((v) => !v.bookedAppointmentId && !v.skipped)
      ).length,
    };
  }, [state.inboxMessages, isDoctor, user?.doctorId, user?.id, inboxUnreadCount]);

  const resetComposer = () => {
    const defaultFee = String(state.doctors.find((d) => d.id === user?.doctorId)?.fee || 2000);
    setMessageType('Treatment Schedule Report');
    setPriority('Normal');
    setPatientSearch('');
    setPatientId(selectablePatients[0]?.id || '');
    setSubject('');
    setMessageBody('');
    setDiagnosis('');
    setTreatmentPlan('');
    setVisits([
      {
        date: offsetDateISO(7),
        time: '11:00',
        reason: 'Follow-up consultation',
        feeEstimate: defaultFee,
        notes: '',
      },
    ]);
    setAttachmentFile(null);
    setComposerError('');
  };

  const openComposer = (initialType?: InboxMessageType) => {
    resetComposer();
    if (initialType) setMessageType(initialType);
    setComposerOpen(true);
  };

  const handleAttachmentChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    if (!file) {
      setAttachmentFile(null);
      return;
    }
    const allowed = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp']);
    if (!allowed.has(file.type)) {
      setComposerError('Only PDF, JPG, PNG, and WebP attachments are allowed.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setComposerError('Attachment must be 10 MB or smaller.');
      return;
    }
    setComposerError('');
    setAttachmentFile(file);
  };

  const handleAddVisitRow = () => {
    if (visits.length >= 10) return;
    const lastDate = visits[visits.length - 1]?.date || todayISO();
    const base = new Date(`${lastDate}T00:00:00`);
    base.setDate(base.getDate() + 7);
    const nextIso = base.toISOString().slice(0, 10);
    const defaultFee = String(state.doctors.find((d) => d.id === user?.doctorId)?.fee || 2000);
    setVisits((prev) => [
      ...prev,
      {
        date: nextIso,
        time: '11:00',
        reason: `Follow-up Visit ${prev.length + 1}`,
        feeEstimate: defaultFee,
        notes: '',
      },
    ]);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setComposerError('');

    if (!subject.trim()) {
      setComposerError('Subject is required.');
      return;
    }
    if (!messageBody.trim()) {
      setComposerError('Message details are required.');
      return;
    }
    if (messageType === 'Treatment Schedule Report') {
      if (!patientId) {
        setComposerError('Select one of your patients for a Treatment Schedule Report.');
        return;
      }
      const validVisits = visits.filter((v) => v.date && v.reason.trim());
      if (validVisits.length === 0) {
        setComposerError('Add at least one scheduled visit with date and reason.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const res = await sendInboxMessage({
        messageType,
        patientId: patientId || undefined,
        doctorId: user?.doctorId,
        subject: subject.trim(),
        message: messageBody.trim(),
        priority,
        diagnosis: messageType === 'Treatment Schedule Report' ? diagnosis.trim() : undefined,
        treatmentPlan: messageType === 'Treatment Schedule Report' ? treatmentPlan.trim() : undefined,
        visits:
          messageType === 'Treatment Schedule Report'
            ? visits
                .filter((v) => v.date && v.reason.trim())
                .map((v) => ({
                  date: v.date,
                  time: v.time || '10:00',
                  reason: v.reason.trim(),
                  feeEstimate: Math.max(0, Number(v.feeEstimate || 0)),
                  notes: v.notes.trim(),
                }))
            : [],
        attachmentFile,
      });

      if (!res.ok) {
        setComposerError(res.error || 'Could not send message.');
        return;
      }
      setComposerOpen(false);
      if (res.message?.id) setSelectedId(res.message.id);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReplySubmit = async (markDone = false) => {
    if (!selectedMessage) return;
    if (!markDone && !replyText.trim()) {
      showToast('Enter a reply message for the doctor.', 'error');
      return;
    }
    setReplying(true);
    try {
      await replyInboxMessage(
        selectedMessage.id,
        replyText.trim(),
        markDone ? 'Done' : undefined
      );
    } finally {
      setReplying(false);
    }
  };

  const openBookModal = (msg: InboxMessage) => {
    setBookError('');
    setBookModalMsg(msg);
    const defaultFee = String(
      state.doctors.find((d) => d.id === msg.doctorId)?.fee || 2000
    );
    setVisitDrafts(
      msg.visits.map((v) => ({
        id: v.id,
        date: v.date,
        time: v.time || '10:00',
        reason: v.reason,
        feeEstimate: String(v.feeEstimate ?? defaultFee),
        action: v.bookedAppointmentId ? 'hold' : v.skipped ? 'skip' : 'book',
      }))
    );
  };

  const handleConfirmVisitBookings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookModalMsg) return;
    setBookError('');

    const selections = visitDrafts
      .filter((d) => {
        const orig = bookModalMsg.visits.find((v) => v.id === d.id);
        return orig && !orig.bookedAppointmentId && (d.action === 'book' || d.action === 'skip');
      })
      .map((d) => ({
        id: d.id,
        date: d.date,
        time: d.time || '10:00',
        reason: d.reason.trim() || 'Follow-up visit',
        feeEstimate: Math.max(0, Number(d.feeEstimate || 0)),
        book: d.action === 'book',
        skip: d.action === 'skip',
      }));

    if (selections.length === 0) {
      setBookError('Select at least one visit to Book or Skip.');
      return;
    }

    setBookingBusy(true);
    try {
      const res = await bookInboxVisits(bookModalMsg.id, selections);
      if (!res.ok) {
        setBookError(res.error || 'Could not process visit bookings.');
        return;
      }
      setBookModalMsg(null);
    } finally {
      setBookingBusy(false);
    }
  };

  const handleOpenAttachment = async (msg: InboxMessage) => {
    setPreviewMsg(msg);
    setPreviewUrl(null);
    setPreviewLoading(true);
    try {
      const url = await resolveInboxAttachmentUrl(msg, false);
      setPreviewUrl(url);
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleDownloadAttachment = async (msg: InboxMessage) => {
    const url = await resolveInboxAttachmentUrl(msg, true);
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = msg.attachmentName || `inbox-${msg.id}`;
    a.click();
  };

  const renderVisitBadge = (v: TreatmentVisitItem) => {
    if (v.bookedAppointmentId) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-semibold font-mono tabular-nums whitespace-nowrap">
          <CheckCircle2 className="w-3 h-3" />
          Booked · Token #{v.bookedToken}
        </span>
      );
    }
    if (v.skipped) {
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200 text-[11px] font-semibold whitespace-nowrap">
          Skipped
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-semibold whitespace-nowrap">
        <Clock className="w-3 h-3" />
        Pending Booking
      </span>
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={isDoctor ? 'Send to Admin' : 'Clinic Inbox & Doctor Reports'}
        description={
          isDoctor
            ? 'Send treatment schedule reports, patient notes, leave or stock requests directly to clinic administration.'
            : 'Review doctor messages, treatment schedule reports, and convert recommended follow-ups into queued appointments.'
        }
        actions={
          isDoctor ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => openComposer('General Message')}
                className={btnSecondary}
              >
                <Send className="w-4 h-4" />
                Send Message
              </button>
              <button
                type="button"
                onClick={() => openComposer('Treatment Schedule Report')}
                className={btnPrimary}
              >
                <CalendarCheck2 className="w-4 h-4" />
                New Treatment Report
              </button>
            </div>
          ) : undefined
        }
      />

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs font-medium text-slate-500">
            {isDoctor ? 'Unread Replies' : 'Unread Messages'}
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-teal-700 mt-1">
            {summary.unread}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs font-medium text-slate-500">Treatment Reports</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {summary.reports}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs font-medium text-slate-500">Awaiting Visit Booking</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-amber-700 mt-1">
            {summary.pendingReports}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs font-medium text-slate-500">
            {isDoctor ? 'Total Sent' : 'Total Inbox Items'}
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {summary.total}
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search subject, patient, MRN, doctor, diagnosis..."
              className={`${inputClass} pl-9`}
              aria-label="Search inbox"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'All' | InboxMessageType)}
            className={inputClass}
            aria-label="Filter by message type"
          >
            <option value="All">All message types</option>
            {MESSAGE_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          {!isDoctor ? (
            <select
              value={doctorFilter}
              onChange={(e) => setDoctorFilter(e.target.value)}
              className={inputClass}
              aria-label="Filter by doctor"
            >
              <option value="All">All doctors</option>
              {state.doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          ) : (
            <div className="flex items-center px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600">
              Showing messages sent by you
            </div>
          )}
        </div>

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
      </div>

      {/* Master-Detail Inbox View */}
      {visibleMessages.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200">
          <EmptyState
            icon={<Inbox className="w-6 h-6" />}
            title={isDoctor ? 'No sent messages yet' : 'Inbox is clear'}
            description={
              isDoctor
                ? 'Submit a Treatment Schedule Report or send a message to clinic administration.'
                : 'Doctor messages and multi-visit treatment schedule reports will appear here.'
            }
            action={
              isDoctor ? (
                <button
                  type="button"
                  onClick={() => openComposer('Treatment Schedule Report')}
                  className={btnPrimary}
                >
                  <CalendarCheck2 className="w-4 h-4" />
                  New Treatment Report
                </button>
              ) : undefined
            }
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* List */}
          <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 divide-y divide-slate-100 overflow-hidden">
            {visibleMessages.map((msg) => {
              const active = selectedMessage?.id === msg.id;
              const isUnread = isDoctor
                ? !msg.doctorRead && Boolean(msg.adminReply || msg.status !== 'New')
                : !msg.adminRead;
              return (
                <button
                  key={msg.id}
                  type="button"
                  onClick={() => setSelectedId(msg.id)}
                  className={`w-full text-left p-4 transition-colors cursor-pointer ${
                    active
                      ? 'bg-teal-50/70 border-l-4 border-l-teal-700'
                      : isUnread
                        ? 'bg-amber-50/40 hover:bg-slate-50'
                        : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        {isUnread && (
                          <span className="px-1.5 py-0.5 rounded bg-teal-700 text-white text-[10px] font-bold">
                            NEW
                          </span>
                        )}
                        <span className="text-sm font-bold text-slate-900 truncate">
                          {msg.subject}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 mt-1 truncate">
                        {msg.doctorName || msg.senderName}
                        {msg.patientName
                          ? ` · ${msg.patientName}${msg.patientMrn ? ` (${msg.patientMrn})` : ''}`
                          : ''}
                      </div>
                    </div>
                    <span className="text-[11px] text-slate-400 whitespace-nowrap shrink-0">
                      {formatShortDate(msg.createdAt)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
                    <TypeBadge type={msg.messageType} />
                    <InboxStatusBadge status={msg.status} />
                    <PriorityBadge priority={msg.priority} />
                    {msg.messageType === 'Treatment Schedule Report' && msg.visits.length > 0 && (
                      <span className="text-[11px] font-mono text-slate-500 ml-auto tabular-nums">
                        {msg.visits.filter((v) => v.bookedAppointmentId).length}/{msg.visits.length} booked
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Detail */}
          <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-5">
            {selectedMessage && (
              <>
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-slate-100">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 mb-2">
                      <TypeBadge type={selectedMessage.messageType} />
                      <InboxStatusBadge status={selectedMessage.status} />
                      <PriorityBadge priority={selectedMessage.priority} />
                    </div>
                    <h2 className="text-lg font-bold text-slate-900">{selectedMessage.subject}</h2>
                    <div className="text-xs text-slate-500 mt-1">
                      From <span className="font-semibold text-slate-700">{selectedMessage.doctorName || selectedMessage.senderName}</span> ·{' '}
                      {formatShortDate(selectedMessage.createdAt)}
                    </div>
                  </div>

                  {canManageInbox &&
                    selectedMessage.messageType === 'Treatment Schedule Report' &&
                    selectedMessage.visits.length > 0 && (
                      <button
                        type="button"
                        onClick={() => openBookModal(selectedMessage)}
                        className={btnPrimary}
                      >
                        <CalendarCheck2 className="w-4 h-4" />
                        Book Appointments from Report
                      </button>
                    )}
                </div>

                {selectedMessage.patientId && (
                  <div className="rounded-lg bg-slate-50 border border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <UserCheck className="w-4 h-4 text-teal-700 shrink-0" />
                      <div className="text-sm min-w-0">
                        <span className="font-semibold text-slate-900">
                          {selectedMessage.patientName}
                        </span>
                        {selectedMessage.patientMrn && (
                          <span className="text-xs font-mono text-slate-500 ml-2">
                            {selectedMessage.patientMrn}
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        navigate(softwarePath(activeSlug, `/patient/${selectedMessage.patientId}`))
                      }
                      className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
                    >
                      Open Patient Chart
                    </button>
                  </div>
                )}

                <div className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
                  {selectedMessage.message}
                </div>

                {selectedMessage.messageType === 'Treatment Schedule Report' && (
                  <div className="space-y-4 rounded-xl border border-teal-200/80 bg-teal-50/30 p-4">
                    <div className="grid sm:grid-cols-2 gap-3 text-sm">
                      <div>
                        <div className="text-xs font-semibold text-slate-500">Diagnosis</div>
                        <div className="font-semibold text-slate-900 mt-0.5">
                          {selectedMessage.diagnosis || '—'}
                        </div>
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-slate-500">Treatment Plan</div>
                        <div className="text-slate-800 mt-0.5 whitespace-pre-wrap">
                          {selectedMessage.treatmentPlan || '—'}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600">
                          Recommended Follow-up Visits ({selectedMessage.visits.length})
                        </h3>
                        {canManageInbox &&
                          selectedMessage.visits.some(
                            (v) => !v.bookedAppointmentId && !v.skipped
                          ) && (
                            <button
                              type="button"
                              onClick={() => openBookModal(selectedMessage)}
                              className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
                            >
                              Select & Book Visits
                            </button>
                          )}
                      </div>
                      <div className="divide-y divide-slate-200/80 rounded-lg bg-white border border-slate-200">
                        {selectedMessage.visits.map((v, idx) => (
                          <div
                            key={v.id || idx}
                            className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-900">
                                Visit {idx + 1}: {v.reason}
                              </div>
                              <div className="text-slate-500 mt-0.5 tabular-nums">
                                {formatShortDate(v.bookedDate || v.date)} · {v.bookedTime || v.time}
                                {Number(v.feeEstimate || 0) > 0
                                  ? ` · Est. ${formatPKR(Number(v.feeEstimate))}`
                                  : ''}
                              </div>
                              {v.notes && <div className="text-slate-500 mt-0.5">{v.notes}</div>}
                            </div>
                            <div className="shrink-0">{renderVisitBadge(v)}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {selectedMessage.hasAttachment && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Paperclip className="w-4 h-4 text-slate-500 shrink-0" />
                      <span className="font-medium text-slate-800 truncate">
                        {selectedMessage.attachmentName || 'Attachment'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleOpenAttachment(selectedMessage)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        View
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDownloadAttachment(selectedMessage)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download
                      </button>
                    </div>
                  </div>
                )}

                {selectedMessage.adminReply && (
                  <div className="rounded-lg border border-sky-200 bg-sky-50/70 p-4 space-y-1">
                    <div className="flex items-center justify-between text-xs text-sky-900 font-semibold">
                      <span>Admin Reply ({selectedMessage.repliedBy || 'Clinic Admin'})</span>
                      {selectedMessage.repliedAt && (
                        <span>{formatShortDate(selectedMessage.repliedAt)}</span>
                      )}
                    </div>
                    <p className="text-sm text-slate-800 whitespace-pre-wrap">
                      {selectedMessage.adminReply}
                    </p>
                  </div>
                )}

                {canManageInbox && (
                  <div className="pt-4 border-t border-slate-100 space-y-3">
                    <label className="block text-sm font-semibold text-slate-800">
                      Reply to Doctor
                    </label>
                    <textarea
                      rows={3}
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Write confirmation, token update, or response for the doctor..."
                      className={inputClass}
                    />
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <button
                        type="button"
                        disabled={replying}
                        onClick={() => void handleReplySubmit(true)}
                        className={btnSecondary}
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        Mark Done
                      </button>
                      <button
                        type="button"
                        disabled={replying}
                        onClick={() => void handleReplySubmit(false)}
                        className={btnPrimary}
                      >
                        <MessageSquareReply className="w-4 h-4" />
                        {replying ? 'Sending...' : 'Send Reply'}
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Doctor Compose Message / Treatment Schedule Report Modal */}
      <Modal
        open={composerOpen}
        onClose={() => setComposerOpen(false)}
        title={
          messageType === 'Treatment Schedule Report'
            ? 'New Treatment Schedule Report'
            : 'Send Message to Clinic Admin'
        }
        subtitle="Submit clinical follow-up schedules or staff requests to front desk & administration."
        size="xl"
      >
        <form onSubmit={(e) => void handleSend(e)} className="space-y-4">
          {composerError && (
            <div className="px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
              {composerError}
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <FormField label="Message Type" required>
              <select
                value={messageType}
                onChange={(e) => setMessageType(e.target.value as InboxMessageType)}
                className={inputClass}
              >
                {MESSAGE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Priority" required>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as InboxPriority)}
                className={inputClass}
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-sm font-medium text-slate-700">
                Patient{' '}
                {messageType === 'Treatment Schedule Report' ? (
                  <span className="text-rose-600">*</span>
                ) : (
                  <span className="text-xs text-slate-500">(Optional — scoped to your patients)</span>
                )}
              </label>
              <span className="text-xs text-slate-500 tabular-nums">
                {selectablePatients.length} of your patients
              </span>
            </div>
            <div className="grid sm:grid-cols-2 gap-2.5">
              <input
                type="search"
                value={patientSearch}
                onChange={(e) => setPatientSearch(e.target.value)}
                placeholder="Search your patients by name, MRN, phone..."
                className={inputClass}
              />
              <select
                value={patientId}
                onChange={(e) => setPatientId(e.target.value)}
                className={inputClass}
              >
                {messageType !== 'Treatment Schedule Report' && (
                  <option value="">General / Not patient-specific</option>
                )}
                {filteredComposerPatients.length === 0 ? (
                  <option value="">No matching patients in your list</option>
                ) : (
                  filteredComposerPatients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.mrn}) · {p.phone}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          <FormField label="Subject" required>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder={
                messageType === 'Treatment Schedule Report'
                  ? 'e.g. 5-Session Cardiac Rehab & Follow-up Plan'
                  : 'Brief summary of your request or note'
              }
              className={inputClass}
            />
          </FormField>

          {messageType === 'Treatment Schedule Report' && (
            <div className="space-y-4 rounded-xl border border-teal-200 bg-teal-50/40 p-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <FormField label="Diagnosis">
                  <input
                    type="text"
                    value={diagnosis}
                    onChange={(e) => setDiagnosis(e.target.value)}
                    placeholder="e.g. Mild Mitral Regurgitation"
                    className={inputClass}
                  />
                </FormField>
                <FormField label="Treatment Plan Summary">
                  <input
                    type="text"
                    value={treatmentPlan}
                    onChange={(e) => setTreatmentPlan(e.target.value)}
                    placeholder="e.g. Monthly ECG & BP review, 5 visits"
                    className={inputClass}
                  />
                </FormField>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-semibold text-slate-800">
                    Next Visits Schedule ({visits.length}/10)
                  </label>
                  <button
                    type="button"
                    disabled={visits.length >= 10}
                    onClick={handleAddVisitRow}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline disabled:opacity-40 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Visit
                  </button>
                </div>

                <div className="space-y-2">
                  {visits.map((v, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-3 rounded-lg bg-white border border-slate-200"
                    >
                      <input
                        type="date"
                        value={v.date}
                        onChange={(e) =>
                          setVisits((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, date: e.target.value } : row))
                          )
                        }
                        className={`${inputClass} sm:col-span-3`}
                        aria-label={`Visit ${idx + 1} date`}
                      />
                      <input
                        type="time"
                        value={v.time}
                        onChange={(e) =>
                          setVisits((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, time: e.target.value } : row))
                          )
                        }
                        className={`${inputClass} sm:col-span-2`}
                        aria-label={`Visit ${idx + 1} time`}
                      />
                      <input
                        type="text"
                        placeholder="Visit reason"
                        value={v.reason}
                        onChange={(e) =>
                          setVisits((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, reason: e.target.value } : row))
                          )
                        }
                        className={`${inputClass} sm:col-span-4`}
                      />
                      <input
                        type="number"
                        min={0}
                        placeholder="Fee PKR"
                        value={v.feeEstimate}
                        onChange={(e) =>
                          setVisits((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, feeEstimate: e.target.value } : row
                            )
                          )
                        }
                        className={`${inputClass} sm:col-span-2 font-mono`}
                        aria-label={`Visit ${idx + 1} fee`}
                      />
                      <button
                        type="button"
                        disabled={visits.length === 1}
                        onClick={() => setVisits((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label="Remove visit"
                        className="sm:col-span-1 flex items-center justify-center p-2 text-slate-400 hover:text-rose-600 disabled:opacity-30 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          <FormField label="Message / Instructions for Admin" required>
            <textarea
              rows={3}
              value={messageBody}
              onChange={(e) => setMessageBody(e.target.value)}
              placeholder="Write instructions for front desk, scheduling preferences, or request details..."
              className={inputClass}
            />
          </FormField>

          <FormField label="Attachment (Optional · PDF/PNG/JPG/WebP, max 10 MB)">
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="file"
                accept="application/pdf,image/png,image/jpeg,image/webp"
                onChange={handleAttachmentChange}
                className="text-sm text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border file:border-slate-300 file:bg-slate-50 file:text-xs file:font-semibold file:text-slate-700 hover:file:bg-slate-100"
              />
              {attachmentFile && (
                <span className="text-xs font-medium text-teal-800">{attachmentFile.name}</span>
              )}
            </div>
          </FormField>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setComposerOpen(false)} className={btnSecondary}>
              Cancel
            </button>
            <button type="submit" disabled={submitting} className={btnPrimary}>
              <Send className="w-4 h-4" />
              {submitting ? 'Sending...' : 'Send to Admin'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Book Appointments from Treatment Report Modal */}
      <Modal
        open={Boolean(bookModalMsg)}
        onClose={() => setBookModalMsg(null)}
        title="Book Appointments from Report"
        subtitle={
          bookModalMsg
            ? `${bookModalMsg.patientName} (${bookModalMsg.patientMrn || ''}) · ${bookModalMsg.doctorName || ''}`
            : ''
        }
        size="xl"
      >
        {bookModalMsg && (
          <form onSubmit={(e) => void handleConfirmVisitBookings(e)} className="space-y-4">
            {bookError && (
              <div className="px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
                {bookError}
              </div>
            )}

            <div className="space-y-3">
              {visitDrafts.map((draft, idx) => {
                const orig = bookModalMsg.visits.find((v) => v.id === draft.id);
                const alreadyBooked = Boolean(orig?.bookedAppointmentId);
                return (
                  <div
                    key={draft.id || idx}
                    className={`rounded-xl border p-3.5 space-y-3 ${
                      alreadyBooked
                        ? 'bg-emerald-50/40 border-emerald-200'
                        : draft.action === 'skip'
                          ? 'bg-slate-50 border-slate-200 opacity-80'
                          : 'bg-white border-slate-200'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-700">
                        Visit {idx + 1}
                      </span>
                      {alreadyBooked && orig ? (
                        renderVisitBadge(orig)
                      ) : (
                        <div className="flex items-center gap-3 text-xs">
                          <label className="inline-flex items-center gap-1.5 font-semibold text-teal-800 cursor-pointer min-h-[32px]">
                            <input
                              type="checkbox"
                              checked={draft.action === 'book'}
                              onChange={(e) =>
                                setVisitDrafts((prev) =>
                                  prev.map((row) =>
                                    row.id === draft.id
                                      ? { ...row, action: e.target.checked ? 'book' : 'hold' }
                                      : row
                                  )
                                )
                              }
                              className="w-4 h-4 accent-teal-700 rounded"
                            />
                            Book Appointment
                          </label>
                          <label className="inline-flex items-center gap-1.5 font-semibold text-slate-600 cursor-pointer min-h-[32px]">
                            <input
                              type="checkbox"
                              checked={draft.action === 'skip'}
                              onChange={(e) =>
                                setVisitDrafts((prev) =>
                                  prev.map((row) =>
                                    row.id === draft.id
                                      ? { ...row, action: e.target.checked ? 'skip' : 'hold' }
                                      : row
                                  )
                                )
                              }
                              className="w-4 h-4 accent-slate-600 rounded"
                            />
                            Skip
                          </label>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                      <input
                        type="date"
                        disabled={alreadyBooked || draft.action === 'skip'}
                        value={draft.date}
                        onChange={(e) =>
                          setVisitDrafts((prev) =>
                            prev.map((row) =>
                              row.id === draft.id ? { ...row, date: e.target.value } : row
                            )
                          )
                        }
                        className={`${inputClass} sm:col-span-3`}
                      />
                      <input
                        type="time"
                        disabled={alreadyBooked || draft.action === 'skip'}
                        value={draft.time}
                        onChange={(e) =>
                          setVisitDrafts((prev) =>
                            prev.map((row) =>
                              row.id === draft.id ? { ...row, time: e.target.value } : row
                            )
                          )
                        }
                        className={`${inputClass} sm:col-span-2`}
                      />
                      <input
                        type="text"
                        disabled={alreadyBooked || draft.action === 'skip'}
                        value={draft.reason}
                        onChange={(e) =>
                          setVisitDrafts((prev) =>
                            prev.map((row) =>
                              row.id === draft.id ? { ...row, reason: e.target.value } : row
                            )
                          )
                        }
                        className={`${inputClass} sm:col-span-5`}
                      />
                      <input
                        type="number"
                        min={0}
                        disabled={alreadyBooked || draft.action === 'skip'}
                        value={draft.feeEstimate}
                        onChange={(e) =>
                          setVisitDrafts((prev) =>
                            prev.map((row) =>
                              row.id === draft.id ? { ...row, feeEstimate: e.target.value } : row
                            )
                          )
                        }
                        className={`${inputClass} sm:col-span-2 font-mono`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
              <span className="text-xs text-slate-600 tabular-nums">
                {visitDrafts.filter((d) => d.action === 'book').length} to book ·{' '}
                {visitDrafts.filter((d) => d.action === 'skip').length} to skip
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setBookModalMsg(null)}
                  className={btnSecondary}
                >
                  Cancel
                </button>
                <button type="submit" disabled={bookingBusy} className={btnPrimary}>
                  <CalendarCheck2 className="w-4 h-4" />
                  {bookingBusy ? 'Booking...' : 'Confirm Visit Bookings'}
                </button>
              </div>
            </div>
          </form>
        )}
      </Modal>

      {/* Attachment Preview Modal */}
      <Modal
        open={Boolean(previewMsg)}
        onClose={() => {
          setPreviewMsg(null);
          setPreviewUrl(null);
        }}
        title={previewMsg?.attachmentName || 'Attachment Preview'}
        size="lg"
      >
        {previewMsg && (
          <div className="space-y-4">
            {previewLoading ? (
              <div className="py-12 text-center text-sm text-slate-500">
                Loading attachment...
              </div>
            ) : previewUrl ? (
              previewMsg.attachmentType === 'application/pdf' ||
              previewUrl.startsWith('data:application/pdf') ? (
                <iframe
                  title="Inbox attachment preview"
                  src={previewUrl}
                  className="w-full h-96 rounded-lg border border-slate-200"
                />
              ) : (
                <img
                  src={previewUrl}
                  alt={previewMsg.attachmentName || 'Attachment'}
                  className="w-full max-h-[65vh] object-contain rounded-lg border border-slate-200 bg-slate-50"
                />
              )
            ) : (
              <div className="py-10 text-center text-sm text-slate-500">
                Attachment preview is unavailable.
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => void handleDownloadAttachment(previewMsg)}
                className={btnSecondary}
              >
                <Download className="w-4 h-4" />
                Download
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
