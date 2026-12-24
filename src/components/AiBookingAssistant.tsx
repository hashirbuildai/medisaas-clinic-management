import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bot,
  Calendar,
  CheckCircle2,
  Clock,
  Hash,
  MapPin,
  MessageSquare,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  X,
} from 'lucide-react';
import type { ClinicFaq, ClinicService } from '../types';
import { formatPKR, normalizePhoneDigits, todayISO } from '../utils';

export interface PublicDoctorItem {
  id: string;
  name: string;
  specialty: string;
  qualification: string;
  bio?: string;
  fee: number;
  room: string;
  days: string[];
  startTime: string;
  endTime: string;
  avatarUrl?: string;
  available: boolean;
  maxTokensPerDay?: number;
}

export interface PublicSlotResponse {
  date: string;
  dayLabel?: string;
  worksOnDay: boolean;
  doctorAvailable: boolean;
  remainingTokens: number;
  slots: Array<{ time: string; available: boolean }>;
}

export interface PublicBookingPayload {
  doctorId: string;
  date: string;
  time: string;
  patientName: string;
  phone: string;
  reason?: string;
  consent: boolean;
  source: 'website_ai';
}

export interface PublicBookingConfirmation {
  tokenNumber: number;
  clinicName: string;
  doctorName: string;
  room: string;
  feePkr: number;
  date: string;
  time: string;
  status: string;
  statusLink: string;
}

export interface PublicTokenLookupResult {
  tokenNumber: number;
  clinicName: string;
  doctorName: string;
  room: string;
  date: string;
  time: string;
  status: string;
  patientsAhead: number;
}

