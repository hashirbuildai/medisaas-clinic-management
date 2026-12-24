import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  ChevronDown,
  Clock,
  ExternalLink,
  Hash,
  Lock,
  MapPin,
  Menu,
  MessageCircle,
  Phone,
  ShieldCheck,
  Sparkles,
  Star,
  Stethoscope,
  X,
} from 'lucide-react';
import {
  AiBookingAssistant,
  PublicBookingConfirmation,
  PublicBookingPayload,
  PublicDoctorItem,
  PublicSlotResponse,
  PublicTokenLookupResult,
} from '../components/AiBookingAssistant';
import { useStore } from '../store';
import type { ClinicFaq, ClinicGalleryItem, ClinicReview, ClinicService } from '../types';
import { formatPKR, isProPlan, normalizePhoneDigits, todayISO } from '../utils';

interface PublicClinicProfile {
  slug: string;
  name: string;
  logoInitials: string;
  logoDataUrl: string;
  primaryColor: string;
  tagline: string;
  about: string;
  city: string;
  address: string;
  phone: string;
  whatsappNumber: string;
  mapsUrl: string;
  coverImageUrl: string;
  openTime: string;
  closeTime: string;
  workingDays: string[];
  registrationNo: string;
  customDomain: string;
  plan: string;
  proEnabled: boolean;
  websiteEnabled: boolean;
  clinicActive: boolean;
  upgradeRequired: boolean;
}

interface PublicClinicBundle {
  clinic: PublicClinicProfile;
  services: ClinicService[];
  doctors: PublicDoctorItem[];
  gallery: ClinicGalleryItem[];
  faqs: ClinicFaq[];
  reviews: ClinicReview[];
  source: 'api' | 'demo';
}

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function parseHHMM(raw: string): number {
  const parts = String(raw || '09:00').split(':');
  return (Number(parts[0]) || 0) * 60 + (Number(parts[1]) || 0);
}

function formatHHMM(minutes: number): string {
  const h = Math.floor(minutes / 60) % 24;
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function formatTime12(hhmm: string): string {
  const [hStr, mStr] = String(hhmm || '09:00').split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h)) return hhmm;
  const suffix = h >= 12 ? 'PM' : 'AM';
  return `${h % 12 || 12}:${String(m || 0).padStart(2, '0')} ${suffix}`;
}

function safeHref(raw: string): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  if (/^(https?:\/\/|tel:|mailto:)/i.test(trimmed)) return trimmed;
  return '';
}

function getEmbedMapUrl(mapsUrl: string, address: string, city: string): string {
  const clean = String(mapsUrl || '').trim();
  if (clean.startsWith('https://www.google.com/maps/embed')) return clean;
  const q = encodeURIComponent(`${address}, ${city}`.trim());
  return `https://maps.google.com/maps?q=${q}&t=&z=14&ie=UTF8&iwloc=&output=embed`;
}

