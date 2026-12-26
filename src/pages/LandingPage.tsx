import React, { useState } from 'react';
import {
  ArrowRight,
  Users,
  CalendarClock,
  FileText,
  Receipt,
  BarChart3,
  ShieldCheck,
  FolderUp,
  Check,
  ChevronDown,
  MessageCircle,
  PlayCircle,
  Globe,
  Sparkles,
  ExternalLink,
} from 'lucide-react';
import { SalesLayout } from '../components/SalesLayout';
import { CLINIC_AUTH_IMAGE, DOCTOR_AVATARS } from '../seed';
import { navigate } from '../router';
import { computePlanPrice, formatPKR } from '../utils';
import { useStore } from '../store';
import { DEMO_CLINIC_URL, YOUTUBE_DEMO_URL } from '../seo';

const FEATURES = [
  {
    icon: Users,
    title: 'Patient Records & MRN',
    desc: 'Fast patient registration with phone search, CNIC, blood group, allergies, chronic conditions, and full visit timeline.',
  },
  {
    icon: CalendarClock,
    title: 'Live Token Queue',
    desc: 'Automatic per-doctor token numbers every day with Waiting → In Consultation → Completed flow and Call Next Token.',
  },
  {
    icon: FileText,
    title: 'Digital Prescriptions & Vitals',
    desc: 'Record BP, pulse, temperature, SpO2, and structured medicines with dosage and duration saved on each patient profile.',
  },
  {
    icon: Receipt,
    title: 'PKR Billing & Receipts',
    desc: 'Create bills from unpaid bookings with lab/medicine items, partial payments, JazzCash/EasyPaisa, and printable receipts.',
  },
  {
    icon: FolderUp,
    title: 'Lab Reports & File Uploads',
    desc: 'Attach prescriptions, CBC/HbA1c PDFs, X-rays, and ID documents with mobile camera capture and secure viewing.',
  },
  {
    icon: BarChart3,
    title: 'Reports & Doctor Performance',
    desc: 'Track monthly income, pending dues, new vs returning patients, top diagnoses, and doctor-wise revenue summaries.',
  },
  {
    icon: ShieldCheck,
    title: 'Roles & Super Admin Control',
    desc: 'Give receptionists, doctors, and clinic admins only the access they need—strictly isolated per clinic.',
  },
  {
    icon: PlayCircle,
    title: 'Doctor Inbox & Notifications',
    desc: 'Send treatment schedule reports straight to admin inbox, book follow-up visits in one click, and alert staff live.',
  },
];

const STEPS = [
  {
    num: '01',
    title: 'Choose Your Plan',
    desc: 'Pick Starter (Rs 2,999), Growth (Rs 6,999), or Pro (Rs 15,000) on monthly PKR billing.',
  },
  {
    num: '02',
    title: 'Pay & Upload Screenshot',
    desc: 'Transfer via Bank Transfer, JazzCash, or EasyPaisa and attach your receipt. No card required.',
  },
  {
    num: '03',
    title: 'Admin Approval',
    desc: 'We verify your payment, set up your branded clinic workspace, and create your Super Admin login.',
  },
  {
    num: '04',
    title: 'Launch Software Portal',
    desc: 'Receive your clinic login link and temporary password on WhatsApp to start managing tokens and billing.',
  },
];

// Matches FAQPage JSON-LD in index.html verbatim for rich results
const FAQS = [
  {
    q: 'What are the MediSaaS pricing plans in Pakistan?',
    a: 'MediSaaS offers three simple monthly PKR plans: Starter at Rs 2,999/month for solo clinics (1 doctor), Growth at Rs 6,999/month for multi-doctor practices (up to 5 doctors, lab files, and reports), and Pro at Rs 15,000/month with unlimited doctors and staff plus external website booking API.',
  },
  {
    q: 'How do I pay for MediSaaS?',
    a: 'We accept JazzCash, EasyPaisa, and direct Pakistani bank transfer with no credit card required. On the checkout page, copy our payment account details, transfer your plan fee, and upload the payment screenshot along with your clinic details.',
  },
  {
    q: 'How long does clinic approval and setup take?',
    a: 'After you submit your payment screenshot on the checkout page, our team reviews and approves your order—usually within 1–2 hours during business hours (9 AM – 9 PM PKT). Once approved, your clinic receives its own software login link and temporary Super Admin credentials that you replace on first sign-in.',
  },
  {
    q: 'Does MediSaaS include an external clinic website API?',
    a: 'Yes. The Pro plan (Rs 15,000/month) includes a clinic slug and scoped API key so your external clinic website or AI booking assistant can fetch doctors, services, live token queues, and accept online bookings with advance payment screenshots.',
  },
  {
    q: 'Is MediSaaS mobile friendly for doctors and receptionists?',
    a: 'Yes. Every screen—including patient lookup, appointment tokens, billing receipts, notifications, and the doctor-to-admin inbox—works smoothly on Android phones, iPhones, tablets, and desktop browsers with bottom navigation, large tap targets, and camera capture for report uploads.',
  },
  {
    q: 'How is our clinic data secured?',
    a: 'Your clinic records are isolated by clinic ID in Cloudflare D1 and KV storage. Every API request enforces server-side role permissions (Super Admin, Admin, Doctor, and Receptionist) with PBKDF2 password hashing, so other clinics can never access your data.',
  },
];