interface AiBookingAssistantProps {
  slug: string;
  clinicName: string;
  address: string;
  city: string;
  phone: string;
  whatsappNumber?: string;
  openTime: string;
  closeTime: string;
  workingDays: string[];
  primaryColor: string;
  doctors: PublicDoctorItem[];
  services: ClinicService[];
  faqs: ClinicFaq[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  preselectedDoctorId?: string | null;
  preselectedServiceName?: string | null;
  preselectKey?: number;
  loadSlots: (doctorId: string, date: string) => Promise<PublicSlotResponse>;
  bookAppointment: (
    payload: PublicBookingPayload
  ) => Promise<{ ok: boolean; error?: string; booking?: PublicBookingConfirmation }>;
  checkTokenStatus: (
    phone: string,
    tokenNumber: number
  ) => Promise<{ ok: boolean; error?: string; token?: PublicTokenLookupResult }>;
  onErrorToast?: (message: string) => void;
}

type Step =
  | 'home'
  | 'pick_doctor'
  | 'pick_date'
  | 'pick_slot'
  | 'patient_name'
  | 'patient_phone'
  | 'patient_reason'
  | 'confirm'
  | 'confirmed'
  | 'token_phone'
  | 'token_number';

interface ChatMessage {
  id: string;
  sender: 'bot' | 'user';
  text: string;
  isError?: boolean;
  confirmation?: PublicBookingConfirmation;
  tokenInfo?: PublicTokenLookupResult;
}

function addDaysISO(offset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatReadableDate(iso: string): string {
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3) return iso;
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  return dt.toLocaleDateString('en-PK', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

function formatTime12(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h)) return hhmm;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 || 12;
  return `${hour12}:${String(m || 0).padStart(2, '0')} ${suffix}`;
}

let msgSeq = 1;
const nextMsgId = () => `m_${Date.now()}_${msgSeq++}`;

export const AiBookingAssistant: React.FC<AiBookingAssistantProps> = ({
  slug,
  clinicName,
  address,
  city,
  phone,
  whatsappNumber,
  openTime,
  closeTime,
  workingDays,
  primaryColor,
  doctors,
  services,
  faqs,
  open,
  onOpenChange,
  preselectedDoctorId,
  preselectedServiceName,
  preselectKey = 0,
  loadSlots,
  bookAppointment,
  checkTokenStatus,
  onErrorToast,
}) => {
  const [step, setStep] = useState<Step>('home');
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: nextMsgId(),
      sender: 'bot',
      text: `Assalam-o-Alaikum! Welcome to ${clinicName}. I am your AI Booking Assistant. I can book your appointment token, check live queue status, or share fees, doctor timings, and clinic location.`,
    },
  ]);

  const [inputText, setInputText] = useState('');
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<string>(todayISO());
  const [selectedTime, setSelectedTime] = useState<string>('');
  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [reason, setReason] = useState('');
  const [consent, setConsent] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [lastConfirmation, setLastConfirmation] = useState<PublicBookingConfirmation | null>(null);

  const [slotData, setSlotData] = useState<PublicSlotResponse | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [lookupPhone, setLookupPhone] = useState('');
  const [checkingToken, setCheckingToken] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const lastHandledPreselectRef = useRef<number>(0);

  const selectedDoctor = useMemo(
    () => doctors.find((d) => d.id === selectedDoctorId) || null,
    [doctors, selectedDoctorId]
  );

  const append = (msg: Omit<ChatMessage, 'id'>) => {
    setMessages((prev) => [...prev, { ...msg, id: nextMsgId() }]);
  };

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, step, loadingSlots, bookingError, open]);

  // Trigger preselection ONLY when a new CTA click increments preselectKey
  // (never when `doctors` array re-renders after a state update/booking)
  useEffect(() => {
    if (!open || !preselectKey || preselectKey === lastHandledPreselectRef.current) return;
    lastHandledPreselectRef.current = preselectKey;

    if (preselectedDoctorId) {
      const doc = doctors.find((d) => d.id === preselectedDoctorId);
      if (doc) {
        setSelectedDoctorId(doc.id);
        setSelectedTime('');
        setReason(preselectedServiceName || '');
        setBookingError('');
        setLastConfirmation(null);
        setConsent(false);
        setStep('pick_date');
        setMessages([
          {
            id: nextMsgId(),
            sender: 'bot',
            text: `Great choice! Let's book with ${doc.name} (${doc.specialty}, fee ${formatPKR(doc.fee)}). Which date would you prefer?`,
          },
        ]);
      }
    } else if (preselectedServiceName) {
      setReason(preselectedServiceName);
      setBookingError('');
      setLastConfirmation(null);
      setConsent(false);
      setStep('pick_doctor');
      setMessages([
        {
          id: nextMsgId(),
          sender: 'bot',
          text: `Sure, let's book for "${preselectedServiceName}". Please choose a doctor below.`,
        },
      ]);
    }
  }, [open, preselectKey, preselectedDoctorId, preselectedServiceName, doctors]);

  const resetChat = () => {
    setStep('home');
    setSelectedDoctorId('');
    setSelectedDate(todayISO());
    setSelectedTime('');
    setPatientName('');
    setPatientPhone('');
    setReason('');
    setConsent(false);
    setBookingError('');
    setLastConfirmation(null);
    setSlotData(null);
    setInputText('');
    setLookupPhone('');
    setMessages([
      {
        id: nextMsgId(),
        sender: 'bot',
        text: `Assalam-o-Alaikum! Welcome back to ${clinicName}. How can I help you today?`,
      },
    ]);
  };

  // Only reset after user explicitly closes a completed booking session
  const handleClose = () => {
    onOpenChange(false);
    if (step === 'confirmed' || lastConfirmation) {
      resetChat();
    }
  };

  const startBooking = () => {
    setBookingError('');
    setLastConfirmation(null);
    append({ sender: 'user', text: 'Book an appointment' });
    if (doctors.length === 0) {
      append({
        sender: 'bot',
        text: `Online doctor schedules are being updated right now. Please call ${phone || 'our reception'} to reserve a slot.`,
      });
      setStep('home');
      return;
    }
    append({
      sender: 'bot',
      text: 'Which doctor would you like to consult? You can also ask me about fees or timings.',
    });
    setStep('pick_doctor');
  };

  const pickDoctor = (doc: PublicDoctorItem) => {
    setSelectedDoctorId(doc.id);
    setSelectedTime('');
    setBookingError('');
    append({ sender: 'user', text: `${doc.name} (${doc.specialty})` });
    append({
      sender: 'bot',
      text: `${doc.name} consults for ${formatPKR(doc.fee)} (${doc.room || 'Consultation Room'}). Available: ${doc.days.join(', ')} (${formatTime12(doc.startTime)}–${formatTime12(doc.endTime)}). Select a date:`,
    });
    setStep('pick_date');
  };

  const pickDate = async (isoDate: string) => {
    if (!selectedDoctor) return;
    setSelectedDate(isoDate);
    setSelectedTime('');
    setBookingError('');
    append({ sender: 'user', text: formatReadableDate(isoDate) });
    setLoadingSlots(true);
    setStep('pick_slot');
    try {
      const res = await loadSlots(selectedDoctor.id, isoDate);
      setSlotData(res);
      const openSlots = (res.slots || []).filter((s) => s.available);
      if (!res.worksOnDay) {
        append({
          sender: 'bot',
          text: `${selectedDoctor.name} does not sit on ${res.dayLabel || formatReadableDate(isoDate)}. Please pick another date.`,
        });
        setStep('pick_date');
      } else if (openSlots.length === 0) {
        append({
          sender: 'bot',
          text: `All tokens for ${selectedDoctor.name} on ${formatReadableDate(isoDate)} are full. Please choose another date.`,
        });
        setStep('pick_date');
      } else {
        append({
          sender: 'bot',
          text: `We have ${openSlots.length} open slot${openSlots.length === 1 ? '' : 's'} on ${formatReadableDate(isoDate)} (${res.remainingTokens} tokens remaining). Pick a time:`,
        });
      }
    } catch {
      append({
        sender: 'bot',
        isError: true,
        text: 'Could not load available slots right now. Please try another date or call reception.',
      });
      setStep('pick_date');
    } finally {
      setLoadingSlots(false);
    }
  };

  const pickSlot = (hhmm: string) => {
    setSelectedTime(hhmm);
    setBookingError('');
    append({ sender: 'user', text: formatTime12(hhmm) });
    append({
      sender: 'bot',
      text: 'Please type the patient’s full name.',
    });
    setStep('patient_name');
  };

  const startTokenCheck = () => {
    append({ sender: 'user', text: 'Check my token status' });
    append({
      sender: 'bot',
      text: 'Please enter the phone number used when booking (e.g. 0300-1234567).',
    });
    setStep('token_phone');
  };

  const answerFaqQuery = (rawQuery: string): boolean => {
    const q = rawQuery.toLowerCase();
    if (/(token|queue|turn|status|ahead)/.test(q)) {
      startTokenCheck();
      return true;
    }
    if (/(book|appointment|reserve|slot|visit|schedule)/.test(q)) {
      startBooking();
      return true;
    }
    if (/(fee|price|cost|charges|pkr|rs)/.test(q)) {
      const docFees = doctors
        .map((d) => `• ${d.name} (${d.specialty}): ${formatPKR(d.fee)}`)
        .join('\n');
      const svcFees = services
        .slice(0, 4)
        .map((s) => `• ${s.name}: ${formatPKR(s.pricePkr)}`)
        .join('\n');
      append({
        sender: 'bot',
        text: `Consultation fees at ${clinicName}:\n${docFees || 'Call clinic for current fees.'}${svcFees ? `\n\nCommon services:\n${svcFees}` : ''}`,
      });
      return true;
    }
    if (/(time|timing|open|close|hour|when|day)/.test(q)) {
      append({
        sender: 'bot',
        text: `${clinicName} is open ${workingDays.join(', ')} from ${formatTime12(openTime)} to ${formatTime12(closeTime)}. Would you like to book a slot?`,
      });
      return true;
    }
    if (/(where|address|location|map|direction|city)/.test(q)) {
      append({
        sender: 'bot',
        text: `You can visit us at: ${address}, ${city}. Call ${phone || 'reception'}${whatsappNumber ? ` or WhatsApp +${whatsappNumber}` : ''}.`,
      });
      return true;
    }
    if (/(doctor|specialist|physician|dr)/.test(q)) {
      const list = doctors
        .map(
          (d) =>
            `• ${d.name} — ${d.specialty} (${d.qualification}) · ${formatPKR(d.fee)} · ${d.days.join('/')}`
        )
        .join('\n');
      append({
        sender: 'bot',
        text: `Our doctors on duty:\n${list || 'Please check back soon.'}`,
      });
      return true;
    }
    if (/(phone|call|contact|whatsapp|number)/.test(q)) {
      append({
        sender: 'bot',
        text: `Clinic phone: ${phone || 'Not listed'}.${whatsappNumber ? ` WhatsApp: +${whatsappNumber}.` : ''}`,
      });
      return true;
    }
    const faqHit = faqs.find((f) => {
      const words = f.q
        .toLowerCase()
        .split(/\W+/)
        .filter((w) => w.length > 3);
      return words.some((w) => q.includes(w));
    });
    if (faqHit) {
      append({ sender: 'bot', text: `${faqHit.q}\n${faqHit.a}` });
      return true;
    }
    return false;
  };

  const handleConfirmBooking = async () => {
    if (!selectedDoctor || !consent || submitting) return;
    setBookingError('');
    setSubmitting(true);
    try {
      const res = await bookAppointment({
        doctorId: selectedDoctor.id,
        date: selectedDate,
        time: selectedTime,
        patientName: patientName.trim(),
        phone: patientPhone.trim(),
        reason: reason.trim() || 'Online clinic consultation',
        consent: true,
        source: 'website_ai',
      });
      if (!res.ok || !res.booking) {
        const errMsg = res.error || 'Sorry, I could not complete the booking. Please try again.';
        setBookingError(errMsg);
        onErrorToast?.(errMsg);
        append({
          sender: 'bot',
          isError: true,
          text: errMsg,
        });
        return;
      }
      setLastConfirmation(res.booking);
      setBookingError('');
      append({
        sender: 'bot',
        text: `Your appointment is confirmed! Please arrive 10 minutes before your slot and mention Token #${res.booking.tokenNumber} at reception.`,
        confirmation: res.booking,
      });
      setStep('confirmed');
    } catch (err) {
      const errMsg =
        err instanceof Error && err.message
          ? `Booking error: ${err.message}`
          : 'Network error while saving your booking. Your entered details are safe—please tap Confirm Booking to retry.';
      setBookingError(errMsg);
      onErrorToast?.(errMsg);
      append({
        sender: 'bot',
        isError: true,
        text: errMsg,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleTextSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = inputText.trim();
    if (!text) return;
    setInputText('');

    if (step === 'patient_name') {
      append({ sender: 'user', text });
      if (text.length < 2) {
        append({ sender: 'bot', text: 'Please enter a valid full name (at least 2 letters).' });
        return;
      }
      setPatientName(text);
      append({
        sender: 'bot',
        text: `Thanks, ${text}. What is the best phone / WhatsApp number for your token confirmation? (e.g. 0300-1234567)`,
      });
      setStep('patient_phone');
      return;
    }

    if (step === 'patient_phone') {
      append({ sender: 'user', text });
      if (normalizePhoneDigits(text).length < 10) {
        append({
          sender: 'bot',
          text: 'Please enter a valid Pakistani mobile number (10–11 digits, e.g. 0300-1234567).',
        });
        return;
      }
      setPatientPhone(text);
      append({
        sender: 'bot',
        text: 'Any brief reason for the visit? (optional — type a note or tap Skip)',
      });
      setStep('patient_reason');
      return;
    }

    if (step === 'patient_reason') {
      append({ sender: 'user', text });
      setReason(text);
      setBookingError('');
      append({
        sender: 'bot',
        text: 'Please review your appointment summary below, accept the privacy consent, and tap Confirm Booking.',
      });
      setStep('confirm');
      return;
    }

    if (step === 'token_phone') {
      append({ sender: 'user', text });
      if (normalizePhoneDigits(text).length < 10) {
        append({
          sender: 'bot',
          text: 'Please enter a valid 10–11 digit phone number (e.g. 0300-1234567).',
        });
        return;
      }
      setLookupPhone(text);
      append({ sender: 'bot', text: 'Now enter your token number (digits only, e.g. 4).' });
      setStep('token_number');
      return;
    }

    if (step === 'token_number') {
      append({ sender: 'user', text: `Token #${text}` });
      const tokNum = Math.floor(Number(text.replace(/\D/g, '')));
      if (!Number.isFinite(tokNum) || tokNum < 1) {
        append({ sender: 'bot', text: 'Please enter a valid numeric token number.' });
        return;
      }
      setCheckingToken(true);
      try {
        const res = await checkTokenStatus(lookupPhone, tokNum);
        if (!res.ok || !res.token) {
          append({
            sender: 'bot',
            isError: true,
            text:
              res.error ||
              'No appointment matched that phone number and token number. Please double-check and try again.',
          });
        } else {
          append({
            sender: 'bot',
            text: `Here is the live status for Token #${res.token.tokenNumber}:`,
            tokenInfo: res.token,
          });
        }
      } catch {
        append({
          sender: 'bot',
          isError: true,
          text: 'Could not reach the token status service right now. Please try again.',
        });
      } finally {
        setCheckingToken(false);
        setStep('home');
      }
      return;
    }

    append({ sender: 'user', text });
    if (!answerFaqQuery(text)) {
      append({
        sender: 'bot',
        text: `I can help you book an appointment, check a live token, or share fees, timings, doctors, and clinic location. Tap one of the quick options below!`,
      });
    }
  };

  const quickDates = useMemo(
    () => [
      { iso: addDaysISO(0), label: 'Today' },
      { iso: addDaysISO(1), label: 'Tomorrow' },
      { iso: addDaysISO(2), label: formatReadableDate(addDaysISO(2)) },
    ],
    []
  );

  const openSlots = slotData ? slotData.slots.filter((s) => s.available) : [];

  return (
    <>
      {/* Floating launcher button */}
      {!open && (
        <button
          type="button"
          onClick={() => onOpenChange(true)}
          aria-label="Open AI Booking Assistant"
          className="fixed bottom-20 right-4 md:bottom-6 md:right-6 z-40 inline-flex items-center gap-2.5 rounded-full px-4 py-3.5 text-sm font-semibold text-white shadow-lg hover:shadow-xl transition-transform hover:scale-[1.02] active:scale-[0.98] min-h-[48px]"
          style={{ backgroundColor: primaryColor }}
        >
          <Sparkles className="w-4 h-4" />
          <span>AI Booking Assistant</span>
        </button>
      )}

      {/* Drawer / Modal */}
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-end md:justify-end bg-slate-950/35 md:bg-transparent md:pointer-events-none"
          role="dialog"
          aria-label="AI Booking Assistant"
        >
          <div className="pointer-events-auto w-full md:w-[400px] h-[88dvh] md:h-[600px] md:max-h-[calc(100vh-32px)] md:m-5 bg-white md:rounded-2xl rounded-t-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
            {/* Header */}
            <div
              className="px-4 py-3.5 text-white flex items-center justify-between gap-3 shrink-0"
              style={{ backgroundColor: primaryColor }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                  <Bot className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold leading-tight truncate">
                    AI Booking Assistant
                  </div>
                  <div className="text-[11px] text-white/85 truncate">{clinicName}</div>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={resetChat}
                  title="Restart conversation"
                  className="p-2 rounded-lg hover:bg-white/15 transition min-w-[36px] min-h-[36px] flex items-center justify-center"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  aria-label="Close assistant"
                  className="p-2 rounded-lg hover:bg-white/15 transition min-w-[36px] min-h-[36px] flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Messages */}
            <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-slate-50">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-line ${
                      m.sender === 'user'
                        ? 'text-white rounded-br-sm'
                        : m.isError
                          ? 'bg-rose-50 text-rose-800 border border-rose-200 rounded-bl-sm'
                          : 'bg-white text-slate-800 border border-slate-200 rounded-bl-sm shadow-xs'
                    }`}
                    style={m.sender === 'user' ? { backgroundColor: primaryColor } : undefined}
                  >
                    {m.text}

                    {m.confirmation && (
                      <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-slate-900 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                            <CheckCircle2 className="w-4 h-4" />
                            Confirmed
                          </span>
                          <span className="text-lg font-extrabold tabular-nums text-emerald-900">
                            Token #{m.confirmation.tokenNumber}
                          </span>
                        </div>
                        <div className="text-xs text-slate-700 space-y-1">
                          <div>
                            <span className="font-semibold">Doctor:</span>{' '}
                            {m.confirmation.doctorName}
                          </div>
                          {m.confirmation.room && (
                            <div>
                              <span className="font-semibold">Room:</span> {m.confirmation.room}
                            </div>
                          )}
                          <div className="tabular-nums">
                            <span className="font-semibold">Date & Time:</span>{' '}
                            {formatReadableDate(m.confirmation.date)} at{' '}
                            {formatTime12(m.confirmation.time)}
                          </div>
                          <div className="tabular-nums">
                            <span className="font-semibold">Consultation Fee:</span>{' '}
                            {formatPKR(m.confirmation.feePkr)} (pay at desk)
                          </div>
                        </div>
                        <div className="flex flex-col gap-2 pt-0.5">
                          <a
                            href={m.confirmation.statusLink}
                            onClick={handleClose}
                            className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2.5 text-xs font-semibold text-white min-h-[40px]"
                            style={{ backgroundColor: primaryColor }}
                          >
                            <Hash className="w-3.5 h-3.5" />
                            Check My Token
                          </a>
                          <button
                            type="button"
                            onClick={handleClose}
                            className="w-full inline-flex items-center justify-center rounded-lg border border-emerald-300 bg-white hover:bg-emerald-100/50 px-3 py-2 text-xs font-semibold text-emerald-900 min-h-[38px]"
                          >
                            Done & Close
                          </button>
                        </div>
                      </div>
                    )}

                    {m.tokenInfo && (
                      <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-slate-900 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                            Token #{m.tokenInfo.tokenNumber}
                          </span>
                          <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-teal-100 text-teal-800">
                            {m.tokenInfo.status}
                          </span>
                        </div>
                        <div className="text-xs text-slate-700 space-y-0.5">
                          <div>
                            <span className="font-semibold">Doctor:</span> {m.tokenInfo.doctorName}
                          </div>
                          {m.tokenInfo.room && (
                            <div>
                              <span className="font-semibold">Room:</span> {m.tokenInfo.room}
                            </div>
                          )}
                          <div className="tabular-nums">
                            <span className="font-semibold">Slot:</span>{' '}
                            {formatReadableDate(m.tokenInfo.date)} ·{' '}
                            {formatTime12(m.tokenInfo.time)}
                          </div>
                          {m.tokenInfo.status === 'Waiting' && (
                            <div className="pt-1 font-semibold text-teal-800 tabular-nums">
                              Patients ahead: {m.tokenInfo.patientsAhead}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {/* Interactive Controls per Step */}
              {(step === 'home' || step === 'confirmed') && (
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={startBooking}
                    className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold text-white min-h-[38px]"
                    style={{ backgroundColor: primaryColor }}
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    {step === 'confirmed' ? 'Book Another' : 'Book Appointment'}
                  </button>
                  <button
                    type="button"
                    onClick={startTokenCheck}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white border border-slate-200 hover:border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 min-h-[38px]"
                  >
                    <Hash className="w-3.5 h-3.5" />
                    Check My Token
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      append({ sender: 'user', text: 'Fees & timings' });
                      answerFaqQuery('fees');
                      answerFaqQuery('timings');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white border border-slate-200 hover:border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 min-h-[38px]"
                  >
                    <Clock className="w-3.5 h-3.5" />
                    Fees & Timings
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      append({ sender: 'user', text: 'Location & doctors' });
                      answerFaqQuery('location');
                      answerFaqQuery('doctors');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white border border-slate-200 hover:border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 min-h-[38px]"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    Location & Doctors
                  </button>
                </div>
              )}

              {step === 'pick_doctor' && (
                <div className="space-y-2 pt-1">
                  {doctors.map((doc) => (
                    <button
                      key={doc.id}
                      type="button"
                      onClick={() => pickDoctor(doc)}
                      className="w-full text-left bg-white hover:bg-teal-50/40 border border-slate-200 hover:border-teal-300 rounded-xl p-3 transition flex items-center justify-between gap-2 min-h-[56px]"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center shrink-0 overflow-hidden">
                          {doc.avatarUrl ? (
                            <img
                              src={doc.avatarUrl}
                              alt={doc.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Stethoscope className="w-4 h-4 text-slate-500" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 truncate">
                            {doc.name}
                          </div>
                          <div className="text-xs text-slate-500 truncate">{doc.specialty}</div>
                        </div>
                      </div>
                      <div className="text-xs font-bold tabular-nums text-slate-800 shrink-0">
                        {formatPKR(doc.fee)}
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {step === 'pick_date' && (
                <div className="space-y-2 pt-1">
                  <div className="flex flex-wrap gap-2">
                    {quickDates.map((d) => (
                      <button
                        key={d.iso}
                        type="button"
                        onClick={() => pickDate(d.iso)}
                        className="rounded-lg bg-white border border-slate-200 hover:border-teal-400 px-3 py-2 text-xs font-semibold text-slate-800 min-h-[40px]"
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>
                  <label className="block bg-white border border-slate-200 rounded-xl p-2.5">
                    <span className="block text-[11px] font-medium text-slate-500 mb-1">
                      Or choose another date
                    </span>
                    <input
                      type="date"
                      min={todayISO()}
                      value={selectedDate}
                      onChange={(e) => {
                        if (e.target.value) pickDate(e.target.value);
                      }}
                      className="w-full text-sm text-slate-900 focus:outline-none"
                    />
                  </label>
                </div>
              )}

              {step === 'pick_slot' && (
                <div className="pt-1">
                  {loadingSlots ? (
                    <div className="text-xs text-slate-500 py-2">Checking live schedule...</div>
                  ) : (
                    <div className="grid grid-cols-3 gap-2">
                      {openSlots.map((slot) => (
                        <button
                          key={slot.time}
                          type="button"
                          onClick={() => pickSlot(slot.time)}
                          className="rounded-lg bg-white border border-slate-200 hover:border-teal-500 hover:bg-teal-50 py-2 px-2 text-xs font-semibold tabular-nums text-slate-800 min-h-[40px]"
                        >
                          {formatTime12(slot.time)}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {step === 'patient_reason' && (
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setBookingError('');
                      append({ sender: 'user', text: 'Skip reason' });
                      append({
                        sender: 'bot',
                        text: 'Please review your appointment summary below, accept the privacy consent, and tap Confirm Booking.',
                      });
                      setStep('confirm');
                    }}
                    className="rounded-full bg-white border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 min-h-[36px]"
                  >
                    Skip & Review Summary
                  </button>
                </div>
              )}

              {step === 'confirm' && selectedDoctor && (
                <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-3 shadow-xs">
                  <div className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    Booking Summary
                  </div>
                  <div className="text-xs text-slate-700 space-y-1">
                    <div>
                      <span className="font-semibold">Doctor:</span> {selectedDoctor.name}
                    </div>
                    <div className="tabular-nums">
                      <span className="font-semibold">When:</span>{' '}
                      {formatReadableDate(selectedDate)} at {formatTime12(selectedTime)}
                    </div>
                    <div>
                      <span className="font-semibold">Patient:</span> {patientName}
                    </div>
                    <div className="tabular-nums">
                      <span className="font-semibold">Phone:</span> {patientPhone}
                    </div>
                    {reason && (
                      <div>
                        <span className="font-semibold">Reason:</span> {reason}
                      </div>
                    )}
                    <div className="tabular-nums">
                      <span className="font-semibold">Fee:</span> {formatPKR(selectedDoctor.fee)}{' '}
                      (pay at clinic)
                    </div>
                  </div>
                  {bookingError && (
                    <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                      <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      <span>{bookingError}</span>
                    </div>
                  )}
                  <label className="flex items-start gap-2 text-[11px] text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={consent}
                      onChange={(e) => setConsent(e.target.checked)}
                      className="mt-0.5 rounded border-slate-300"
                    />
                    <span>
                      I consent to share my name and phone number with {clinicName} solely to
                      create and track my appointment token.
                    </span>
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={!consent || submitting}
                      onClick={handleConfirmBooking}
                      className="flex-1 rounded-lg px-3 py-2.5 text-xs font-semibold text-white disabled:opacity-50 min-h-[42px]"
                      style={{ backgroundColor: primaryColor }}
                    >
                      {submitting ? 'Confirming...' : 'Confirm Booking'}
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => {
                        setBookingError('');
                        setStep('pick_slot');
                      }}
                      className="rounded-lg border border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 min-h-[42px]"
                    >
                      Change Slot
                    </button>
                  </div>
                </div>
              )}

              {checkingToken && (
                <div className="text-xs text-slate-500">Checking live queue status...</div>
              )}
            </div>

            {/* Privacy note + input */}
            <div className="border-t border-slate-200 bg-white px-3 pt-2 pb-3 shrink-0 space-y-2">
              <div className="flex items-center gap-1.5 text-[10px] text-slate-500 px-1">
                <ShieldCheck className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                <span className="truncate">
                  Private booking — other patients’ details are never shown.
                </span>
              </div>
              <form onSubmit={handleTextSubmit} className="flex items-center gap-2">
                <input
                  type={
                    step === 'token_number'
                      ? 'number'
                      : step === 'patient_phone' || step === 'token_phone'
                        ? 'tel'
                        : 'text'
                  }
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder={
                    step === 'patient_name'
                      ? 'Type patient full name...'
                      : step === 'patient_phone' || step === 'token_phone'
                        ? 'e.g. 0300-1234567'
                        : step === 'patient_reason'
                          ? 'Brief reason for visit...'
                          : step === 'token_number'
                            ? 'Enter token number...'
                            : 'Ask about fees, timings, or booking...'
                  }
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-teal-500 focus:outline-none min-h-[44px]"
                />
                <button
                  type="submit"
                  aria-label="Send message"
                  className="rounded-xl p-2.5 text-white shrink-0 min-w-[44px] min-h-[44px] flex items-center justify-center"
                  style={{ backgroundColor: primaryColor }}
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
              <div className="flex items-center justify-between px-1 text-[10px] text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <MessageSquare className="w-3 h-3" /> Instant clinic booking
                </span>
                <a
                  href={`#/clinic/${slug}/token`}
                  onClick={handleClose}
                  className="hover:underline text-slate-500 font-medium"
                >
                  Open Token Page
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
