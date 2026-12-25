import React from 'react';
import { Check, Minus, ArrowRight, MessageCircle, Sparkles, Globe } from 'lucide-react';
import { SalesLayout } from '../components/SalesLayout';
import { computePlanPrice, formatPKR } from '../utils';
import { useStore } from '../store';
import { navigate } from '../router';

const COMPARISON = [
  { label: 'Doctors allowed', starter: '1', growth: 'Up to 5', pro: 'Unlimited' },
  { label: 'Patients & MRN records', starter: true, growth: true, pro: true },
  { label: 'Token queue & appointments', starter: true, growth: true, pro: true },
  { label: 'PKR billing & printable receipts', starter: true, growth: true, pro: true },
  { label: 'Digital prescriptions & vitals', starter: true, growth: true, pro: true },
  { label: 'Patient file & lab report uploads', starter: false, growth: true, pro: true },
  { label: 'Monthly income & doctor reports', starter: false, growth: true, pro: true },
  { label: 'Staff roles & extra clinic admins', starter: false, growth: true, pro: true },
  { label: 'Custom clinic branding & logo', starter: true, growth: true, pro: true },
  { label: 'Guidance video per clinic', starter: false, growth: true, pro: true },
  { label: 'External website connect (slug + API key)', starter: false, growth: false, pro: true },
  { label: 'Remote booking & AI assistant API', starter: false, growth: false, pro: true },
  { label: 'Live Token Status API', starter: false, growth: false, pro: true },
  { label: 'Custom domain allowlist', starter: false, growth: false, pro: true },
  { label: 'Multi-branch ready', starter: false, growth: false, pro: true },
  { label: 'Priority onboarding & support', starter: false, growth: false, pro: true },
];

