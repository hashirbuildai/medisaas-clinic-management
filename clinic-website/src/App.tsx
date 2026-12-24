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
  const [date, setDate] = useState(todayISO());
  const [slots, setSlots] = useState<Array<{ time: string; available: boolean }>>([]);
  const [selectedTime, setSelectedTime] = useState('');
  const [patientName, setPatientName] = useState('');
  const [phone, setPhone] = useState('');
  const [reason, setReason] = useState('');
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [bookError, setBookError] = useState('');
  const [confirmation, setConfirmation] = useState<BookingResult | null>(null);

  // Token status state
  const [tokPhone, setTokPhone] = useState('');
  const [tokNum, setTokNum] = useState('');
  const [tokResult, setTokResult] = useState<TokenInfo | null>(null);
  const [tokError, setTokError] = useState('');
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
      `${API_BASE_URL}/api/public/clinic/${encodeURIComponent(CLINIC_SLUG)}/slots?doctor_id=${encodeURIComponent(doctorId)}&date=${encodeURIComponent(date)}`
    )
      .then((r) => r.json())
      .then((data: { slots?: Array<{ time: string; available: boolean }> }) => {
        setSlots((data.slots || []).filter((s) => s.available));
      })
      .catch(() => setSlots([]));
  }, [bookOpen, doctorId, date, clinic?.proEnabled]);

  const submitBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!consent || !selectedTime || !doctorId) return;
    setSubmitting(true);
    setBookError('');
    try {
      const res = await fetch(
        `${API_BASE_URL}/api/public/clinic/${encodeURIComponent(CLINIC_SLUG)}/book`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            doctorId,
            date,
            time: selectedTime,
            patientName,
            phone,
            reason,
            consent,
            source: 'website_ai',
          }),
        }
      );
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

  const checkToken = async (e: React.FormEvent) => {
    e.preventDefault();
    setTokError('');
    setTokResult(null);
    const res = await fetch(
      `${API_BASE_URL}/api/public/clinic/${encodeURIComponent(CLINIC_SLUG)}/token-status?phone=${encodeURIComponent(tokPhone)}&token=${encodeURIComponent(tokNum)}`
    );
    const data = (await res.json()) as { error?: string; token?: TokenInfo };
    if (!res.ok || !data.token) {
      setTokError(data.error || 'No matching token found.');
      return;
    }
    setTokResult(data.token);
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
          <p className="text-sm text-slate-600">{error || 'Please check VITE_CLINIC_SLUG and VITE_API_BASE_URL.'}</p>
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
            Online AI clinic websites and live booking are available on the MediSaaS Pro plan.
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
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-sm space-y-1">
              <div className="flex justify-between font-bold">
                <span>Token #{tokResult.tokenNumber}</span>
                <span>{tokResult.status}</span>
              </div>
              <div className="text-xs text-slate-600">{tokResult.doctorName} · {tokResult.date} at {tokResult.time}</div>
              {tokResult.status === 'Waiting' && (
                <div className="text-xs font-semibold text-teal-800">
                  Patients ahead: {tokResult.patientsAhead}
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
            <div className="p-5 max-h-[80vh] overflow-y-auto">
              {confirmation ? (
                <div className="space-y-4 text-center">
                  <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
                  <h3 className="text-xl font-extrabold">Token #{confirmation.tokenNumber}</h3>
                  <p className="text-sm text-slate-600">
                    Booked with {confirmation.doctorName} on {confirmation.date} at {confirmation.time}.
                    Fee: {formatPKR(confirmation.feePkr)} (pay at desk).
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
