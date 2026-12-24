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
  Building2,
} from 'lucide-react';
import { Globe, Sparkles } from 'lucide-react';
import { SalesLayout } from '../components/SalesLayout';
import { CLINIC_AUTH_IMAGE, DOCTOR_AVATARS } from '../seed';
import { navigate } from '../router';
import { computePlanPrice, formatPKR } from '../utils';
import { useStore } from '../store';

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
    desc: 'Create consultation, lab, medicine, and procedure bills with Cash, JazzCash, EasyPaisa, or Card and instant printable receipts.',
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
    desc: 'Give receptionists, doctors, nurses, and clinic admins only the access they need—isolated per clinic.',
  },
  {
    icon: PlayCircle,
    title: 'Built-in Staff Guidance Video',
    desc: 'Upload your clinic training video or link YouTube so every new staff member learns the system in minutes.',
  },
];

const STEPS = [
  {
    num: '01',
    title: 'Choose Your Plan',
    desc: 'Pick Starter, Growth, or Pro on simple monthly PKR billing—upgrade anytime as your clinic grows.',
  },
  {
    num: '02',
    title: 'Pay & Upload Screenshot',
    desc: 'Transfer via Bank Transfer, JazzCash, or EasyPaisa and attach your payment receipt. No card required.',
  },
  {
    num: '03',
    title: 'Admin Approval',
    desc: 'Our team verifies your payment, sets up your branded clinic workspace, and creates your Super Admin login.',
  },
  {
    num: '04',
    title: 'Launch Software Portal',
    desc: 'Receive your clinic login link and temporary password on WhatsApp to start managing tokens, patients, and billing.',
  },
];

const FAQS = [
  {
    q: 'Do I need a credit or debit card to subscribe?',
    a: 'No. MediSaaS uses manual Pakistani payment methods—Bank Transfer, JazzCash, and EasyPaisa. Simply upload your transfer screenshot on the checkout page and our team activates your clinic.',
  },
  {
    q: 'How fast is my clinic account activated after payment?',
    a: 'During business hours (9 AM – 9 PM PKT), most clinics are verified and activated within 1–2 hours. You receive your clinic software login link and temporary Super Admin credentials on WhatsApp and email.',
  },
  {
    q: 'Is my clinic data private from other clinics?',
    a: 'Yes. Every patient, appointment, bill, staff account, and uploaded file is strictly scoped to your clinic ID in Cloudflare D1 and KV storage. Other clinics can never view your records.',
  },
  {
    q: 'Can our clinic add multiple receptionists, doctors, and admins?',
    a: 'Yes. Once your Super Admin logs in and sets a private password, you can add clinic Admins, Doctors, Receptionists, and Nurses from the Staff & Roles page with custom login credentials.',
  },
  {
    q: 'Does it work properly on mobile phones for doctors and receptionists?',
    a: 'Yes. The software includes a mobile bottom navigation bar, large 44px+ tap targets, stacked card views on small screens, and camera capture for uploading patient prescriptions or reports.',
  },
];

