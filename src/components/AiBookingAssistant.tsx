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
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import type {
  AppointmentPaymentStatus,
  AppointmentServiceItem,
  ClinicFaq,
  ClinicService,
  ManualPaymentMethod,
} from '../types';
import {
  DEFAULT_ADVANCE_PAYMENT_DETAILS,
  DEFAULT_ADVANCE_PERCENT,
  DEFAULT_ADVANCE_THRESHOLD,
  computeAdvanceAmount,
  formatPKR,
  normalizePhoneDigits,
  todayISO,
} from '../utils';
import { fileToDataUrl } from '../fileDb';

export interface AdvanceConfig {
  threshold: number;
  percent: number;
  paymentDetails: string;
}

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
  serviceIds?: string[];
  paymentMethod?: ManualPaymentMethod;
  transactionId?: string;
  screenshotFile?: File;
  screenshotDataUrl?: string;
  screenshotName?: string;
  screenshotType?: string;
  consent: boolean;
  source: 'website_ai' | 'website';
}

export interface PublicBookingConfirmation {
  tokenNumber: number;
  clinicName: string;
  doctorName: string;
  room: string;
  feePkr: number;
  services?: AppointmentServiceItem[];
  billTotal?: number;
  advanceRequired?: boolean;
  advanceAmount?: number;
  remainingDue?: number;
  paymentStatus?: AppointmentPaymentStatus;
  paymentMethod?: string;
  transactionId?: string;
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
  billTotal?: number;
  advanceRequired?: boolean;
  advanceAmount?: number;
  remainingDue?: number;
  paymentStatus?: AppointmentPaymentStatus;
  paymentMethod?: string;
  transactionId?: string;
  rejectReason?: string;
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
  advanceConfig?: AdvanceConfig;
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
  | 'pick_services'
  | 'pick_date'
  | 'pick_slot'
  | 'patient_name'
  | 'patient_phone'
  | 'patient_reason'
  | 'advance_payment'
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
  advanceConfig,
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
  const effectiveAdvance = useMemo(
    () => ({
      threshold: Number(advanceConfig?.threshold ?? DEFAULT_ADVANCE_THRESHOLD),
      percent: Number(advanceConfig?.percent ?? DEFAULT_ADVANCE_PERCENT),
      paymentDetails: advanceConfig?.paymentDetails || DEFAULT_ADVANCE_PAYMENT_DETAILS,
    }),
    [advanceConfig]
  );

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
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>(todayISO());
  const [selectedTime, setSelectedTime] = useState<string>('');
  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [reason, setReason] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<ManualPaymentMethod>('Bank Transfer');
  const [transactionId, setTransactionId] = useState('');
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null);
  const [screenshotDataUrl, setScreenshotDataUrl] = useState('');
  const [screenshotName, setScreenshotName] = useState('');
  const [screenshotType, setScreenshotType] = useState('');
  const [advanceError, setAdvanceError] = useState('');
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

  const selectedServices = useMemo(
    () => services.filter((s) => selectedServiceIds.includes(s.id)),
    [services, selectedServiceIds]
  );

  const billTotal = useMemo(
    () =>
      Number(selectedDoctor?.fee || 0) +
      selectedServices.reduce((sum, s) => sum + Number(s.pricePkr || 0), 0),
    [selectedDoctor, selectedServices]
  );

  const advanceAmount = useMemo(
    () => computeAdvanceAmount(billTotal, effectiveAdvance.threshold, effectiveAdvance.percent),
    [billTotal, effectiveAdvance.threshold, effectiveAdvance.percent]
  );
  const advanceRequired = advanceAmount > 0;
  const remainingDue = Math.max(0, billTotal - advanceAmount);

  const append = (msg: Omit<ChatMessage, 'id'>) => {
    setMessages((prev) => [...prev, { ...msg, id: nextMsgId() }]);
  };

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, step, loadingSlots, bookingError, advanceError, open]);

  // Trigger preselection ONLY when a new CTA click increments preselectKey
  // (never when `doctors` array re-renders after a state update/booking)
  useEffect(() => {
    if (!open || !preselectKey || preselectKey === lastHandledPreselectRef.current) return;
    lastHandledPreselectRef.current = preselectKey;

    const matchedSvc = preselectedServiceName
      ? services.find(
          (s) => s.name.toLowerCase() === preselectedServiceName.trim().toLowerCase()
        )
      : undefined;

    if (preselectedDoctorId) {
      const doc = doctors.find((d) => d.id === preselectedDoctorId);
      if (doc) {
        setSelectedDoctorId(doc.id);
        setSelectedServiceIds(matchedSvc ? [matchedSvc.id] : []);
        setSelectedTime('');
        setReason(preselectedServiceName || '');
        setBookingError('');
        setAdvanceError('');
        setLastConfirmation(null);
        setConsent(false);
        setStep(services.length > 0 ? 'pick_services' : 'pick_date');
        setMessages([
          {
            id: nextMsgId(),
            sender: 'bot',
            text:
              services.length > 0
                ? `Great choice! You selected ${doc.name} (${doc.specialty}, fee ${formatPKR(doc.fee)}). Would you like to include any additional services below?`
                : `Great choice! Let's book with ${doc.name} (${doc.specialty}, fee ${formatPKR(doc.fee)}). Which date would you prefer?`,
          },
        ]);
      }
    } else if (preselectedServiceName) {
      setSelectedServiceIds(matchedSvc ? [matchedSvc.id] : []);
      setReason(preselectedServiceName);
      setBookingError('');
      setAdvanceError('');
      setLastConfirmation(null);
      setConsent(false);
      setStep('pick_doctor');
      setMessages([
        {
          id: nextMsgId(),
          sender: 'bot',
          text: `Sure, let's book for "${preselectedServiceName}"${matchedSvc ? ` (${formatPKR(matchedSvc.pricePkr)})` : ''}. Please choose a doctor below.`,
        },
      ]);
    }
  }, [open, preselectKey, preselectedDoctorId, preselectedServiceName, doctors, services]);

  const resetChat = () => {
    setStep('home');
    setSelectedDoctorId('');
    setSelectedServiceIds([]);
    setSelectedDate(todayISO());
    setSelectedTime('');
    setPatientName('');
    setPatientPhone('');
    setReason('');
    setPaymentMethod('Bank Transfer');
    setTransactionId('');
    setScreenshotFile(null);
    setScreenshotDataUrl('');
    setScreenshotName('');
    setScreenshotType('');
    setAdvanceError('');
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
    if (services.length > 0) {
      append({
        sender: 'bot',
        text: `${doc.name} consults for ${formatPKR(doc.fee)} (${doc.room || 'Consultation Room'}). Available: ${doc.days.join(', ')} (${formatTime12(doc.startTime)}–${formatTime12(doc.endTime)}). Select any clinic service below or continue with consultation only:`,
      });
      setStep('pick_services');
    } else {
      append({
        sender: 'bot',
        text: `${doc.name} consults for ${formatPKR(doc.fee)} (${doc.room || 'Consultation Room'}). Available: ${doc.days.join(', ')} (${formatTime12(doc.startTime)}–${formatTime12(doc.endTime)}). Select a date:`,
      });
      setStep('pick_date');
    }
  };

  const toggleServiceId = (id: string) => {
    setSelectedServiceIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const continueFromServices = () => {
    if (selectedServices.length > 0) {
      append({
        sender: 'user',
        text: `Services: ${selectedServices.map((s) => s.name).join(', ')}`,
      });
    } else {
      append({ sender: 'user', text: 'Consultation only' });
    }
    append({
      sender: 'bot',
      text: `Estimated bill total is ${formatPKR(billTotal)}.${advanceRequired ? ` Because this exceeds ${formatPKR(effectiveAdvance.threshold)}, a ${effectiveAdvance.percent}% advance (${formatPKR(advanceAmount)}) will be requested before confirmation.` : ''} Please select a date:`,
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

  const proceedAfterReason = (reasonText: string) => {
    setReason(reasonText);
    setBookingError('');
    setAdvanceError('');
    if (advanceRequired) {
      append({
        sender: 'bot',
        text: `Your total estimated bill is ${formatPKR(billTotal)}, which exceeds ${formatPKR(effectiveAdvance.threshold)}. Please pay a ${effectiveAdvance.percent}% advance of ${formatPKR(advanceAmount)} (remaining ${formatPKR(remainingDue)} payable at the clinic) and upload your payment screenshot below.`,
      });
      setStep('advance_payment');
    } else {
      append({
        sender: 'bot',
        text: 'Please review your appointment summary below, accept the privacy consent, and tap Confirm Booking.',
      });
      setStep('confirm');
    }
  };

  const handleAdvanceFilePick = async (file: File | undefined) => {
    if (!file) return;
    setAdvanceError('');
    const allowed = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf'];
    if (!allowed.includes(file.type)) {
      setAdvanceError('Payment proof must be PNG, JPG, WebP, or PDF.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setAdvanceError('Payment proof file must be under 10 MB.');
      return;
    }
    try {
      const dataUrl = await fileToDataUrl(file);
      setScreenshotFile(file);
      setScreenshotDataUrl(dataUrl);
      setScreenshotName(file.name);
      setScreenshotType(file.type);
    } catch {
      setAdvanceError('Could not read the selected file.');
    }
  };

  const handleAdvanceContinue = () => {
    setAdvanceError('');
    if (transactionId.trim().length < 4) {
      setAdvanceError('Please enter your Bank / JazzCash / EasyPaisa transaction ID.');
      return;
    }
    if (!screenshotFile && !screenshotDataUrl) {
      setAdvanceError('Please upload your payment screenshot or PDF receipt.');
      return;
    }
    append({
      sender: 'user',
      text: `${paymentMethod} advance ${formatPKR(advanceAmount)} (Txn: ${transactionId.trim()})`,
    });
    append({
      sender: 'bot',
      text: 'Thank you! Please review your booking and advance summary below, accept consent, and tap Confirm Booking.',
    });
    setStep('confirm');
  };

  const handleConfirmBooking = async () => {
    if (!selectedDoctor || !consent || submitting) return;
    if (advanceRequired && (transactionId.trim().length < 4 || (!screenshotFile && !screenshotDataUrl))) {
      setBookingError('Please provide your advance transaction ID and payment screenshot.');
      setStep('advance_payment');
      return;
    }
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
        serviceIds: selectedServiceIds,
        paymentMethod: advanceRequired ? paymentMethod : undefined,
        transactionId: advanceRequired ? transactionId.trim() : undefined,
        screenshotFile: advanceRequired ? screenshotFile || undefined : undefined,
        screenshotDataUrl: advanceRequired ? screenshotDataUrl || undefined : undefined,
        screenshotName: advanceRequired ? screenshotName || undefined : undefined,
        screenshotType: advanceRequired ? screenshotType || undefined : undefined,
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
        text: res.booking.advanceRequired
          ? `Your appointment Token #${res.booking.tokenNumber} is booked! Your ${formatPKR(res.booking.advanceAmount || 0)} advance screenshot is marked "Advance verification pending" and will be verified by our clinic desk.`
          : `Your appointment is confirmed! Please arrive 10 minutes before your slot and mention Token #${res.booking.tokenNumber} at reception.`,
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
      proceedAfterReason(text);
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
                            Token Issued
                          </span>
                          <span className="text-lg font-extrabold tabular-nums text-emerald-900">
                            Token #{m.confirmation.tokenNumber}
                          </span>
                        </div>
                        {m.confirmation.advanceRequired && (
                          <div className="rounded-lg bg-amber-100 border border-amber-300 px-2.5 py-1.5 text-[11px] font-bold text-amber-900">
                            Advance verification pending
                          </div>
                        )}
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
                          {m.confirmation.advanceRequired ? (
                            <>
                              <div className="tabular-nums">
                                <span className="font-semibold">Total Bill:</span>{' '}
                                {formatPKR(m.confirmation.billTotal || m.confirmation.feePkr)}
                              </div>
                              <div className="tabular-nums">
                                <span className="font-semibold">Advance Sent:</span>{' '}
                                {formatPKR(m.confirmation.advanceAmount || 0)}
                                {m.confirmation.transactionId
                                  ? ` (${m.confirmation.transactionId})`
                                  : ''}
                              </div>
                              <div className="tabular-nums">
                                <span className="font-semibold">Remaining at Clinic:</span>{' '}
                                {formatPKR(m.confirmation.remainingDue || 0)}
                              </div>
                            </>
                          ) : (
                            <div className="tabular-nums">
                              <span className="font-semibold">Total Fee:</span>{' '}
                              {formatPKR(m.confirmation.billTotal || m.confirmation.feePkr)} (pay at desk)
                            </div>
                          )}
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
                        {m.tokenInfo.advanceRequired && (
                          <div
                            className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold border ${
                              m.tokenInfo.paymentStatus === 'advance_verified'
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : m.tokenInfo.paymentStatus === 'advance_rejected'
                                  ? 'bg-rose-50 text-rose-800 border-rose-200'
                                  : 'bg-amber-50 text-amber-900 border-amber-200'
                            }`}
                          >
                            {m.tokenInfo.paymentStatus === 'advance_verified'
                              ? `Advance Verified (${formatPKR(m.tokenInfo.advanceAmount || 0)}) · Remaining: ${formatPKR(m.tokenInfo.remainingDue || 0)}`
                              : m.tokenInfo.paymentStatus === 'advance_rejected'
                                ? `Advance Rejected${m.tokenInfo.rejectReason ? `: ${m.tokenInfo.rejectReason}` : ''}`
                                : `Advance verification pending (${formatPKR(m.tokenInfo.advanceAmount || 0)})`}
                          </div>
                        )}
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
                          {m.tokenInfo.paymentStatus === 'advance_rejected' && (
                            <a
                              href={`#/clinic/${slug}/token?phone=${encodeURIComponent(lookupPhone)}&token=${m.tokenInfo.tokenNumber}`}
                              onClick={handleClose}
                              className="mt-1.5 inline-flex items-center justify-center w-full rounded-lg bg-rose-600 hover:bg-rose-700 text-white px-3 py-2 text-xs font-semibold"
                            >
                              Re-upload Advance Proof
                            </a>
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

              {step === 'pick_services' && selectedDoctor && (
                <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-2.5 shadow-xs">
                  <div className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    Optional Additional Services
                  </div>
                  <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                    {services.map((svc) => {
                      const checked = selectedServiceIds.includes(svc.id);
                      return (
                        <label
                          key={svc.id}
                          className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs cursor-pointer ${
                            checked ? 'border-teal-600 bg-teal-50/70' : 'border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleServiceId(svc.id)}
                              className="accent-teal-700"
                            />
                            <span className="font-medium text-slate-800 truncate">{svc.name}</span>
                          </span>
                          <span className="font-bold tabular-nums text-slate-900 shrink-0">
                            {formatPKR(svc.pricePkr)}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                  <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs space-y-0.5 tabular-nums">
                    <div className="flex justify-between">
                      <span className="text-slate-600">Total Bill:</span>
                      <span className="font-extrabold text-slate-900">{formatPKR(billTotal)}</span>
                    </div>
                    {advanceRequired && (
                      <div className="flex justify-between text-amber-800 font-semibold">
                        <span>{effectiveAdvance.percent}% Advance Required:</span>
                        <span>{formatPKR(advanceAmount)}</span>
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={continueFromServices}
                    className="w-full rounded-lg px-3 py-2.5 text-xs font-semibold text-white min-h-[40px]"
                    style={{ backgroundColor: primaryColor }}
                  >
                    Continue to Date Selection
                  </button>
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
                      append({ sender: 'user', text: 'Skip reason' });
                      proceedAfterReason('');
                    }}
                    className="rounded-full bg-white border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 min-h-[36px]"
                  >
                    Skip & Continue
                  </button>
                </div>
              )}

              {step === 'advance_payment' && selectedDoctor && (
                <div className="bg-white border border-amber-300 rounded-xl p-3.5 space-y-3 shadow-xs">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-900 uppercase tracking-wide">
                    <Wallet className="w-4 h-4 text-amber-700" />
                    {effectiveAdvance.percent}% Advance Required ({formatPKR(advanceAmount)})
                  </div>
                  <div className="rounded-lg bg-amber-50 border border-amber-200 p-2.5 text-xs space-y-1 tabular-nums">
                    <div className="flex justify-between">
                      <span className="text-slate-600">Total Bill:</span>
                      <span className="font-bold text-slate-900">{formatPKR(billTotal)}</span>
                    </div>
                    <div className="flex justify-between text-amber-900 font-bold">
                      <span>Advance Due Now ({effectiveAdvance.percent}%):</span>
                      <span>{formatPKR(advanceAmount)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Remaining at Clinic:</span>
                      <span className="font-semibold text-slate-900">{formatPKR(remainingDue)}</span>
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-[11px] text-slate-700 whitespace-pre-line">
                    <div className="font-bold text-slate-900 mb-0.5">Transfer Details:</div>
                    {effectiveAdvance.paymentDetails}
                  </div>
                  <div className="space-y-1">
                    <span className="text-[11px] font-semibold text-slate-700">Payment Method</span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['Bank Transfer', 'JazzCash', 'EasyPaisa'] as ManualPaymentMethod[]).map((method) => (
                        <button
                          key={method}
                          type="button"
                          onClick={() => setPaymentMethod(method)}
                          className={`rounded-lg border px-2 py-2 text-[11px] font-semibold cursor-pointer ${
                            paymentMethod === method
                              ? 'border-teal-700 bg-teal-50 text-teal-900'
                              : 'border-slate-200 text-slate-700'
                          }`}
                        >
                          {method}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-700">Transaction ID / Ref #</label>
                    <input
                      type="text"
                      value={transactionId}
                      onChange={(e) => setTransactionId(e.target.value)}
                      placeholder="e.g. TXN-984312 or TID"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-700">
                      Upload Payment Screenshot / PDF (max 10 MB)
                    </label>
                    <label className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 px-3 py-2.5 text-xs font-semibold text-slate-700 cursor-pointer">
                      <Upload className="w-4 h-4 text-teal-700" />
                      <span className="truncate">
                        {screenshotName || 'Choose Screenshot / Receipt'}
                      </span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,application/pdf"
                        className="hidden"
                        onChange={(e) => void handleAdvanceFilePick(e.target.files?.[0])}
                      />
                    </label>
                  </div>
                  {advanceError && (
                    <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-2">
                      {advanceError}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={handleAdvanceContinue}
                    className="w-full rounded-lg px-3 py-2.5 text-xs font-semibold text-white min-h-[42px]"
                    style={{ backgroundColor: primaryColor }}
                  >
                    Continue to Confirm Booking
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
                    {selectedServices.length > 0 && (
                      <div>
                        <span className="font-semibold">Services:</span>{' '}
                        {selectedServices.map((s) => `${s.name} (${formatPKR(s.pricePkr)})`).join(', ')}
                      </div>
                    )}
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
                    {advanceRequired ? (
                      <div className="rounded-lg bg-amber-50 border border-amber-200 p-2 mt-1 space-y-0.5 tabular-nums">
                        <div className="flex justify-between">
                          <span className="font-semibold">Total Bill:</span>
                          <span className="font-bold">{formatPKR(billTotal)}</span>
                        </div>
                        <div className="flex justify-between text-amber-900 font-bold">
                          <span>Advance Uploaded ({effectiveAdvance.percent}%):</span>
                          <span>{formatPKR(advanceAmount)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="font-semibold">Remaining at Clinic:</span>
                          <span>{formatPKR(remainingDue)}</span>
                        </div>
                        <div className="text-[11px] text-slate-600">
                          {paymentMethod} · Txn {transactionId} ({screenshotName})
                        </div>
                      </div>
                    ) : (
                      <div className="tabular-nums">
                        <span className="font-semibold">Total Fee:</span> {formatPKR(billTotal)}{' '}
                        (pay at clinic)
                      </div>
                    )}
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
                        setStep(advanceRequired ? 'advance_payment' : 'pick_slot');
                      }}
                      className="rounded-lg border border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 min-h-[42px]"
                    >
                      {advanceRequired ? 'Edit Payment' : 'Change Slot'}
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
