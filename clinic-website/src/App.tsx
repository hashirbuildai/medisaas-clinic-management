import React, { useEffect, useState } from 'react';
import {
  Bot,
  Calendar,
  CheckCircle2,
  Clock,
  Hash,
  Lock,
  MapPin,
  Menu,
  MessageCircle,
  Phone,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Upload,
  Wallet,
  X,
} from 'lucide-react';

const CLINIC_SLUG = (import.meta.env.VITE_CLINIC_SLUG as string | undefined) || 'shifa-care';
const API_BASE_URL = (
  (import.meta.env.VITE_API_BASE_URL as string | undefined) || 'https://medisaas-clinic.pages.dev'
).replace(/\/+$/, '');
const API_KEY = (import.meta.env.VITE_API_KEY as string | undefined) || '';
const apiHeaders = (extra?: Record<string, string>): Record<string, string> => ({
  ...(API_KEY ? { 'X-Api-Key': API_KEY } : {}),
  ...(extra || {}),
});

interface ClinicProfile {
  slug: string;
  name: string;
  logoInitials?: string;
  logoDataUrl?: string;
  primaryColor?: string;
  tagline?: string;
  about?: string;
  city: string;
  address?: string;
  phone?: string;
  whatsappNumber?: string;
  mapsUrl?: string;
  coverImageUrl?: string;
  openTime?: string;
  closeTime?: string;
  workingDays?: string[];
  plan: string;
  proEnabled: boolean;
  websiteEnabled: boolean;
  clinicActive: boolean;
  upgradeRequired: boolean;
  advanceConfig?: {
    threshold: number;
    percent: number;
    paymentDetails: string;
  };
}

interface Doctor {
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
}

interface Service {
  id: string;
  name: string;
  description: string;
  pricePkr: number;
  durationMin: number;
}

interface Faq {
  q: string;
  a: string;
}

interface BookingResult {
  tokenNumber: number;
  doctorName: string;
  room: string;
  feePkr: number;
  billTotal?: number;
  advanceRequired?: boolean;
  advanceAmount?: number;
  remainingDue?: number;
  paymentStatus?: string;
  transactionId?: string;
  date: string;
  time: string;
}

interface TokenInfo {
  tokenNumber: number;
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
  paymentStatus?: string;
  rejectReason?: string;
}

const DEFAULT_ADVANCE_THRESHOLD = 5000;
const DEFAULT_ADVANCE_PERCENT = 5;
const DEFAULT_ADVANCE_PAYMENT_DETAILS =
  'Bank Transfer: Meezan Bank — 0214-0105582911 (Clinic Care) | JazzCash / EasyPaisa: 0300-4411220';

function computeAdvanceAmount(total: number, threshold = 5000, percent = 5): number {
  const cleanTotal = Math.max(0, Math.round(Number(total) || 0));
  if (cleanTotal <= Math.max(0, Number(threshold) || 0)) return 0;
  const pct = Math.max(0, Number(percent) || 0);
  if (pct <= 0) return 0;
  return Math.max(100, Math.round((cleanTotal * pct) / 100));
}

const formatPKR = (n: number) => `Rs ${Math.round(Number(n) || 0).toLocaleString('en-PK')}`;