export const LandingPage: React.FC = () => {
  const { state } = useStore();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const activePlans = state.plans.filter((p) => p.active);
  const lowestMonthly =
    activePlans.length > 0
      ? Math.min(...activePlans.map((p) => p.monthlyPkr))
      : 2999;

  return (
    <SalesLayout activePath="/">
      {/* Hero */}
      <section className="relative overflow-hidden bg-[#0B1526] text-white">
        <img
          src={CLINIC_AUTH_IMAGE}
          alt="Modern Pakistani outpatient clinic"
          className="absolute inset-0 w-full h-full object-cover opacity-20"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-[#0B1526] via-[#0B1526]/95 to-teal-950/85" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 grid lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-teal-300 border-l-2 border-teal-400 pl-3">
              Trusted workflow for Pakistani OPD & multi-doctor clinics
            </div>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[54px] font-extrabold tracking-tight leading-[1.08]" style={{ textWrap: 'balance' }}>
              Run your entire clinic from token queue to PKR receipt.
            </h1>
            <p className="text-base sm:text-lg text-slate-300 max-w-2xl leading-relaxed">
              MediSaaS replaces paper registers with a calm, mobile-ready dashboard for patients, daily doctor queues, digital prescriptions, lab file uploads, billing, and monthly income reports.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                type="button"
                onClick={() => navigate('/pricing')}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white font-semibold text-base transition-colors cursor-pointer min-h-[50px]"
              >
                Choose a Plan (PKR)
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/clinic/shifa-care')}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/20 text-white font-semibold text-base transition-colors cursor-pointer min-h-[50px]"
              >
                <Globe className="w-4 h-4 text-teal-300" />
                Connected Demo Clinic Site
              </button>
            </div>
            <div className="grid grid-cols-3 gap-4 sm:gap-8 pt-6 border-t border-white/10 max-w-lg text-sm">
              <div>
                <div className="font-mono text-2xl font-bold text-white">
                  Rs {lowestMonthly.toLocaleString('en-PK')}
                </div>
                <div className="text-slate-400 text-xs mt-0.5">Starting monthly</div>
              </div>
              <div>
                <div className="font-mono text-2xl font-bold text-white">No Card</div>
                <div className="text-slate-400 text-xs mt-0.5">Bank / JazzCash / EasyPaisa</div>
              </div>
              <div>
                <div className="font-mono text-2xl font-bold text-white">Mobile</div>
                <div className="text-slate-400 text-xs mt-0.5">Works at 360px</div>
              </div>
            </div>
          </div>

          {/* Realistic Software Preview Card */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl bg-white text-slate-900 shadow-2xl border border-slate-200 overflow-hidden">
              <div className="bg-slate-900 px-4 py-3 flex items-center justify-between text-xs text-slate-300">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                  <span className="font-semibold text-white">Shifa Care Medical Center</span>
                </div>
                <span className="font-mono text-teal-300">Live Preview</span>
              </div>
              <div className="p-4 sm:p-5 space-y-4 bg-[#F4F7F9]">
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-white rounded-xl border border-slate-200 p-3.5">
                    <div className="text-xs text-slate-500 font-medium">Today's Income</div>
                    <div className="font-mono text-lg sm:text-xl font-bold text-slate-900 mt-1">
                      PKR 17,600
                    </div>
                    <div className="text-[11px] font-semibold text-emerald-700 mt-0.5">+18% vs yesterday</div>
                  </div>
                  <div className="bg-white rounded-xl border border-slate-200 p-3.5">
                    <div className="text-xs text-slate-500 font-medium">Tokens Waiting</div>
                    <div className="font-mono text-lg sm:text-xl font-bold text-teal-700 mt-1">
                      6 Patients
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">3 doctors active</div>
                  </div>
                </div>

                <div className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900">Active Token Queue</span>
                    <span className="text-[11px] font-mono text-teal-700 font-semibold">Auto-numbered</span>
                  </div>
                  {[
                    { tok: '02', name: 'Kamran Malik', doc: 'Dr. Tariq Khan', img: DOCTOR_AVATARS.tariq, status: 'In Consultation', color: 'text-teal-700 bg-teal-50' },
                    { tok: '03', name: 'Sadia Mehmood', doc: 'Dr. Tariq Khan', img: DOCTOR_AVATARS.tariq, status: 'Waiting', color: 'text-amber-700 bg-amber-50' },
                    { tok: '01', name: 'Hamza Raza', doc: 'Dr. Hira Khan', img: DOCTOR_AVATARS.hira, status: 'Waiting', color: 'text-amber-700 bg-amber-50' },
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
                      <span className={`px-2 py-1 rounded-md text-[10px] font-semibold whitespace-nowrap ${item.color}`}>
                        {item.status}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="bg-white rounded-xl border border-slate-200 p-3.5 flex items-center justify-between gap-3">
                  <div className="flex -space-x-2">
                    <img src={DOCTOR_AVATARS.tariq} alt="Doctor" className="w-8 h-8 rounded-full object-cover border-2 border-white" />
                    <img src={DOCTOR_AVATARS.hira} alt="Doctor" className="w-8 h-8 rounded-full object-cover border-2 border-white" />
                    <img src={DOCTOR_AVATARS.usman} alt="Doctor" className="w-8 h-8 rounded-full object-cover border-2 border-white" />
                    <img src={DOCTOR_AVATARS.sana} alt="Doctor" className="w-8 h-8 rounded-full object-cover border-2 border-white" />
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-bold text-slate-900">Branded for your clinic</div>
                    <div className="text-[11px] text-slate-500">Custom logo, color & receipts</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-16 sm:py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12">
            <p className="text-sm font-semibold text-teal-700">Everything Your Clinic Needs</p>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 mt-1.5 tracking-tight">
              Simple for receptionists. Fast for doctors. Clear for owners.
            </h2>
            <p className="text-slate-600 mt-3 text-base">
              Built with plain-English labels so clinic staff start working on day one without lengthy IT training.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className="rounded-xl border border-slate-200 p-5 bg-white hover:border-teal-300 hover:shadow-sm transition-all"
                >
                  <div className="w-10 h-10 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center mb-4">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="font-bold text-slate-900 text-base">{f.title}</h3>
                  <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-16 sm:py-20 bg-slate-50 border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-sm font-semibold text-teal-700">How Activation Works</p>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 mt-1.5 tracking-tight">
              Live in 4 straightforward steps
            </h2>
            <p className="text-slate-600 mt-2">
              Manual local verification keeps onboarding personal and secure—no international cards needed.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {STEPS.map((s) => (
              <div key={s.num} className="bg-white rounded-xl border border-slate-200 p-6 space-y-3">
                <div className="font-mono text-sm font-bold text-teal-700">{s.num}</div>
                <h3 className="font-bold text-slate-900 text-lg">{s.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing Preview */}
      <section className="py-16 sm:py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-sm font-semibold text-teal-700">Simple Monthly PKR Pricing</p>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 mt-1.5 tracking-tight">
                Plans built for every clinic size
              </h2>
            </div>
            <p className="text-sm text-slate-600 max-w-sm">
              No hidden contracts or yearly lock-in. Pro adds External website connect (slug + API key) for remote online booking and live token tracking.
            </p>
          </div>

          <div className={`grid gap-6 ${activePlans.length === 1 ? 'max-w-md mx-auto' : activePlans.length === 2 ? 'md:grid-cols-2 max-w-4xl mx-auto' : 'md:grid-cols-3'}`}>
            {activePlans.map((plan) => {
              const price = computePlanPrice(plan.id, 'monthly', state.plans);
              const isPro = plan.id === 'Pro' || plan.tier === 'Pro';
              return (
                <div
                  key={plan.id}
                  className={`rounded-2xl p-6 flex flex-col border ${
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
                    className={`w-full py-3 rounded-lg font-semibold text-sm transition-colors cursor-pointer min-h-[46px] ${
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
        </div>
      </section>

      {/* External Website Connect + Connected Demo preview */}
      <section className="py-16 bg-slate-50 border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-2 gap-10 items-center">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-teal-700">
              <Sparkles className="w-4 h-4" />
              Included on Pro · External Website Connect (Slug + API Key)
            </div>
            <h2 className="font-display text-3xl font-extrabold text-slate-900 tracking-tight">
              Connect your external clinic website directly to your token queue.
            </h2>
            <p className="text-slate-600 leading-relaxed">
              On the Pro plan, MediSaaS Platform Admin activates your clinic slug and issues a scoped API key so your external clinic website pulls live doctor schedules, fees, services, and pushes online bookings &amp; advance payment proofs straight into your reception queue.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => navigate('/clinic/shifa-care')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-teal-700 hover:bg-teal-800 text-white font-semibold text-sm cursor-pointer min-h-[46px]"
              >
                <Globe className="w-4 h-4" />
                Visit Connected Demo Site
              </button>
              <button
                type="button"
                onClick={() => navigate('/checkout?plan=Pro')}
                className="px-5 py-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-semibold text-sm cursor-pointer min-h-[46px]"
              >
                Get Pro Plan (Rs 15,000/mo)
              </button>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-sm">
            <div className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
              Sample Provisioned Clinics
            </div>
            {[
              { name: 'Shifa Care Medical Center', city: 'Lahore', badge: 'Pro · Connected Demo', color: '#0F766E', initials: 'SC', slug: 'shifa-care', clickable: true },
              { name: 'Al-Noor Family Clinic', city: 'Karachi', badge: 'Starter · Software Only', color: '#0369A1', initials: 'AN', slug: 'al-noor-family', clickable: false },
              { name: 'Margalla Ortho Care', city: 'Islamabad', badge: 'Growth · Software Only', color: '#1E293B', initials: 'MO', slug: 'margalla-ortho', clickable: false },
            ].map((c) => (
              <div key={c.name} className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-10 h-10 rounded-lg text-white font-display font-bold text-sm flex items-center justify-center shrink-0"
                    style={{ backgroundColor: c.color }}
                  >
                    {c.initials}
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 text-sm truncate">{c.name}</div>
                    <div className="text-xs text-slate-500">
                      {c.city} · {c.clickable ? `#/clinic/${c.slug}` : 'Clinic Portal'}
                    </div>
                  </div>
                </div>
                {c.clickable ? (
                  <button
                    type="button"
                    onClick={() => navigate(`/clinic/${c.slug}`)}
                    className="text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 px-2.5 py-1.5 rounded-md border border-teal-200/70 shrink-0 cursor-pointer whitespace-nowrap"
                  >
                    {c.badge}
                  </button>
                ) : (
                  <span className="text-xs font-semibold text-slate-600 bg-white px-2.5 py-1.5 rounded-md border border-slate-200 shrink-0 whitespace-nowrap">
                    {c.badge}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-16 sm:py-20 bg-white border-t border-slate-200">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <h2 className="font-display text-3xl font-extrabold text-slate-900 tracking-tight">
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
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left font-semibold text-slate-900 cursor-pointer min-h-[54px]"
                  >
                    <span className="text-sm sm:text-base">{item.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-3">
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
      <section className="py-14 bg-teal-800 text-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-6 text-center md:text-left">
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
              rel="noreferrer"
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