export const LandingPage: React.FC = () => {
  const { state } = useStore();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [aboutExpanded, setAboutExpanded] = useState(false);
  const [activePlanSlide, setActivePlanSlide] = useState(0);
  const plansScrollRef = React.useRef<HTMLDivElement>(null);
  const activePlans = state.plans.filter((p) => p.active);
  const lowestMonthly =
    activePlans.length > 0
      ? Math.min(...activePlans.map((p) => p.monthlyPkr))
      : 2999;

  const handlePlansScroll = () => {
    const el = plansScrollRef.current;
    if (!el || !activePlans.length) return;
    const cardWidth = el.scrollWidth / activePlans.length;
    const idx = Math.min(activePlans.length - 1, Math.max(0, Math.round(el.scrollLeft / cardWidth)));
    setActivePlanSlide(idx);
  };

  const scrollToPlan = (idx: number) => {
    const el = plansScrollRef.current;
    if (!el) return;
    const card = el.children[idx] as HTMLElement | undefined;
    if (card) card.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  };

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <SalesLayout activePath="/">
      {/* Hero */}
      <section className="relative overflow-hidden bg-[#0B1526] text-white">
        <img
          src={CLINIC_AUTH_IMAGE}
          alt="Modern outpatient clinic reception desk in Pakistan using MediSaaS clinic management software"
          width={1280}
          height={720}
          fetchPriority="high"
          decoding="async"
          className="absolute inset-0 w-full h-full object-cover opacity-20"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-[#0B1526] via-[#0B1526]/95 to-teal-950/85" />
        <div className="relative max-w-7xl mx-auto px-4 max-[360px]:px-3 sm:px-6 lg:px-8 py-10 sm:py-16 lg:py-24 grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-7 space-y-5 sm:space-y-6">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-teal-300 border-l-2 border-teal-400 pl-3">
              Trusted workflow for Pakistani OPD &amp; multi-doctor clinics
            </div>
            <h1
              className="font-display font-extrabold tracking-tight leading-[1.08]"
              style={{ fontSize: 'clamp(1.85rem, 5.2vw, 3.35rem)', textWrap: 'balance' }}
            >
              Clinic Management Software for Pakistan — From Token Queue to PKR Receipt.
            </h1>
            <p className="text-[15px] sm:text-lg text-slate-300 max-w-2xl leading-relaxed">
              MediSaaS replaces paper registers with a calm, mobile-ready dashboard for patients, daily doctor queues, PKR billing, doctor inbox reports, advance payment verification, and AI booking.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <button
                type="button"
                onClick={() => navigate('/pricing')}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white font-semibold text-base transition-colors cursor-pointer min-h-[50px]"
              >
                Choose a Plan (PKR)
                <ArrowRight className="w-4 h-4" />
              </button>
              <a
                href={YOUTUBE_DEMO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/20 text-white font-semibold text-base transition-colors min-h-[50px]"
              >
                <PlayCircle className="w-4 h-4 text-teal-300" />
                Watch Video Tour
              </a>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm text-teal-200/90 pt-1">
              <button
                type="button"
                onClick={() => scrollToSection('features')}
                className="underline underline-offset-4 hover:text-white cursor-pointer min-h-[36px] inline-flex items-center"
              >
                Explore features
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('faq')}
                className="underline underline-offset-4 hover:text-white cursor-pointer min-h-[36px] inline-flex items-center"
              >
                Read FAQ
              </button>
              <a
                href={DEMO_CLINIC_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-4 hover:text-white inline-flex items-center gap-1 min-h-[36px]"
              >
                Live demo clinic website
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
            <div className="grid grid-cols-3 gap-3 sm:gap-8 pt-5 border-t border-white/10 max-w-lg text-sm">
              <div>
                <div className="font-mono text-lg sm:text-2xl font-bold text-white tabular-nums">
                  Rs {lowestMonthly.toLocaleString('en-PK')}
                </div>
                <div className="text-slate-400 text-[11px] sm:text-xs mt-0.5">Starting monthly</div>
              </div>
              <div>
                <div className="font-mono text-lg sm:text-2xl font-bold text-white">No Card</div>
                <div className="text-slate-400 text-[11px] sm:text-xs mt-0.5">JazzCash / EasyPaisa</div>
              </div>
              <div>
                <div className="font-mono text-lg sm:text-2xl font-bold text-white">Mobile</div>
                <div className="text-slate-400 text-[11px] sm:text-xs mt-0.5">Ready at 360px</div>
              </div>
            </div>
          </div>

          {/* Realistic Software Preview Card */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl bg-white text-slate-900 shadow-2xl border border-slate-200 overflow-hidden">
              <div className="bg-slate-900 px-4 py-3 flex items-center justify-between text-xs text-slate-300">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shrink-0" />
                  <span className="font-semibold text-white truncate">Shifa Care Medical Center</span>
                </div>
                <span className="font-mono text-teal-300 shrink-0">Live Preview</span>
              </div>
              <div className="p-3.5 sm:p-5 space-y-3 sm:space-y-4 bg-[#F4F7F9]">
                <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                  <div className="bg-white rounded-xl border border-slate-200 p-3 sm:p-3.5">
                    <div className="text-xs text-slate-500 font-medium">Today's Income</div>
                    <div className="font-mono text-base sm:text-xl font-bold text-slate-900 mt-1 tabular-nums">
                      PKR 17,600
                    </div>
                    <div className="text-[11px] font-semibold text-emerald-700 mt-0.5">+18% vs yesterday</div>
                  </div>
                  <div className="bg-white rounded-xl border border-slate-200 p-3 sm:p-3.5">
                    <div className="text-xs text-slate-500 font-medium">Tokens Waiting</div>
                    <div className="font-mono text-base sm:text-xl font-bold text-teal-700 mt-1 tabular-nums">
                      6 Patients
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">3 doctors active</div>
                  </div>
                </div>

                <div className="bg-white rounded-xl border border-slate-200 p-3 sm:p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900">Active Token Queue</span>
                    <span className="text-[11px] font-mono text-teal-700 font-semibold">Auto-numbered</span>
                  </div>
                  {[
                    { tok: '02', name: 'Kamran Malik', doc: 'Dr. Tariq Khan', status: 'In Consultation', color: 'text-teal-700 bg-teal-50' },
                    { tok: '03', name: 'Sadia Mehmood', doc: 'Dr. Tariq Khan', status: 'Waiting', color: 'text-amber-700 bg-amber-50' },
                    { tok: '01', name: 'Hamza Raza', doc: 'Dr. Hira Khan', status: 'Waiting', color: 'text-amber-700 bg-amber-50' },
                  ].map((item) => (
                    <div key={`${item.tok}-${item.name}`} className="flex items-center justify-between gap-2 py-1.5 border-t border-slate-100 first:border-t-0">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-8 h-8 rounded-lg bg-slate-900 text-white font-mono text-xs font-bold flex items-center justify-center shrink-0">
                          #{item.tok}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 truncate">{item.name}</div>
                          <div className="text-[11px] text-slate-500 truncate">{item.doc}</div>
                        </div>
                      </div>
                      <span className={`px-2 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 ${item.color}`}>
                        {item.status}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="bg-white rounded-xl border border-slate-200 p-3 sm:p-3.5 flex items-center justify-between gap-3">
                  <div className="flex -space-x-2 shrink-0">
                    <img
                      src={DOCTOR_AVATARS.tariq}
                      alt="Dr. Tariq Khan, General Physician"
                      width={32}
                      height={32}
                      loading="lazy"
                      decoding="async"
                      className="w-8 h-8 rounded-full object-cover border-2 border-white"
                    />
                    <img
                      src={DOCTOR_AVATARS.hira}
                      alt="Dr. Hira Khan, Pediatrician"
                      width={32}
                      height={32}
                      loading="lazy"
                      decoding="async"
                      className="w-8 h-8 rounded-full object-cover border-2 border-white"
                    />
                    <img
                      src={DOCTOR_AVATARS.usman}
                      alt="Dr. Usman Farooq, Cardiologist"
                      width={32}
                      height={32}
                      loading="lazy"
                      decoding="async"
                      className="w-8 h-8 rounded-full object-cover border-2 border-white"
                    />
                    <img
                      src={DOCTOR_AVATARS.sana}
                      alt="Dr. Sana Qureshi, Dermatologist"
                      width={32}
                      height={32}
                      loading="lazy"
                      decoding="async"
                      className="w-8 h-8 rounded-full object-cover border-2 border-white"
                    />
                  </div>
                  <div className="text-right min-w-0">
                    <div className="text-xs font-bold text-slate-900">Branded for your clinic</div>
                    <div className="text-[11px] text-slate-500">Custom logo, color &amp; receipts</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-12 sm:py-20 bg-white scroll-mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-8 sm:mb-12">
            <p className="text-sm font-semibold text-teal-700">Everything Your Clinic Needs</p>
            <h2
              className="font-display font-extrabold text-slate-900 mt-1.5 tracking-tight"
              style={{ fontSize: 'clamp(1.5rem, 3.6vw, 2.25rem)' }}
            >
              Simple for receptionists. Fast for doctors. Clear for owners.
            </h2>
            <p className="text-slate-600 mt-2.5 text-[15px] sm:text-base">
              Built with plain-English labels so Pakistani clinic staff start working on day one without lengthy IT training.
            </p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-5">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className="rounded-xl border border-slate-200 p-3 sm:p-5 bg-white hover:border-teal-300 hover:shadow-sm transition-all"
                >
                  <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center mb-2.5 sm:mb-4">
                    <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
                  </div>
                  <h3 className="font-bold text-slate-900 text-[13px] sm:text-base leading-snug">{f.title}</h3>
                  <p className="text-xs sm:text-sm text-slate-600 mt-1 sm:mt-1.5 leading-relaxed line-clamp-3 sm:line-clamp-none">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-12 sm:py-20 bg-slate-50 border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-8 sm:mb-12">
            <p className="text-sm font-semibold text-teal-700">How Activation Works</p>
            <h2
              className="font-display font-extrabold text-slate-900 mt-1.5 tracking-tight"
              style={{ fontSize: 'clamp(1.5rem, 3.6vw, 2.25rem)' }}
            >
              Live in 4 straightforward steps
            </h2>
            <p className="text-slate-600 mt-2 text-[15px] sm:text-base">
              Manual local verification keeps onboarding personal and secure—no international cards needed.
            </p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
            {STEPS.map((s) => (
              <div key={s.num} className="bg-white rounded-xl border border-slate-200 p-4 sm:p-6 space-y-2 sm:space-y-3">
                <div className="font-mono text-xs sm:text-sm font-bold text-teal-700">{s.num}</div>
                <h3 className="font-bold text-slate-900 text-sm sm:text-lg leading-snug">{s.title}</h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing Preview */}
      <section id="pricing-preview" className="py-12 sm:py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8 sm:mb-10">
            <div>
              <p className="text-sm font-semibold text-teal-700">Simple Monthly PKR Pricing</p>
              <h2
                className="font-display font-extrabold text-slate-900 mt-1.5 tracking-tight"
                style={{ fontSize: 'clamp(1.5rem, 3.6vw, 2.25rem)' }}
              >
                Plans built for every clinic size
              </h2>
            </div>
            <p className="text-sm text-slate-600 max-w-sm">
              No hidden contracts or yearly lock-in. Pro adds External website connect (slug + API key) for remote online booking and live token tracking.
            </p>
          </div>

          <div
            ref={plansScrollRef}
            onScroll={handlePlansScroll}
            className={`flex md:grid overflow-x-auto md:overflow-visible snap-x snap-mandatory no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 pb-2 md:pb-0 gap-4 sm:gap-6 ${activePlans.length === 1 ? 'max-w-md md:mx-auto' : activePlans.length === 2 ? 'md:grid-cols-2 max-w-4xl md:mx-auto' : 'md:grid-cols-3'}`}
          >
            {activePlans.map((plan) => {
              const price = computePlanPrice(plan.id, 'monthly', state.plans);
              const isPro = plan.id === 'Pro' || plan.tier === 'Pro';
              return (
                <div
                  key={plan.id}
                  className={`snap-center shrink-0 w-[86%] sm:w-[70%] md:w-auto rounded-2xl p-5 sm:p-6 flex flex-col border ${
                    plan.popular
                      ? 'border-teal-600 ring-2 ring-teal-600/20 bg-white shadow-lg'
                      : isPro
                        ? 'border-slate-900 bg-white shadow-md'
                        : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-xl font-extrabold text-slate-900">{plan.name}</h3>
                    {plan.popular && (
                      <span className="px-2.5 py-1 rounded-md bg-teal-700 text-white text-[11px] font-bold uppercase tracking-wide whitespace-nowrap">
                        Most Popular
                      </span>
                    )}
                    {!plan.popular && isPro && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-900 text-teal-300 text-[11px] font-bold uppercase tracking-wide whitespace-nowrap">
                        <Sparkles className="w-3 h-3" />
                        Website API
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-slate-500 mt-1.5">{plan.tagline}</p>

                  <div className="mt-5 pb-5 border-b border-slate-100">
                    <div className="font-mono text-3xl font-extrabold text-slate-900 tabular-nums">
                      {formatPKR(price)}
                      <span className="text-sm font-sans font-medium text-slate-500">/mo</span>
                    </div>
                    <div className="text-xs font-semibold text-teal-700 mt-1">
                      {plan.doctorLimit} · {plan.staffLimit}
                    </div>
                  </div>

                  <ul className="py-5 space-y-2.5 flex-1">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5 text-sm text-slate-700">
                        <Check className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>

                  <button
                    type="button"
                    onClick={() => navigate(`/checkout?plan=${plan.id}`)}
                    className={`w-full py-3 rounded-lg font-semibold text-sm transition-colors cursor-pointer min-h-[48px] ${
                      plan.popular
                        ? 'bg-teal-700 hover:bg-teal-800 text-white'
                        : 'bg-slate-900 hover:bg-slate-800 text-white'
                    }`}
                  >
                    Select {plan.name}
                  </button>
                </div>
              );
            })}
          </div>
          {activePlans.length > 1 && (
            <div className="flex md:hidden items-center justify-center gap-2 mt-4" role="tablist" aria-label="Plan carousel slides">
              {activePlans.map((plan, idx) => (
                <button
                  key={plan.id}
                  type="button"
                  role="tab"
                  aria-selected={activePlanSlide === idx}
                  aria-label={`View ${plan.name} plan`}
                  onClick={() => scrollToPlan(idx)}
                  className={`h-2.5 rounded-full transition-all cursor-pointer ${
                    activePlanSlide === idx ? 'w-6 bg-teal-700' : 'w-2.5 bg-slate-300'
                  }`}
                />
              ))}
            </div>
          )}
          <div className="text-center mt-6">
            <a
              href="#/pricing"
              onClick={(e) => {
                e.preventDefault();
                navigate('/pricing');
              }}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 hover:text-teal-800 min-h-[44px]"
            >
              Compare full Starter, Growth &amp; Pro clinic software features
              <ArrowRight className="w-4 h-4" />
            </a>
          </div>
        </div>
      </section>

      {/* External Website Connect */}
      <section className="py-12 sm:py-16 bg-slate-50 border-t border-slate-200">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-teal-700">
              <Sparkles className="w-4 h-4 shrink-0" />
              Included on Pro · External Website Connect (Slug + API Key)
            </div>
            <h2
              className="font-display font-extrabold text-slate-900 tracking-tight"
              style={{ fontSize: 'clamp(1.4rem, 3.2vw, 1.95rem)' }}
            >
              Connect your external clinic website directly to your token queue.
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              On the Pro plan, MediSaaS Platform Admin activates your clinic slug and issues a scoped API key so your external clinic website pulls live doctor schedules, fees, services, and pushes online bookings &amp; advance payment proofs straight into your reception queue.
            </p>
            <div className="flex flex-col sm:flex-row flex-wrap gap-3 pt-1">
              <a
                href={DEMO_CLINIC_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-teal-700 hover:bg-teal-800 text-white font-semibold text-sm min-h-[46px]"
              >
                <Globe className="w-4 h-4" />
                Visit Live Demo Clinic Site
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <button
                type="button"
                onClick={() => navigate('/checkout?plan=Pro')}
                className="px-5 py-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-semibold text-sm cursor-pointer min-h-[46px]"
              >
                Get Pro Plan (Rs 15,000/mo)
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* SEO Overview Section — Accordion on mobile, expanded on desktop */}
      <section className="py-10 sm:py-16 bg-white border-t border-slate-200">
        <div className="max-w-5xl mx-auto px-4 max-[360px]:px-3 sm:px-6 lg:px-8 space-y-4">
          <h2
            className="font-display font-extrabold text-slate-900 tracking-tight"
            style={{ fontSize: 'clamp(1.3rem, 3vw, 1.85rem)' }}
          >
            Cloud Clinic Management Software Built for Doctors &amp; Clinics in Pakistan
          </h2>
          <p className={`text-[15px] text-slate-600 leading-relaxed ${aboutExpanded ? '' : 'line-clamp-3 md:line-clamp-none'}`}>
            Whether you run a single-doctor clinic in Lahore, a busy pediatric practice in Karachi, or a multi-specialty medical center in Islamabad, MediSaaS keeps your front desk, consultation rooms, and accounting synced in real time. Receptionists issue automatic OPD token numbers, verify JazzCash or EasyPaisa advance payment screenshots, and create PKR bills directly from unpaid bookings with printable receipts.
          </p>
          <p className={`text-[15px] text-slate-600 leading-relaxed ${aboutExpanded ? 'block' : 'hidden md:block'}`}>
            Doctors get a clean mobile-friendly login to review their own patients, submit structured treatment schedule reports to the admin inbox, and receive instant clinic notifications. Need online appointments on your own website? Upgrade to the Pro plan to connect any external clinic website or AI booking flow directly to your live schedule. Review{' '}
            <a
              href="#/pricing"
              onClick={(e) => {
                e.preventDefault();
                navigate('/pricing');
              }}
              className="text-teal-700 font-semibold underline underline-offset-2 hover:text-teal-800"
            >
              PKR pricing plans
            </a>
            ,{' '}
            <a
              href="#/checkout"
              onClick={(e) => {
                e.preventDefault();
                navigate('/checkout');
              }}
              className="text-teal-700 font-semibold underline underline-offset-2 hover:text-teal-800"
            >
              order your clinic portal
            </a>
            , or{' '}
            <a
              href={YOUTUBE_DEMO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-teal-700 font-semibold underline underline-offset-2 hover:text-teal-800"
            >
              watch the full MediSaaS demo on YouTube
            </a>
            .
          </p>
          <button
            type="button"
            onClick={() => setAboutExpanded((v) => !v)}
            aria-expanded={aboutExpanded}
            className="md:hidden inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 min-h-[44px] cursor-pointer"
          >
            {aboutExpanded ? 'Show less' : 'Read more about MediSaaS'}
            <ChevronDown className={`w-4 h-4 transition-transform ${aboutExpanded ? 'rotate-180' : ''}`} />
          </button>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="py-12 sm:py-20 bg-slate-50 border-t border-slate-200 scroll-mt-16">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-8 sm:mb-10">
            <h2
              className="font-display font-extrabold text-slate-900 tracking-tight"
              style={{ fontSize: 'clamp(1.5rem, 3.6vw, 2rem)' }}
            >
              Frequently Asked Questions
            </h2>
          </div>
          <div className="space-y-3">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="border border-slate-200 rounded-xl overflow-hidden bg-white">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full px-4 sm:px-5 py-3.5 sm:py-4 flex items-center justify-between gap-3 text-left font-semibold text-slate-900 cursor-pointer min-h-[52px]"
                  >
                    <span className="text-sm sm:text-base leading-snug">{item.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-4 sm:px-5 pb-4 text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-3">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* WhatsApp CTA */}
      <section className="py-12 sm:py-14 bg-teal-800 text-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-5 sm:gap-6 text-center md:text-left">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
              Ready to modernize your clinic desk?
            </h2>
            <p className="text-teal-100 mt-1 text-sm sm:text-base">
              Pick a plan or message us on WhatsApp for a guided 10-minute demo.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
            <a
              href="https://wa.me/923000000000?text=Assalam-o-Alaikum%2C%20please%20share%20a%20demo%20of%20MediSaaS."
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm min-h-[48px]"
            >
              <MessageCircle className="w-4 h-4" />
              Chat on WhatsApp
            </a>
            <button
              type="button"
              onClick={() => navigate('/pricing')}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-white text-teal-900 hover:bg-teal-50 font-bold text-sm cursor-pointer min-h-[48px]"
            >
              View Plans
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>
    </SalesLayout>
  );
};