const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export default function App() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [clinic, setClinic] = useState<ClinicProfile | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [faqs, setFaqs] = useState<Faq[]>([]);

  // Booking drawer state
  const [bookOpen, setBookOpen] = useState(false);
  const [doctorId, setDoctorId] = useState('');
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const [date, setDate] = useState(todayISO());
  const [slots, setSlots] = useState<Array<{ time: string; available: boolean }>>([]);
  const [selectedTime, setSelectedTime] = useState('');
  const [patientName, setPatientName] = useState('');
  const [phone, setPhone] = useState('');
  const [reason, setReason] = useState('');
  const [payMethod, setPayMethod] = useState<'Bank Transfer' | 'JazzCash' | 'EasyPaisa'>('Bank Transfer');
  const [txnId, setTxnId] = useState('');
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null);
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [bookError, setBookError] = useState('');
  const [confirmation, setConfirmation] = useState<BookingResult | null>(null);

  // Token status state + re-upload
  const [tokPhone, setTokPhone] = useState('');
  const [tokNum, setTokNum] = useState('');
  const [tokResult, setTokResult] = useState<TokenInfo | null>(null);
  const [tokError, setTokError] = useState('');
  const [reupMethod, setReupMethod] = useState<'Bank Transfer' | 'JazzCash' | 'EasyPaisa'>('Bank Transfer');
  const [reupTxnId, setReupTxnId] = useState('');
  const [reupFile, setReupFile] = useState<File | null>(null);
  const [reupBusy, setReupBusy] = useState(false);
  const [reupError, setReupError] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState('services');

  const scrollToSection = (sectionId: string) => {
    setMobileMenuOpen(false);
    setActiveSection(sectionId);
    const el = document.getElementById(sectionId);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  useEffect(() => {
    const ids = ['services', 'doctors', 'timings', 'location', 'token-status', 'faq'];
    const onScroll = () => {
      const y = window.scrollY + 120;
      let curr = 'services';
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.offsetTop <= y) curr = id;
      }
      setActiveSection(curr);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    fetch(`${API_BASE_URL}/api/public/clinic/${encodeURIComponent(CLINIC_SLUG)}`, {
      headers: apiHeaders(),
    })
      .then(async (res) => {
        const data = (await res.json()) as {
          error?: string;
          clinic?: ClinicProfile;
          services?: Service[];
          doctors?: Doctor[];
          faqs?: Faq[];
        };
        if (!res.ok || !data.clinic) {
          if (res.status === 401 || res.status === 403) {
            throw new Error(
              data.error ||
                'Valid VITE_API_KEY required. Ask your MediSaaS Platform Admin to enable Website API and generate your clinic API key.'
            );
          }
          throw new Error(data.error || 'Unable to load clinic profile.');
        }
        setClinic(data.clinic);
        setServices(data.services || []);
        setDoctors(data.doctors || []);
        setFaqs(data.faqs || []);
        document.title = `${data.clinic.name} — Book Appointment`;
        if (data.doctors?.[0]) setDoctorId(data.doctors[0].id);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to connect to clinic API.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!bookOpen || !doctorId || !date || !clinic?.proEnabled) return;
    setSelectedTime('');
    fetch(
      `${API_BASE_URL}/api/public/clinic/${encodeURIComponent(CLINIC_SLUG)}/slots?doctor_id=${encodeURIComponent(doctorId)}&date=${encodeURIComponent(date)}`,
      { headers: apiHeaders() }
    )
      .then((r) => r.json())
      .then((data: { slots?: Array<{ time: string; available: boolean }> }) => {
        setSlots((data.slots || []).filter((s) => s.available));
      })
      .catch(() => setSlots([]));
  }, [bookOpen, doctorId, date, clinic?.proEnabled]);

  const activeDoc = doctors.find((d) => d.id === doctorId);
  const chosenServices = services.filter((s) => selectedServiceIds.includes(s.id));
  const bookingTotal =
    Number(activeDoc?.fee || 0) +
    chosenServices.reduce((sum, s) => sum + Number(s.pricePkr || 0), 0);
  const advThreshold = Number(clinic?.advanceConfig?.threshold ?? DEFAULT_ADVANCE_THRESHOLD);
  const advPercent = Number(clinic?.advanceConfig?.percent ?? DEFAULT_ADVANCE_PERCENT);
  const advDetails = clinic?.advanceConfig?.paymentDetails || DEFAULT_ADVANCE_PAYMENT_DETAILS;
  const bookingAdvance = computeAdvanceAmount(bookingTotal, advThreshold, advPercent);
  const advanceNeeded = bookingAdvance > 0;
  const remainingAtClinic = Math.max(0, bookingTotal - bookingAdvance);

  const submitBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!consent || !selectedTime || !doctorId) return;
    if (advanceNeeded) {
      if (txnId.trim().length < 4) {
        setBookError('Please enter your transaction ID for the advance payment.');
        return;
      }
      if (!screenshotFile) {
        setBookError('Please upload your advance payment screenshot before confirming.');
        return;
      }
    }
    setSubmitting(true);
    setBookError('');
    try {
      let res: Response;
      if (advanceNeeded && screenshotFile) {
        const fd = new FormData();
        fd.append('doctorId', doctorId);
        fd.append('date', date);
        fd.append('time', selectedTime);
        fd.append('patientName', patientName);
        fd.append('phone', phone);
        if (reason) fd.append('reason', reason);
        fd.append('serviceIds', JSON.stringify(selectedServiceIds));
        fd.append('paymentMethod', payMethod);
        fd.append('transactionId', txnId.trim());
        fd.append('screenshot', screenshotFile);
        fd.append('consent', 'true');
        fd.append('source', 'website_ai');
        res = await fetch(
          `${API_BASE_URL}/api/public/clinic/${encodeURIComponent(CLINIC_SLUG)}/book`,
          {
            method: 'POST',
            headers: apiHeaders(),
            body: fd,
          }
        );
      } else {
        res = await fetch(
          `${API_BASE_URL}/api/public/clinic/${encodeURIComponent(CLINIC_SLUG)}/book`,
          {
            method: 'POST',
            headers: apiHeaders({ 'Content-Type': 'application/json' }),
            body: JSON.stringify({
              doctorId,
              date,
              time: selectedTime,
              patientName,
              phone,
              reason,
              serviceIds: selectedServiceIds,
              consent,
              source: 'website_ai',
            }),
          }
        );
      }
      const data = (await res.json()) as { error?: string; booking?: BookingResult };
      if (!res.ok || !data.booking) {
        setBookError(data.error || 'Booking failed.');
        return;
      }
      setConfirmation(data.booking);
      setTokPhone(phone);
      setTokNum(String(data.booking.tokenNumber));
    } catch {
      setBookError('Network error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const fetchTokenStatus = async (p: string, t: string) => {
    setTokError('');
    setReupError('');
    setTokResult(null);
    const res = await fetch(
      `${API_BASE_URL}/api/public/clinic/${encodeURIComponent(CLINIC_SLUG)}/token-status?phone=${encodeURIComponent(p)}&token=${encodeURIComponent(t)}`,
      { headers: apiHeaders() }
    );
    const data = (await res.json()) as { error?: string; token?: TokenInfo };
    if (!res.ok || !data.token) {
      setTokError(data.error || 'No matching token found.');
      return;
    }
    setTokResult(data.token);
  };

  const checkToken = async (e: React.FormEvent) => {
    e.preventDefault();
    await fetchTokenStatus(tokPhone, tokNum);
  };

  const submitReupload = async () => {
    if (!tokResult) return;
    setReupError('');
    if (reupTxnId.trim().length < 4) {
      setReupError('Please enter your new transaction ID.');
      return;
    }
    if (!reupFile) {
      setReupError('Please upload your payment screenshot or PDF receipt.');
      return;
    }
    setReupBusy(true);
    try {
      const fd = new FormData();
      fd.append('phone', tokPhone.trim());
      fd.append('tokenNumber', String(tokResult.tokenNumber));
      fd.append('paymentMethod', reupMethod);
      fd.append('transactionId', reupTxnId.trim());
      fd.append('screenshot', reupFile);
      const res = await fetch(
        `${API_BASE_URL}/api/public/clinic/${encodeURIComponent(CLINIC_SLUG)}/reupload-advance`,
        {
          method: 'POST',
          headers: apiHeaders(),
          body: fd,
        }
      );
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setReupError(data.error || 'Could not submit updated proof.');
        return;
      }
      setReupTxnId('');
      setReupFile(null);
      await fetchTokenStatus(tokPhone, String(tokResult.tokenNumber));
    } catch {
      setReupError('Network error while uploading proof.');
    } finally {
      setReupBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-600 text-sm">
        Loading clinic website...
      </div>
    );
  }

  if (error || !clinic) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-2">
          <h1 className="text-xl font-bold text-slate-900">Clinic website unavailable</h1>
          <p className="text-sm text-slate-600">
            {error || 'Please check VITE_CLINIC_SLUG, VITE_API_KEY, and VITE_API_BASE_URL.'}
          </p>
        </div>
      </div>
    );
  }

  const primary = clinic.primaryColor || '#0F766E';

  if (!clinic.proEnabled || !clinic.websiteEnabled || !clinic.clinicActive) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-3">
          <Lock className="w-8 h-8 text-amber-600 mx-auto" />
          <h1 className="text-xl font-bold text-slate-900">{clinic.name}</h1>
          <p className="text-sm text-slate-600">
            External clinic website connect is available on the MediSaaS Pro plan once activated by Platform Admin.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-2.5 min-w-0 cursor-pointer text-left"
          >
            <div
              className="w-9 h-9 rounded-xl text-white font-bold text-sm flex items-center justify-center shrink-0 overflow-hidden"
              style={{ backgroundColor: primary }}
            >
              {clinic.logoDataUrl ? (
                <img src={clinic.logoDataUrl} alt={clinic.name} className="w-full h-full object-cover" />
              ) : (
                clinic.logoInitials || 'MC'
              )}
            </div>
            <span className="font-bold truncate">{clinic.name}</span>
          </button>

          <nav className="hidden md:flex items-center gap-5 text-sm font-medium">
            {[
              { id: 'services', label: 'Services' },
              { id: 'doctors', label: 'Doctors' },
              { id: 'timings', label: 'Timings' },
              { id: 'location', label: 'Location' },
              { id: 'token-status', label: 'Check Token' },
              { id: 'faq', label: 'FAQ' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className={`cursor-pointer whitespace-nowrap pb-0.5 ${
                  activeSection === item.id
                    ? 'text-slate-950 font-bold border-b-2 border-teal-700'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setConfirmation(null);
                setBookOpen(true);
              }}
              className="hidden sm:inline-flex rounded-xl px-4 py-2 text-sm font-semibold text-white min-h-[40px] cursor-pointer"
              style={{ backgroundColor: primary }}
            >
              Book
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle menu"
              className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 text-slate-700"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1 shadow-lg">
            {[
              { id: 'services', label: 'Services' },
              { id: 'doctors', label: 'Doctors' },
              { id: 'timings', label: 'Timings' },
              { id: 'location', label: 'Location' },
              { id: 'token-status', label: 'Check Token' },
              { id: 'faq', label: 'FAQ' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-semibold ${
                  activeSection === item.id ? 'bg-teal-50 text-teal-800' : 'text-slate-700'
                }`}
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setConfirmation(null);
                setBookOpen(true);
              }}
              className="w-full mt-2 rounded-xl py-2.5 text-sm font-bold text-white"
              style={{ backgroundColor: primary }}
            >
              Book Appointment
            </button>
          </div>
        )}
      </header>

      <section className="bg-slate-900 text-white py-16 sm:py-24 px-4">
        <div className="max-w-5xl mx-auto space-y-5">
          <div id="timings" className="scroll-mt-24 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs">
            <Clock className="w-3.5 h-3.5" />
            <span>
              {(clinic.workingDays || []).join(', ')} · {clinic.openTime} – {clinic.closeTime}
            </span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight">{clinic.name}</h1>
          <p className="text-slate-200 max-w-2xl text-base sm:text-lg">{clinic.tagline}</p>
          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                setConfirmation(null);
                setBookOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-white min-h-[46px]"
              style={{ backgroundColor: primary }}
            >
              <Sparkles className="w-4 h-4" />
              Book Online Token
            </button>
            {clinic.phone && (
              <a
                href={`tel:${clinic.phone.replace(/[^+\d]/g, '')}`}
                className="inline-flex items-center gap-2 rounded-xl bg-white/15 border border-white/25 px-5 py-3 text-sm font-semibold min-h-[46px]"
              >
                <Phone className="w-4 h-4" />
                {clinic.phone}
              </a>
            )}
            {clinic.whatsappNumber && (
              <a
                href={`https://wa.me/${clinic.whatsappNumber}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold min-h-[46px]"
              >
                <MessageCircle className="w-4 h-4" />
                WhatsApp
              </a>
            )}
          </div>
        </div>
      </section>

      {services.length > 0 && (
        <section id="services" className="scroll-mt-20 max-w-5xl mx-auto px-4 py-14 space-y-6">
          <h2 className="text-2xl font-bold">Services & Fees</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {services.map((s) => (
              <div key={s.id} className="rounded-2xl border border-slate-200 p-5 space-y-2">
                <div className="flex justify-between gap-2">
                  <h3 className="font-bold">{s.name}</h3>
                  <span className="font-bold tabular-nums shrink-0" style={{ color: primary }}>
                    {formatPKR(s.pricePkr)}
                  </span>
                </div>
                <p className="text-sm text-slate-600">{s.description}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {doctors.length > 0 && (
        <section id="doctors" className="scroll-mt-20 bg-slate-50 border-y border-slate-200 py-14 px-4">
          <div className="max-w-5xl mx-auto space-y-6">
            <h2 className="text-2xl font-bold">Our Doctors</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {doctors.map((d) => (
                <div key={d.id} className="rounded-2xl bg-white border border-slate-200 p-5 space-y-2">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-full bg-slate-100 flex items-center justify-center overflow-hidden shrink-0">
                      {d.avatarUrl ? (
                        <img src={d.avatarUrl} alt={d.name} className="w-full h-full object-cover" />
                      ) : (
                        <Stethoscope className="w-5 h-5 text-slate-500" />
                      )}
                    </div>
                    <div>
                      <h3 className="font-bold text-sm">{d.name}</h3>
                      <p className="text-xs font-medium" style={{ color: primary }}>
                        {d.specialty}
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-slate-500">{d.qualification}</p>
                  <div className="text-xs text-slate-600 flex justify-between pt-2 border-t border-slate-100">
                    <span>{d.days.join(', ')}</span>
                    <span className="font-bold tabular-nums text-slate-900">{formatPKR(d.fee)}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setDoctorId(d.id);
                      setConfirmation(null);
                      setBookOpen(true);
                    }}
                    className="w-full mt-2 rounded-xl py-2.5 text-xs font-bold text-white min-h-[40px]"
                    style={{ backgroundColor: primary }}
                  >
                    Book with {d.name.split(' ').slice(0, 2).join(' ')}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Live Token Status */}
      <section id="token-status" className="scroll-mt-20 max-w-5xl mx-auto px-4 py-14 grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
        <div className="space-y-3">
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <Hash className="w-5 h-5" style={{ color: primary }} />
            Live Token Status
          </h2>
          <p className="text-sm text-slate-600">
            Enter your phone number and token number to see live queue progress. Other patients’
            names are never displayed.
          </p>
          <div id="location" className="scroll-mt-24 text-sm text-slate-700 flex items-start gap-2 pt-2">
            <MapPin className="w-4 h-4 shrink-0 mt-0.5" style={{ color: primary }} />
            <span>
              {clinic.address}, {clinic.city}
            </span>
          </div>
        </div>
        <form onSubmit={checkToken} className="rounded-2xl border border-slate-200 p-5 space-y-3">
          <input
            type="tel"
            required
            value={tokPhone}
            onChange={(e) => setTokPhone(e.target.value)}
            placeholder="Phone number (0300-1234567)"
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
          />
          <input
            type="number"
            required
            min={1}
            value={tokNum}
            onChange={(e) => setTokNum(e.target.value)}
            placeholder="Token number"
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
          />
          <button
            type="submit"
            className="w-full rounded-xl py-2.5 text-sm font-bold text-white min-h-[42px]"
            style={{ backgroundColor: primary }}
          >
            Check Token
          </button>
          {tokError && <p className="text-xs text-rose-700">{tokError}</p>}
          {tokResult && (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-sm space-y-2">
              <div className="flex justify-between font-bold">
                <span>Token #{tokResult.tokenNumber}</span>
                <span>{tokResult.status}</span>
              </div>
              {tokResult.advanceRequired && (
                <div
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-bold border ${
                    tokResult.paymentStatus === 'advance_verified'
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : tokResult.paymentStatus === 'advance_rejected'
                        ? 'bg-rose-50 text-rose-800 border-rose-200'
                        : 'bg-amber-50 text-amber-900 border-amber-200'
                  }`}
                >
                  {tokResult.paymentStatus === 'advance_verified'
                    ? `Advance Verified (${formatPKR(tokResult.advanceAmount || 0)}) · Remaining: ${formatPKR(tokResult.remainingDue || 0)}`
                    : tokResult.paymentStatus === 'advance_rejected'
                      ? `Advance Proof Rejected${tokResult.rejectReason ? `: ${tokResult.rejectReason}` : ''}`
                      : `Advance verification pending (${formatPKR(tokResult.advanceAmount || 0)})`}
                </div>
              )}
              <div className="text-xs text-slate-600">{tokResult.doctorName} · {tokResult.date} at {tokResult.time}</div>
              {tokResult.status === 'Waiting' && (
                <div className="text-xs font-semibold text-teal-800">
                  Patients ahead: {tokResult.patientsAhead}
                </div>
              )}
              {tokResult.advanceRequired && tokResult.paymentStatus === 'advance_rejected' && (
                <div className="pt-2 border-t border-slate-200 space-y-2">
                  <div className="text-xs font-bold text-rose-900">Re-upload Advance Proof</div>
                  <div className="grid grid-cols-3 gap-1">
                    {(['Bank Transfer', 'JazzCash', 'EasyPaisa'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setReupMethod(m)}
                        className={`rounded-lg border py-1.5 text-[11px] font-semibold ${
                          reupMethod === m ? 'border-teal-700 bg-teal-50 text-teal-900' : 'border-slate-200 bg-white'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={reupTxnId}
                    onChange={(e) => setReupTxnId(e.target.value)}
                    placeholder="New Transaction ID"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono"
                  />
                  <label className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 cursor-pointer">
                    <Upload className="w-3.5 h-3.5 text-teal-700" />
                    <span className="truncate">{reupFile?.name || 'Choose Screenshot / PDF'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,application/pdf"
                      className="hidden"
                      onChange={(e) => setReupFile(e.target.files?.[0] || null)}
                    />
                  </label>
                  {reupError && <div className="text-xs text-rose-700">{reupError}</div>}
                  <button
                    type="button"
                    disabled={reupBusy}
                    onClick={() => void submitReupload()}
                    className="w-full rounded-lg bg-rose-600 text-white py-2 text-xs font-bold disabled:opacity-60"
                  >
                    {reupBusy ? 'Uploading...' : 'Submit Updated Payment Proof'}
                  </button>
                </div>
              )}
            </div>
          )}
        </form>
      </section>

      {faqs.length > 0 && (
        <section id="faq" className="scroll-mt-20 max-w-3xl mx-auto px-4 pb-14 space-y-4">
          <h2 className="text-2xl font-bold">FAQ</h2>
          {faqs.map((f, i) => (
            <div key={i} className="rounded-xl border border-slate-200 p-4 space-y-1">
              <div className="font-semibold text-sm">{f.q}</div>
              <div className="text-sm text-slate-600">{f.a}</div>
            </div>
          ))}
        </section>
      )}

      <footer className="bg-slate-950 text-slate-400 text-xs py-8 px-4">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row justify-between gap-2">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-teal-400" />
            Private booking only. Medical records and other patients’ details are never public.
          </span>
          <span>© {new Date().getFullYear()} {clinic.name}</span>
        </div>
      </footer>

      {bookOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden">
            <div
              className="px-5 py-4 text-white flex items-center justify-between"
              style={{ backgroundColor: primary }}
            >
              <div className="flex items-center gap-2 font-bold text-sm">
                <Bot className="w-5 h-5" />
                AI Booking Assistant
              </div>
              <button type="button" onClick={() => setBookOpen(false)} aria-label="Close">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 max-h-[82vh] overflow-y-auto">
              {confirmation ? (
                <div className="space-y-4 text-center">
                  <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
                  <h3 className="text-xl font-extrabold">Token #{confirmation.tokenNumber}</h3>
                  {confirmation.advanceRequired && (
                    <div className="inline-block rounded-lg bg-amber-100 border border-amber-300 px-3 py-1 text-xs font-bold text-amber-900">
                      Advance verification pending
                    </div>
                  )}
                  <p className="text-sm text-slate-600">
                    Booked with {confirmation.doctorName} on {confirmation.date} at {confirmation.time}.
                    {confirmation.advanceRequired
                      ? ` Total: ${formatPKR(confirmation.billTotal || confirmation.feePkr)} · Advance Sent: ${formatPKR(confirmation.advanceAmount || 0)} · Remaining: ${formatPKR(confirmation.remainingDue || 0)}.`
                      : ` Fee: ${formatPKR(confirmation.billTotal || confirmation.feePkr)} (pay at desk).`}
                  </p>
                  <button
                    type="button"
                    onClick={() => setBookOpen(false)}
                    className="w-full rounded-xl py-2.5 text-sm font-bold text-white"
                    style={{ backgroundColor: primary }}
                  >
                    Done
                  </button>
                </div>
              ) : (
                <form onSubmit={submitBooking} className="space-y-3">
                  <label className="block space-y-1 text-xs font-semibold">
                    <span>Doctor</span>
                    <select
                      value={doctorId}
                      onChange={(e) => setDoctorId(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                    >
                      {doctors.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name} ({d.specialty} — {formatPKR(d.fee)})
                        </option>
                      ))}
                    </select>
                  </label>
                  {services.length > 0 && (
                    <div className="space-y-1">
                      <span className="text-xs font-semibold">Services (optional)</span>
                      <div className="space-y-1 max-h-32 overflow-y-auto">
                        {services.map((svc) => {
                          const checked = selectedServiceIds.includes(svc.id);
                          return (
                            <label
                              key={svc.id}
                              className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs cursor-pointer"
                            >
                              <span className="flex items-center gap-2">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() =>
                                    setSelectedServiceIds((prev) =>
                                      prev.includes(svc.id)
                                        ? prev.filter((id) => id !== svc.id)
                                        : [...prev, svc.id]
                                    )
                                  }
                                />
                                <span>{svc.name}</span>
                              </span>
                              <span className="font-bold tabular-nums">{formatPKR(svc.pricePkr)}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}
                  <label className="block space-y-1 text-xs font-semibold">
                    <span>Date</span>
                    <input
                      type="date"
                      min={todayISO()}
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                    />
                  </label>
                  <div className="space-y-1">
                    <span className="text-xs font-semibold">Open Time Slots</span>
                    <div className="grid grid-cols-3 gap-2">
                      {slots.length === 0 ? (
                        <div className="col-span-3 text-xs text-slate-500">No open slots on this date.</div>
                      ) : (
                        slots.map((s) => (
                          <button
                            key={s.time}
                            type="button"
                            onClick={() => setSelectedTime(s.time)}
                            className={`rounded-lg border py-2 text-xs font-semibold ${
                              selectedTime === s.time
                                ? 'border-teal-600 bg-teal-50 text-teal-900'
                                : 'border-slate-200 text-slate-700'
                            }`}
                          >
                            {s.time}
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                  <input
                    required
                    value={patientName}
                    onChange={(e) => setPatientName(e.target.value)}
                    placeholder="Patient full name"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                  />
                  <input
                    required
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Phone (e.g. 0300-1234567)"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                  />
                  <input
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Reason for visit (optional)"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                  />
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs space-y-1 tabular-nums">
                    <div className="flex justify-between">
                      <span>Total Bill:</span>
                      <span className="font-bold">{formatPKR(bookingTotal)}</span>
                    </div>
                    {advanceNeeded && (
                      <>
                        <div className="flex justify-between text-amber-900 font-bold">
                          <span>Advance Due ({advPercent}%, min Rs 100):</span>
                          <span>{formatPKR(bookingAdvance)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Remaining at Clinic:</span>
                          <span className="font-semibold">{formatPKR(remainingAtClinic)}</span>
                        </div>
                      </>
                    )}
                  </div>
                  {advanceNeeded && (
                    <div className="rounded-xl border border-amber-300 bg-amber-50/50 p-3 space-y-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                        <Wallet className="w-4 h-4" />
                        Upload {advPercent}% Advance Proof ({formatPKR(bookingAdvance)})
                      </div>
                      <div className="rounded-lg bg-white border border-amber-200 p-2 text-[11px] text-slate-700 whitespace-pre-line">
                        {advDetails}
                      </div>
                      <div className="grid grid-cols-3 gap-1">
                        {(['Bank Transfer', 'JazzCash', 'EasyPaisa'] as const).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setPayMethod(m)}
                            className={`rounded-lg border py-1.5 text-[11px] font-semibold ${
                              payMethod === m ? 'border-teal-700 bg-teal-50 text-teal-900' : 'border-slate-200 bg-white'
                            }`}
                          >
                            {m}
                          </button>
                        ))}
                      </div>
                      <input
                        required
                        value={txnId}
                        onChange={(e) => setTxnId(e.target.value)}
                        placeholder="Transaction ID / Reference #"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono"
                      />
                      <label className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 cursor-pointer">
                        <Upload className="w-3.5 h-3.5 text-teal-700" />
                        <span className="truncate">{screenshotFile?.name || 'Upload Screenshot / PDF Receipt'}</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,application/pdf"
                          className="hidden"
                          onChange={(e) => setScreenshotFile(e.target.files?.[0] || null)}
                        />
                      </label>
                    </div>
                  )}
                  <label className="flex items-start gap-2 text-[11px] text-slate-600">
                    <input
                      type="checkbox"
                      checked={consent}
                      onChange={(e) => setConsent(e.target.checked)}
                      className="mt-0.5"
                    />
                    <span>I consent to share my name and phone solely for booking this token.</span>
                  </label>
                  {bookError && <p className="text-xs text-rose-700">{bookError}</p>}
                  <button
                    type="submit"
                    disabled={submitting || !consent || !selectedTime}
                    className="w-full rounded-xl py-3 text-sm font-bold text-white disabled:opacity-50 inline-flex items-center justify-center gap-2"
                    style={{ backgroundColor: primary }}
                  >
                    <Calendar className="w-4 h-4" />
                    {submitting ? 'Booking...' : 'Confirm Booking'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