export const ClinicWebsitePage: React.FC<{ slug: string; initialBook?: boolean }> = ({
  slug,
  initialBook = false,
}) => {
  const { state, bookPublicDemoAppointment, refreshAppointments, showToast } = useStore();
  const normalizedSlug = slug.trim().toLowerCase();
  const stateRef = useRef(state);
  stateRef.current = state;

  const [bundle, setBundle] = useState<PublicClinicBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [assistantOpen, setAssistantOpen] = useState(initialBook);
  const [preselectedDoctorId, setPreselectedDoctorId] = useState<string | null>(null);
  const [preselectedServiceName, setPreselectedServiceName] = useState<string | null>(null);
  const [preselectKey, setPreselectKey] = useState(0);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState('services');

  // Inline same-page Token Status checker
  const [tokPhone, setTokPhone] = useState('');
  const [tokNum, setTokNum] = useState('');
  const [tokLoading, setTokLoading] = useState(false);
  const [tokError, setTokError] = useState('');
  const [tokResult, setTokResult] = useState<PublicTokenLookupResult | null>(null);

  const scrollToSection = useCallback((sectionId: string) => {
    setMobileMenuOpen(false);
    setActiveSection(sectionId);
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  useEffect(() => {
    const ids = ['services', 'doctors', 'timings', 'location', 'token-status', 'faq'];
    const handleScroll = () => {
      const y = window.scrollY + 120;
      let current = 'services';
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.offsetTop <= y) {
          current = id;
        }
      }
      setActiveSection(current);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Build offline/preview bundle from a snapshot of local store
  const buildDemoBundleFromSnapshot = useCallback(
    (snapshot: typeof state): PublicClinicBundle | null => {
      const matchedClinic = snapshot.clientClinics.find(
        (c) => (c.slug || '').toLowerCase() === normalizedSlug && c.status !== 'removed'
      );
      const isPrimarySettingsClinic =
        (snapshot.settings.slug || '').toLowerCase() === normalizedSlug ||
        normalizedSlug === 'shifa-care';

      if (!matchedClinic && !isPrimarySettingsClinic) return null;

      const plan = matchedClinic?.plan || snapshot.settings.plan || 'Pro';
      const proEnabled = isProPlan(plan);
      const clinicActive = (matchedClinic?.status || 'active') === 'active';
      const websiteEnabled =
        matchedClinic !== undefined
          ? matchedClinic.websiteEnabled !== false
          : snapshot.settings.websiteEnabled !== false;

      const name = matchedClinic?.name || snapshot.settings.clinicName;
      const phone = matchedClinic?.phone || snapshot.settings.phone || '';
      const waDigits = (snapshot.settings.whatsappNumber || phone).replace(/\D/g, '');
      const whatsappNumber = waDigits.startsWith('0') ? `92${waDigits.slice(1)}` : waDigits;

      return {
        source: 'demo',
        clinic: {
          slug: matchedClinic?.slug || snapshot.settings.slug || normalizedSlug,
          name,
          logoInitials: snapshot.settings.logoInitials || name.slice(0, 2).toUpperCase(),
          logoDataUrl: matchedClinic?.logoDataUrl || snapshot.settings.logoDataUrl || '',
          primaryColor: matchedClinic?.primaryColor || snapshot.settings.primaryColor || '#0F766E',
          tagline: snapshot.settings.tagline || 'Compassionate modern healthcare for your family.',
          about: snapshot.settings.about || '',
          city: matchedClinic?.city || snapshot.settings.city || '',
          address: snapshot.settings.address || matchedClinic?.city || '',
          phone,
          whatsappNumber,
          mapsUrl: snapshot.settings.mapsUrl || '',
          coverImageUrl: snapshot.settings.coverImageUrl || '',
          openTime: snapshot.settings.openTime || '09:00',
          closeTime: snapshot.settings.closeTime || '21:00',
          workingDays: snapshot.settings.workingDays || ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
          registrationNo: snapshot.settings.registrationNo || '',
          customDomain: matchedClinic?.customDomain || snapshot.settings.customDomain || '',
          plan,
          proEnabled,
          websiteEnabled,
          clinicActive,
          upgradeRequired: !proEnabled,
        },
        services: proEnabled
          ? (snapshot.settings.services || []).filter((s) => s.active !== false)
          : [],
        doctors: proEnabled
          ? snapshot.doctors
              .filter((d) => d.showOnWebsite !== false)
              .map((d) => ({
                id: d.id,
                name: d.name,
                specialty: d.specialty,
                qualification: d.qualification,
                bio: d.bio || '',
                fee: d.fee,
                room: d.room,
                days: d.days,
                startTime: d.startTime,
                endTime: d.endTime,
                avatarUrl: d.avatarUrl,
                available: d.available,
                maxTokensPerDay: d.maxTokensPerDay,
              }))
          : [],
        gallery: proEnabled ? snapshot.settings.gallery || [] : [],
        faqs: proEnabled ? snapshot.settings.faqs || [] : [],
        reviews: proEnabled ? snapshot.settings.reviews || [] : [],
      };
    },
    [normalizedSlug]
  );

  // IMPORTANT: Fetch ONLY when the clinic slug changes — never when patients/appointments update!
  useEffect(() => {
    let active = true;
    setLoading(true);
    setNotFound(false);

    (async () => {
      try {
        const res = await fetch(`/api/public/clinic/${encodeURIComponent(normalizedSlug)}`);
        const contentType = res.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          if (res.status === 404) {
            if (active) {
              setNotFound(true);
              setBundle(null);
            }
            return;
          }
          if (res.ok) {
            const data = (await res.json()) as {
              clinic: PublicClinicProfile;
              services: ClinicService[];
              doctors: PublicDoctorItem[];
              gallery: ClinicGalleryItem[];
              faqs: ClinicFaq[];
              reviews: ClinicReview[];
            };
            if (active) {
              setBundle({
                clinic: data.clinic,
                services: data.services || [],
                doctors: data.doctors || [],
                gallery: data.gallery || [],
                faqs: data.faqs || [],
                reviews: data.reviews || [],
                source: 'api',
              });
            }
            return;
          }
        }
      } catch {
        // Fallback cleanly to local demo store in preview mode
      }

      if (!active) return;
      const demo = buildDemoBundleFromSnapshot(stateRef.current);
      if (demo) {
        setBundle(demo);
      } else {
        setNotFound(true);
      }
    })().finally(() => {
      if (active) setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [normalizedSlug, buildDemoBundleFromSnapshot]);

  // Keep demo bundle live when store settings/doctors change WITHOUT flipping `loading`
  useEffect(() => {
    setBundle((prev) => {
      if (!prev || prev.source !== 'demo') return prev;
      return buildDemoBundleFromSnapshot(state) || prev;
    });
  }, [state.settings, state.doctors, state.clientClinics, buildDemoBundleFromSnapshot]);

  const loadSlots = useCallback(
    async (doctorId: string, date: string): Promise<PublicSlotResponse> => {
      if (bundle?.source === 'api') {
        const res = await fetch(
          `/api/public/clinic/${encodeURIComponent(normalizedSlug)}/slots?doctor_id=${encodeURIComponent(doctorId)}&date=${encodeURIComponent(date)}`
        );
        if (res.ok) {
          return (await res.json()) as PublicSlotResponse;
        }
      }

      // Demo / offline slot calculation
      const doc = state.doctors.find((d) => d.id === doctorId);
      if (!doc) {
        return {
          date,
          worksOnDay: false,
          doctorAvailable: false,
          remainingTokens: 0,
          slots: [],
        };
      }
      const [y, m, d] = date.split('-').map(Number);
      const dayLabel = DAY_NAMES[new Date(y, m - 1, d).getDay()];
      const worksOnDay = doc.days.length === 0 || doc.days.includes(dayLabel);
      const booked = state.appointments.filter(
        (a) => a.doctorId === doc.id && a.date === date && a.status !== 'Cancelled'
      );
      const bookedTimes = new Set(booked.map((b) => b.time));
      const maxTokens = Math.max(1, doc.maxTokensPerDay || 25);
      const slots: Array<{ time: string; available: boolean }> = [];
      if (worksOnDay && booked.length < maxTokens) {
        const start = parseHHMM(doc.startTime || '09:00');
        const end = parseHHMM(doc.endTime || '17:00');
        for (let t = start; t < end; t += 30) {
          const hhmm = formatHHMM(t);
          slots.push({ time: hhmm, available: !bookedTimes.has(hhmm) });
        }
      }
      return {
        date,
        dayLabel,
        worksOnDay,
        doctorAvailable: doc.available,
        remainingTokens: Math.max(0, maxTokens - booked.length),
        slots,
      };
    },
    [bundle?.source, normalizedSlug, state.appointments, state.doctors]
  );

  const handleBookAppointment = useCallback(
    async (
      payload: PublicBookingPayload
    ): Promise<{ ok: boolean; error?: string; booking?: PublicBookingConfirmation }> => {
      if (bundle?.source === 'api') {
        try {
          const res = await fetch(`/api/public/clinic/${encodeURIComponent(normalizedSlug)}/book`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
          const contentType = res.headers.get('content-type') || '';
          if (!contentType.includes('application/json')) {
            return {
              ok: false,
              error: `Booking server returned an unexpected response (${res.status}). Please try again.`,
            };
          }
          const data = (await res.json()) as {
            ok?: boolean;
            error?: string;
            booking?: PublicBookingConfirmation;
          };
          if (!res.ok || !data.booking) {
            return { ok: false, error: data.error || 'Could not complete booking.' };
          }
          // Refresh software appointments if logged into the same tab
          void refreshAppointments();
          showToast(`Appointment confirmed — Token #${data.booking.tokenNumber}`, 'success');
          return { ok: true, booking: data.booking };
        } catch {
          return {
            ok: false,
            error: 'Could not reach the booking server. Please check your connection and retry.',
          };
        }
      }

      const result = bookPublicDemoAppointment(normalizedSlug, {
        doctorId: payload.doctorId,
        date: payload.date,
        time: payload.time,
        patientName: payload.patientName,
        phone: payload.phone,
        reason: payload.reason,
        source: 'website_ai',
      });
      if (!result.ok || !result.booking) {
        return { ok: false, error: result.error || 'Could not complete booking.' };
      }
      const normPhone = normalizePhoneDigits(payload.phone);
      showToast(`Appointment confirmed — Token #${result.booking.tokenNumber}`, 'success');
      return {
        ok: true,
        booking: {
          tokenNumber: result.booking.tokenNumber,
          clinicName: bundle?.clinic.name || stateRef.current.settings.clinicName,
          doctorName: result.booking.doctorName,
          room: result.booking.doctorRoom,
          feePkr: result.booking.feePkr,
          date: result.booking.date,
          time: result.booking.time,
          status: result.booking.status,
          statusLink: `#/clinic/${normalizedSlug}/token?phone=${encodeURIComponent(normPhone)}&token=${result.booking.tokenNumber}`,
        },
      };
    },
    [bookPublicDemoAppointment, bundle?.clinic.name, bundle?.source, normalizedSlug, refreshAppointments, showToast]
  );

  const handleCheckTokenStatus = useCallback(
    async (
      phone: string,
      tokenNumber: number
    ): Promise<{ ok: boolean; error?: string; token?: PublicTokenLookupResult }> => {
      if (bundle?.source === 'api') {
        const res = await fetch(
          `/api/public/clinic/${encodeURIComponent(normalizedSlug)}/token-status?phone=${encodeURIComponent(phone)}&token=${encodeURIComponent(String(tokenNumber))}`
        );
        const data = (await res.json()) as {
          error?: string;
          token?: PublicTokenLookupResult;
        };
        if (!res.ok || !data.token) {
          return { ok: false, error: data.error || 'Token not found.' };
        }
        return { ok: true, token: data.token };
      }

      const targetPhone = normalizePhoneDigits(phone);
      const today = todayISO();
      const matching = state.appointments
        .filter((a) => a.tokenNumber === tokenNumber)
        .sort((a, b) => {
          if (a.date === today && b.date !== today) return -1;
          if (b.date === today && a.date !== today) return 1;
          return b.date.localeCompare(a.date);
        });

      const found = matching.find((apt) => {
        const p = state.patients.find((pat) => pat.id === apt.patientId);
        return p && normalizePhoneDigits(p.phone) === targetPhone;
      });

      if (!found) {
        return {
          ok: false,
          error: 'No appointment matched that phone number and token number.',
        };
      }

      const patientsAhead =
        found.status === 'Waiting'
          ? state.appointments.filter(
              (a) =>
                a.doctorId === found.doctorId &&
                a.date === found.date &&
                (a.status === 'Waiting' || a.status === 'In Consultation') &&
                a.tokenNumber < found.tokenNumber
            ).length
          : 0;

      const doc = state.doctors.find((d) => d.id === found.doctorId);
      return {
        ok: true,
        token: {
          tokenNumber: found.tokenNumber,
          clinicName: bundle?.clinic.name || state.settings.clinicName,
          doctorName: found.doctorName,
          room: doc?.room || '',
          date: found.date,
          time: found.time,
          status: found.status,
          patientsAhead,
        },
      };
    },
    [
      bundle?.clinic.name,
      bundle?.source,
      normalizedSlug,
      state.appointments,
      state.doctors,
      state.patients,
      state.settings.clinicName,
    ]
  );

  const openAssistantGeneral = () => {
    setPreselectedDoctorId(null);
    setPreselectedServiceName(null);
    setAssistantOpen(true);
  };

  const openAssistantForDoctor = (doctorId: string) => {
    setPreselectedServiceName(null);
    setPreselectedDoctorId(doctorId);
    setPreselectKey((k) => k + 1);
    setAssistantOpen(true);
  };

  const openAssistantForService = (serviceName: string) => {
    setPreselectedDoctorId(null);
    setPreselectedServiceName(serviceName);
    setPreselectKey((k) => k + 1);
    setAssistantOpen(true);
  };

  const handleInlineTokenSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTokError('');
    setTokResult(null);
    const parsedNum = Number(tokNum);
    if (!tokPhone.trim() || !Number.isFinite(parsedNum) || parsedNum <= 0) {
      setTokError('Enter a valid phone number and token number.');
      return;
    }
    setTokLoading(true);
    try {
      const res = await handleCheckTokenStatus(tokPhone.trim(), Math.round(parsedNum));
      if (!res.ok || !res.token) {
        setTokError(res.error || 'Token not found.');
      } else {
        setTokResult(res.token);
      }
    } finally {
      setTokLoading(false);
    }
  };

  const mapEmbedUrl = useMemo(() => {
    if (!bundle) return '';
    return getEmbedMapUrl(bundle.clinic.mapsUrl, bundle.clinic.address, bundle.clinic.city);
  }, [bundle]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <div className="w-10 h-10 rounded-full border-2 border-teal-600 border-t-transparent animate-spin mx-auto" />
          <p className="text-sm text-slate-600">Loading clinic website...</p>
        </div>
      </div>
    );
  }

  if (notFound || !bundle) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4 shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
            <Stethoscope className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-slate-900">Clinic website not found</h1>
          <p className="text-sm text-slate-600">
            We couldn’t find a public clinic page at{' '}
            <span className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">
              #/clinic/{normalizedSlug}
            </span>
            . Please check the link and try again.
          </p>
          <div className="flex flex-col sm:flex-row gap-2 justify-center pt-1">
            <a
              href="#/clinic/shifa-care"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 px-4 py-2.5 text-sm font-semibold text-white min-h-[44px]"
            >
              View Demo Clinic
            </a>
            <a
              href="#/"
              className="inline-flex items-center justify-center rounded-xl border border-slate-200 hover:bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-700 min-h-[44px]"
            >
              Back to Home
            </a>
          </div>
        </div>
      </div>
    );
  }

  const { clinic, services, doctors, gallery, faqs, reviews } = bundle;
  const primaryColor = clinic.primaryColor || '#0F766E';
  const mapsExternalHref =
    safeHref(clinic.mapsUrl) ||
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${clinic.address}, ${clinic.city}`)}`;
  const telHref = clinic.phone ? `tel:${clinic.phone.replace(/[^+\d]/g, '')}` : '';
  const waHref = clinic.whatsappNumber ? `https://wa.me/${clinic.whatsappNumber}` : '';

  // GATED VIEW: Non-Pro or Website Disabled
  if (!clinic.proEnabled || !clinic.websiteEnabled || !clinic.clinicActive) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        <header className="bg-white border-b border-slate-200">
          <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className="w-9 h-9 rounded-xl text-white font-bold text-sm flex items-center justify-center shrink-0 overflow-hidden"
                style={{ backgroundColor: primaryColor }}
              >
                {clinic.logoDataUrl ? (
                  <img
                    src={clinic.logoDataUrl}
                    alt={clinic.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  clinic.logoInitials || 'MC'
                )}
              </div>
              <span className="font-bold text-slate-900 truncate">{clinic.name}</span>
            </div>
            <a
              href="#/"
              className="text-xs font-semibold text-slate-600 hover:text-slate-900 shrink-0"
            >
              MediSaaS Home
            </a>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-5 shadow-sm">
            <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center mx-auto">
              <Lock className="w-7 h-7" />
            </div>
            <div className="space-y-2">
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                {clinic.upgradeRequired
                  ? 'Upgrade to Pro for your AI clinic website'
                  : 'This clinic website is currently paused'}
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                {clinic.upgradeRequired
                  ? `${clinic.name} is currently on the ${clinic.plan} plan (software only). Upgrading to Pro unlocks a public clinic website, 24/7 AI Booking Assistant, live token tracking, and custom domain support.`
                  : `${clinic.name}’s public booking page is temporarily offline. Please contact the clinic directly to schedule a visit.`}
              </p>
            </div>
            {clinic.upgradeRequired && (
              <div className="flex flex-col sm:flex-row gap-2.5 justify-center pt-1">
                <a
                  href="#/checkout?plan=Pro"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 hover:bg-teal-800 px-5 py-3 text-sm font-semibold text-white min-h-[46px]"
                >
                  Upgrade to Pro — Rs 15,000/mo
                  <ArrowRight className="w-4 h-4" />
                </a>
                <a
                  href="#/clinic/shifa-care"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 hover:bg-slate-50 px-5 py-3 text-sm font-semibold text-slate-700 min-h-[46px]"
                >
                  Preview Live Demo
                </a>
              </div>
            )}
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white text-slate-900 overflow-x-hidden pb-20 md:pb-0">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
          >
            <div
              className="w-9 h-9 rounded-xl text-white font-bold text-sm flex items-center justify-center shrink-0 overflow-hidden"
              style={{ backgroundColor: primaryColor }}
            >
              {clinic.logoDataUrl && !imgErrors.logo ? (
                <img
                  src={clinic.logoDataUrl}
                  alt={clinic.name}
                  referrerPolicy="no-referrer"
                  onError={() => setImgErrors((p) => ({ ...p, logo: true }))}
                  className="w-full h-full object-cover"
                />
              ) : (
                clinic.logoInitials
              )}
            </div>
            <div className="min-w-0">
              <div className="font-bold text-sm sm:text-base text-slate-900 truncate leading-tight">
                {clinic.name}
              </div>
              <div className="text-[11px] text-slate-500 truncate hidden sm:block">
                {clinic.city}
              </div>
            </div>
          </button>

          <nav className="hidden lg:flex items-center gap-5 text-sm font-medium">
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
                className={`cursor-pointer transition-colors whitespace-nowrap pb-0.5 ${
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
              onClick={openAssistantGeneral}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold text-white min-h-[42px] hover:opacity-95 transition cursor-pointer"
              style={{ backgroundColor: primaryColor }}
            >
              <Calendar className="w-4 h-4" />
              Book Now
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle menu"
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1 shadow-lg">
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
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-semibold cursor-pointer ${
                  activeSection === item.id
                    ? 'bg-teal-50 text-teal-800'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                openAssistantGeneral();
              }}
              className="w-full mt-2 rounded-xl py-2.5 px-4 text-sm font-bold text-white cursor-pointer"
              style={{ backgroundColor: primaryColor }}
            >
              Book Appointment
            </button>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section className="relative bg-slate-900 text-white overflow-hidden">
        {clinic.coverImageUrl && !imgErrors.cover ? (
          <img
            src={clinic.coverImageUrl}
            alt={clinic.name}
            referrerPolicy="no-referrer"
            onError={() => setImgErrors((p) => ({ ...p, cover: true }))}
            className="absolute inset-0 w-full h-full object-cover opacity-45"
          />
        ) : (
          <div
            className="absolute inset-0 opacity-90"
            style={{
              background: `linear-gradient(135deg, ${primaryColor} 0%, #0f172a 100%)`,
            }}
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/55 to-slate-950/40" />

        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-24 lg:py-28">
          <div className="max-w-2xl space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 backdrop-blur px-3.5 py-1.5 text-xs font-medium text-white/95">
              <Clock className="w-3.5 h-3.5" />
              <span className="tabular-nums">
                Open {clinic.workingDays.join(', ')} · {formatTime12(clinic.openTime)} –{' '}
                {formatTime12(clinic.closeTime)}
              </span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.08]">
              {clinic.name}
            </h1>

            <p className="text-base sm:text-lg text-slate-100/90 leading-relaxed max-w-xl">
              {clinic.tagline ||
                'Trusted doctors, transparent consultation fees, and instant online token booking.'}
            </p>

            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={openAssistantGeneral}
                className="inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm font-bold text-white shadow-lg hover:opacity-95 transition min-h-[48px]"
                style={{ backgroundColor: primaryColor }}
              >
                <Sparkles className="w-4 h-4" />
                Book Appointment
              </button>
              {telHref && (
                <a
                  href={telHref}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur border border-white/25 px-5 py-3.5 text-sm font-semibold text-white min-h-[48px]"
                >
                  <Phone className="w-4 h-4" />
                  Call Clinic
                </a>
              )}
              {waHref && (
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-5 py-3.5 text-sm font-semibold text-white min-h-[48px]"
                >
                  <MessageCircle className="w-4 h-4" />
                  WhatsApp
                </a>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* About & Quick Facts */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-4">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              About our clinic
            </h2>
            <p className="text-slate-600 leading-relaxed text-base">
              {clinic.about ||
                `${clinic.name} provides modern outpatient care, specialist consultations, diagnostics, and digital queue tokens so your family spends less time waiting.`}
            </p>
            {clinic.registrationNo && (
              <p className="text-xs font-medium text-slate-500">
                Registration: {clinic.registrationNo}
              </p>
            )}
          </div>
          <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 flex items-start gap-3">
              <MapPin className="w-5 h-5 shrink-0 mt-0.5" style={{ color: primaryColor }} />
              <div className="text-sm">
                <div className="font-semibold text-slate-900">Location</div>
                <div className="text-slate-600">
                  {clinic.address}
                  {clinic.city ? `, ${clinic.city}` : ''}
                </div>
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 flex items-start gap-3">
              <Clock className="w-5 h-5 shrink-0 mt-0.5" style={{ color: primaryColor }} />
              <div className="text-sm">
                <div className="font-semibold text-slate-900">Clinic Hours</div>
                <div className="text-slate-600 tabular-nums">
                  {clinic.workingDays.join(', ')} · {formatTime12(clinic.openTime)} –{' '}
                  {formatTime12(clinic.closeTime)}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Services */}
      {services.length > 0 && (
        <section id="services" className="scroll-mt-20 bg-slate-50 border-y border-slate-200/80 py-14 sm:py-18">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                  Services & Fees
                </h2>
                <p className="text-sm text-slate-600 mt-1">
                  Transparent PKR pricing. Tap any service to book instantly.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {services.map((svc) => (
                <button
                  key={svc.id}
                  type="button"
                  onClick={() => openAssistantForService(svc.name)}
                  className="text-left bg-white border border-slate-200 hover:border-teal-400 rounded-2xl p-5 flex flex-col justify-between gap-4 transition hover:shadow-sm"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="font-bold text-slate-900 text-base">{svc.name}</h3>
                      <span
                        className="text-sm font-extrabold tabular-nums shrink-0"
                        style={{ color: primaryColor }}
                      >
                        {formatPKR(svc.pricePkr)}
                      </span>
                    </div>
                    <p className="text-sm text-slate-600 leading-relaxed">{svc.description}</p>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100">
                    <span className="tabular-nums">
                      {svc.duration || `${svc.durationMin || 20} min`} consultation
                    </span>
                    <span className="font-semibold inline-flex items-center gap-1 text-slate-800">
                      Book <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Doctors */}
      <section id="doctors" className="scroll-mt-20 max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-18 space-y-8">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Meet our Doctors
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Experienced specialists with clear consultation fees, rooms, and schedules.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {doctors.map((doc) => (
            <div
              key={doc.id}
              className="rounded-2xl border border-slate-200 bg-white overflow-hidden flex flex-col"
            >
              <div className="aspect-[4/3] bg-slate-100 relative overflow-hidden">
                {doc.avatarUrl && !imgErrors[doc.id] ? (
                  <img
                    src={doc.avatarUrl}
                    alt={doc.name}
                    referrerPolicy="no-referrer"
                    onError={() => setImgErrors((p) => ({ ...p, [doc.id]: true }))}
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-slate-100 text-slate-400">
                    <Stethoscope className="w-12 h-12" />
                  </div>
                )}
              </div>
              <div className="p-5 flex-1 flex flex-col gap-3">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">{doc.name}</h3>
                  <p className="text-sm font-semibold" style={{ color: primaryColor }}>
                    {doc.specialty}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">{doc.qualification}</p>
                </div>
                {doc.bio && <p className="text-sm text-slate-600 leading-relaxed">{doc.bio}</p>}
                <div className="mt-auto pt-3 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Consultation fee</span>
                    <span className="font-bold text-slate-900 tabular-nums text-sm">
                      {formatPKR(doc.fee)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Timings</span>
                    <span className="tabular-nums text-right">
                      {doc.days.join(', ')} · {formatTime12(doc.startTime)}–
                      {formatTime12(doc.endTime)}
                    </span>
                  </div>
                  {doc.room && (
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">Room</span>
                      <span>{doc.room}</span>
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => openAssistantForDoctor(doc.id)}
                  className="mt-2 w-full rounded-xl py-2.5 px-4 text-sm font-semibold text-white min-h-[44px] hover:opacity-95 transition"
                  style={{ backgroundColor: primaryColor }}
                >
                  Book with {doc.name.split(' ').slice(0, 2).join(' ')}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Gallery */}
      {gallery.length > 0 && (
        <section className="bg-slate-50 border-y border-slate-200/80 py-14">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-6">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Inside {clinic.name}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {gallery.map((item) => (
                <figure
                  key={item.id}
                  className="rounded-2xl overflow-hidden bg-white border border-slate-200"
                >
                  <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                    <img
                      src={item.url}
                      alt={item.caption || clinic.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  {item.caption && (
                    <figcaption className="px-3.5 py-2.5 text-xs font-medium text-slate-600">
                      {item.caption}
                    </figcaption>
                  )}
                </figure>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Location & Timings */}
      <section id="location" className="scroll-mt-20 max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-18">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-5 space-y-5 flex flex-col justify-center">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Timings & Location
            </h2>
            <div className="space-y-4 text-sm text-slate-700">
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 shrink-0 mt-0.5" style={{ color: primaryColor }} />
                <div>
                  <div className="font-semibold text-slate-900">Clinic Address</div>
                  <div>
                    {clinic.address}
                    {clinic.city ? `, ${clinic.city}` : ''}
                  </div>
                </div>
              </div>
              <div id="timings" className="scroll-mt-24 flex items-start gap-3">
                <Clock className="w-5 h-5 shrink-0 mt-0.5" style={{ color: primaryColor }} />
                <div>
                  <div className="font-semibold text-slate-900">Working Days & Hours</div>
                  <div className="tabular-nums">
                    {clinic.workingDays.join(', ')} · {formatTime12(clinic.openTime)} –{' '}
                    {formatTime12(clinic.closeTime)}
                  </div>
                </div>
              </div>
              {clinic.phone && (
                <div className="flex items-start gap-3">
                  <Phone className="w-5 h-5 shrink-0 mt-0.5" style={{ color: primaryColor }} />
                  <div>
                    <div className="font-semibold text-slate-900">Reception & Inquiries</div>
                    <div className="tabular-nums">{clinic.phone}</div>
                  </div>
                </div>
              )}
            </div>
            <div className="flex flex-wrap gap-2.5 pt-2">
              <a
                href={mapsExternalHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 hover:bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-800 min-h-[44px]"
              >
                <ExternalLink className="w-4 h-4" />
                Open in Google Maps
              </a>
              {waHref && (
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white min-h-[44px]"
                >
                  <MessageCircle className="w-4 h-4" />
                  WhatsApp Us
                </a>
              )}
            </div>
          </div>

          <div className="lg:col-span-7 min-h-[280px] rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
            <iframe
              title={`${clinic.name} Location Map`}
              src={mapEmbedUrl}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="w-full h-full min-h-[280px] border-0"
            />
          </div>
        </div>
      </section>

      {/* Patient Reviews */}
      {reviews.length > 0 && (
        <section className="bg-slate-50 border-y border-slate-200/80 py-14">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                  Patient Reviews
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Sample / demo testimonials shown for preview purposes.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {reviews.map((rev, idx) => (
                <div
                  key={`${rev.author}_${idx}`}
                  className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3"
                >
                  <div className="flex items-center gap-0.5 text-amber-500">
                    {Array.from({ length: Math.min(5, Math.max(1, rev.rating || 5)) }).map(
                      (_, sIdx) => (
                        <Star key={sIdx} className="w-4 h-4 fill-current" />
                      )
                    )}
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">
                    “{rev.text || rev.comment || ''}”
                  </p>
                  <div className="text-xs font-semibold text-slate-900 flex items-center justify-between">
                    <span>{rev.author}</span>
                    {rev.isDemo && <span className="text-[11px] font-normal text-slate-400">Demo</span>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Inline Live Token Status */}
      <section id="token-status" className="scroll-mt-20 max-w-6xl mx-auto px-4 sm:px-6 py-14">
        <div className="rounded-3xl bg-slate-50 border border-slate-200 p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-2.5">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 flex items-center gap-2.5">
              <Hash className="w-6 h-6" style={{ color: primaryColor }} />
              Check Live Token Status
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Already booked a visit? Enter the phone number and token number from your confirmation to see how many patients are ahead of you right now.
            </p>
          </div>
          <form onSubmit={(e) => void handleInlineTokenSubmit(e)} className="lg:col-span-6 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="tel"
                value={tokPhone}
                onChange={(e) => setTokPhone(e.target.value)}
                placeholder="Phone (0300-1234567)"
                className="sm:col-span-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm min-h-[44px]"
              />
              <input
                type="number"
                min={1}
                value={tokNum}
                onChange={(e) => setTokNum(e.target.value)}
                placeholder="Token #"
                className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-mono min-h-[44px]"
              />
            </div>
            <button
              type="submit"
              disabled={tokLoading}
              className="w-full sm:w-auto rounded-xl px-6 py-2.5 text-sm font-bold text-white min-h-[44px] cursor-pointer"
              style={{ backgroundColor: primaryColor }}
            >
              {tokLoading ? 'Checking...' : 'Check My Token'}
            </button>
            {tokError && (
              <div className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                {tokError}
              </div>
            )}
            {tokResult && (
              <div className="rounded-xl bg-white border border-slate-200 p-4 space-y-1.5 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-extrabold text-lg text-slate-900 tabular-nums">
                    Token #{tokResult.tokenNumber}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200 text-xs font-bold">
                    {tokResult.status}
                  </span>
                </div>
                <div className="text-xs text-slate-600">
                  {tokResult.doctorName}
                  {tokResult.room ? ` (${tokResult.room})` : ''} · {tokResult.date} at {tokResult.time}
                </div>
                {tokResult.status === 'Waiting' && (
                  <div className="text-xs font-bold text-teal-800">
                    Patients ahead of you: {tokResult.patientsAhead}
                  </div>
                )}
              </div>
            )}
          </form>
        </div>
      </section>

      {/* FAQ */}
      {faqs.length > 0 && (
        <section id="faq" className="scroll-mt-20 max-w-3xl mx-auto px-4 sm:px-6 py-14 sm:py-18 space-y-6">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-center">
            Frequently Asked Questions
          </h2>
          <div className="divide-y divide-slate-200 border border-slate-200 rounded-2xl overflow-hidden">
            {faqs.map((faq, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div key={idx} className="bg-white">
                  <button
                    type="button"
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left font-semibold text-sm sm:text-base text-slate-900 min-h-[52px]"
                  >
                    <span>{faq.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-sm text-slate-600 leading-relaxed">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Footer */}
      <footer className="bg-slate-950 text-slate-300 py-10 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-800">
            <div>
              <div className="text-base font-bold text-white">{clinic.name}</div>
              <div className="text-xs text-slate-400 mt-0.5">
                {clinic.address}
                {clinic.city ? `, ${clinic.city}` : ''}
                {clinic.phone ? ` · ${clinic.phone}` : ''}
              </div>
            </div>
            <div className="flex flex-wrap gap-4 text-xs font-medium">
              <button type="button" onClick={() => scrollToSection('services')} className="hover:text-white cursor-pointer">
                Services
              </button>
              <button type="button" onClick={() => scrollToSection('doctors')} className="hover:text-white cursor-pointer">
                Doctors
              </button>
              <button type="button" onClick={() => scrollToSection('token-status')} className="hover:text-white cursor-pointer">
                Check Token Status
              </button>
              <button type="button" onClick={openAssistantGeneral} className="hover:text-white cursor-pointer">
                Book Appointment
              </button>
              <a href="#/" className="hover:text-white">
                Powered by MediSaaS
              </a>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[11px] text-slate-400">
            <p className="inline-flex items-start gap-2 max-w-2xl">
              <ShieldCheck className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
              <span>
                Privacy note: Online bookings store only the details needed for your appointment
                token. Medical records, CNIC numbers, and other patients’ details are never public.
              </span>
            </p>
            <span className="shrink-0">© {new Date().getFullYear()} {clinic.name}</span>
          </div>
        </div>
      </footer>

      {/* Mobile Sticky Bottom Book Button */}
      <div className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur border-t border-slate-200 px-4 py-2.5 flex items-center gap-2.5">
        {waHref && (
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="WhatsApp Clinic"
            className="inline-flex items-center justify-center rounded-xl bg-emerald-600 text-white w-12 h-12 shrink-0"
          >
            <MessageCircle className="w-5 h-5" />
          </a>
        )}
        <button
          type="button"
          onClick={openAssistantGeneral}
          className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl py-3 px-4 text-sm font-bold text-white min-h-[48px]"
          style={{ backgroundColor: primaryColor }}
        >
          <Sparkles className="w-4 h-4" />
          Book Appointment
        </button>
      </div>

      {/* AI Booking Assistant Widget */}
      <AiBookingAssistant
        slug={clinic.slug}
        clinicName={clinic.name}
        address={clinic.address}
        city={clinic.city}
        phone={clinic.phone}
        whatsappNumber={clinic.whatsappNumber}
        openTime={clinic.openTime}
        closeTime={clinic.closeTime}
        workingDays={clinic.workingDays}
        primaryColor={primaryColor}
        doctors={doctors}
        services={services}
        faqs={faqs}
        open={assistantOpen}
        onOpenChange={setAssistantOpen}
        preselectedDoctorId={preselectedDoctorId}
        preselectedServiceName={preselectedServiceName}
        preselectKey={preselectKey}
        loadSlots={loadSlots}
        bookAppointment={handleBookAppointment}
        checkTokenStatus={handleCheckTokenStatus}
        onErrorToast={(msg) => showToast(msg, 'error')}
      />
    </div>
  );
};