export const PricingPage: React.FC = () => {
  const { state } = useStore();
  const activePlans = state.plans.filter((p) => p.active);
  const starterPlan = state.plans.find((p) => p.id === 'Starter');
  const growthPlan = state.plans.find((p) => p.id === 'Growth');
  const proPlan = state.plans.find((p) => p.id === 'Pro');

  const renderCell = (val: boolean | string) => {
    if (typeof val === 'string') {
      return <span className="font-mono font-semibold text-slate-900 text-xs sm:text-sm">{val}</span>;
    }
    return val ? (
      <Check className="w-4 h-4 text-teal-700 mx-auto" />
    ) : (
      <Minus className="w-4 h-4 text-slate-300 mx-auto" />
    );
  };

  return (
    <SalesLayout activePath="/pricing">
      <section className="py-14 sm:py-20 bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto space-y-4">
            <p className="text-sm font-semibold text-teal-700">Simple PKR Pricing</p>
            <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-slate-900 tracking-tight">
              Choose the right plan for your clinic
            </h1>
            <p className="text-slate-600 text-base">
              Simple monthly PKR billing. Pay manually via Bank Transfer, JazzCash, or EasyPaisa—no card needed. Pro supports External website connect (slug + API key issued by Platform Admin).
            </p>
            <div className="pt-1">
              <button
                type="button"
                onClick={() => navigate('/clinic/shifa-care')}
                className="inline-flex items-center gap-2 text-sm font-semibold text-teal-700 hover:text-teal-800 cursor-pointer"
              >
                <Globe className="w-4 h-4" />
                Preview connected demo clinic site (#/clinic/shifa-care)
              </button>
            </div>
          </div>

          <div className={`grid gap-6 mt-10 ${activePlans.length === 1 ? 'max-w-md mx-auto' : activePlans.length === 2 ? 'md:grid-cols-2 max-w-4xl mx-auto' : 'md:grid-cols-3'}`}>
            {activePlans.map((plan) => {
              const price = computePlanPrice(plan.id, 'monthly', state.plans);
              const isPro = plan.id === 'Pro' || plan.tier === 'Pro';
              return (
                <div
                  key={plan.id}
                  className={`rounded-2xl p-6 sm:p-7 bg-white flex flex-col border ${
                    plan.popular
                      ? 'border-teal-600 ring-2 ring-teal-600/20 shadow-xl'
                      : isPro
                        ? 'border-slate-900 shadow-lg'
                        : 'border-slate-200 shadow-sm'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-2xl font-extrabold text-slate-900">{plan.name}</h2>
                    {plan.popular && (
                      <span className="px-2.5 py-1 rounded-md bg-teal-700 text-white text-[11px] font-bold uppercase whitespace-nowrap">
                        Most Popular
                      </span>
                    )}
                    {!plan.popular && isPro && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-900 text-teal-300 text-[11px] font-bold uppercase whitespace-nowrap">
                        <Sparkles className="w-3 h-3" />
                        Website API
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-slate-500 mt-1.5">{plan.tagline}</p>

                  <div className="mt-6 pb-5 border-b border-slate-100">
                    <div className="font-mono text-3xl sm:text-4xl font-extrabold text-slate-900 tabular-nums">
                      {formatPKR(price)}
                      <span className="text-sm font-sans font-medium text-slate-500">/month</span>
                    </div>
                    <div className="text-xs font-semibold text-teal-700 mt-1.5">
                      {plan.doctorLimit} · {plan.staffLimit}
                    </div>
                  </div>

                  <ul className="py-6 space-y-3 flex-1">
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
                    className={`w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-lg font-semibold text-sm cursor-pointer min-h-[48px] transition-colors ${
                      plan.popular
                        ? 'bg-teal-700 hover:bg-teal-800 text-white'
                        : 'bg-slate-900 hover:bg-slate-800 text-white'
                    }`}
                  >
                    Request {plan.name} Plan
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Feature Comparison Table */}
      <section className="py-14 sm:py-20 bg-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 text-center mb-8">
            Compare Plan Features
          </h2>
          <div className="border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm min-w-[520px]">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-700 uppercase">
                  <th className="py-3.5 px-4">Feature</th>
                  <th className="py-3.5 px-4 text-center">{starterPlan?.name || 'Starter'}</th>
                  <th className="py-3.5 px-4 text-center bg-teal-50/70 text-teal-900">{growthPlan?.name || 'Growth'}</th>
                  <th className="py-3.5 px-4 text-center">{proPlan?.name || 'Pro'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr className="hover:bg-slate-50/50">
                  <td className="py-3 px-4 font-medium text-slate-800">Doctors allowed</td>
                  <td className="py-3 px-4 text-center">{renderCell(starterPlan?.doctorLimit || '1 Doctor')}</td>
                  <td className="py-3 px-4 text-center bg-teal-50/30">{renderCell(growthPlan?.doctorLimit || 'Up to 5 Doctors')}</td>
                  <td className="py-3 px-4 text-center">{renderCell(proPlan?.doctorLimit || 'Unlimited Doctors')}</td>
                </tr>
                <tr className="hover:bg-slate-50/50">
                  <td className="py-3 px-4 font-medium text-slate-800">Staff accounts</td>
                  <td className="py-3 px-4 text-center">{renderCell(starterPlan?.staffLimit || 'Up to 3 Staff')}</td>
                  <td className="py-3 px-4 text-center bg-teal-50/30">{renderCell(growthPlan?.staffLimit || 'Up to 15 Staff')}</td>
                  <td className="py-3 px-4 text-center">{renderCell(proPlan?.staffLimit || 'Unlimited Staff')}</td>
                </tr>
                {COMPARISON.slice(1).map((row) => (
                  <tr key={row.label} className="hover:bg-slate-50/50">
                    <td className="py-3 px-4 font-medium text-slate-800">{row.label}</td>
                    <td className="py-3 px-4 text-center">{renderCell(row.starter)}</td>
                    <td className="py-3 px-4 text-center bg-teal-50/30">{renderCell(row.growth)}</td>
                    <td className="py-3 px-4 text-center">{renderCell(row.pro)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-10 bg-slate-50 rounded-xl border border-slate-200 p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <h3 className="font-bold text-slate-900">Running a hospital or multiple branches?</h3>
              <p className="text-sm text-slate-600 mt-0.5">
                Message us on WhatsApp for custom migration, training, and branch setup pricing.
              </p>
            </div>
            <a
              href="https://wa.me/923000000000?text=Assalam-o-Alaikum%2C%20I%20need%20a%20multi-branch%20MediSaaS%20quote."
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm min-h-[46px] w-full sm:w-auto whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4" />
              Contact Sales
            </a>
          </div>
        </div>
      </section>
    <section className="mx-auto max-w-7xl px-4 py-14 text-left sm:px-6 lg:px-8"><h2 className="font-display text-center text-2xl font-extrabold text-slate-900 sm:text-3xl">Pricing FAQs</h2><p className="mt-2 text-center text-sm text-slate-600">Everything clinics in Pakistan usually ask before choosing Starter, Growth or Pro.</p><div className="mt-8 grid gap-4 md:grid-cols-2">{[['Which plan is right for my clinic?','Starter (Rs 2,999/month) suits a solo doctor starting digital tokens, billing and prescriptions. Growth (Rs 6,999/month) suits busy clinics with up to 5 doctors, staff roles, reports and file uploads. Pro (Rs 15,000/month) suits multi-doctor or multi-branch setups needing unlimited doctors, website/AI booking APIs and priority support.'],['How do I pay?','Pay monthly in PKR by Bank Transfer, JazzCash or EasyPaisa. No card is required. After payment, your clinic plan is activated by the MediSaaS team.'],['Can I upgrade later?','Yes. Start on Starter and move to Growth or Pro as your doctors, staff and patient volume grow. Your patient, token and billing data stays in the same clinic workspace.'],['Does MediSaaS work on mobile?','Yes. MediSaaS is a responsive web app for mobile, tablet and desktop, so reception, doctors and owners can work from any browser without installing software.'],['Are patient records and reports included?','All plans include patients and MRN records, token queue and appointments, PKR billing with printable receipts, and digital prescriptions and vitals. Growth and Pro add patient file/lab uploads and monthly income and doctor reports.'],['Can patients book from my own website?','Pro includes external website connect (clinic slug and API key), remote booking and AI assistant API, Live Token Status API and custom domain allowlist for your own clinic website.'],['What support and onboarding do I get?','Every clinic gets guided setup for doctors, fees, branding and staff roles. Pro includes priority onboarding and support, and Growth/Pro include a guidance video per clinic.'],['Is there a setup fee or long contract?','Pricing is simple monthly PKR billing with no card required. Talk to us on WhatsApp for current onboarding offers and to confirm the best plan for your clinic size.']].map(([q,a])=>(<details key={q} className="rounded-xl border border-slate-200 bg-white p-5"><summary className="cursor-pointer font-semibold text-slate-900">{q}</summary><p className="mt-2 text-sm leading-relaxed text-slate-600">{a}</p></details>))}</div><div className="mt-10 rounded-2xl bg-teal-700 px-6 py-8 text-center text-white"><h3 className="font-display text-xl font-extrabold sm:text-2xl">Ready to run your clinic on MediSaaS?</h3><p className="mt-2 text-sm text-teal-50">Choose Starter at Rs 2,999, Growth at Rs 6,999 or Pro at Rs 15,000 per month — or chat with us first.</p><div className="mt-5 flex flex-col justify-center gap-3 sm:flex-row"><button type="button" onClick={()=>navigate('/signup')} className="rounded-xl bg-white px-6 py-3 font-semibold text-teal-800">Get started</button><a href="https://wa.me/923007878078" target="_blank" rel="noreferrer" className="rounded-xl border border-white/60 px-6 py-3 font-semibold text-white">WhatsApp 0300 7878078</a></div></div></section></SalesLayout>
  );
};
