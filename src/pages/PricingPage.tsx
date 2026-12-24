import React, { useState } from 'react';
import { Check, Minus, ArrowRight, MessageCircle } from 'lucide-react';
import { SalesLayout } from '../components/SalesLayout';
import { BillingCycle } from '../types';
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
  { label: 'Multi-branch ready', starter: false, growth: false, pro: true },
  { label: 'Priority onboarding & support', starter: false, growth: false, pro: true },
];

export const PricingPage: React.FC = () => {
  const { state } = useStore();
  const [cycle, setCycle] = useState<BillingCycle>('yearly');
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
              Pay manually via Bank Transfer, JazzCash, or EasyPaisa. Upload your screenshot and get activated by our admin team—no card needed.
            </p>

            <div className="inline-flex items-center p-1 bg-white rounded-xl border border-slate-200 shadow-sm mt-2">
              <button
                type="button"
                onClick={() => setCycle('monthly')}
                className={`px-5 py-2.5 rounded-lg text-sm font-semibold transition-colors cursor-pointer min-h-[44px] ${
                  cycle === 'monthly' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Monthly Billing
              </button>
              <button
                type="button"
                onClick={() => setCycle('yearly')}
                className={`px-5 py-2.5 rounded-lg text-sm font-semibold transition-colors cursor-pointer min-h-[44px] ${
                  cycle === 'yearly' ? 'bg-teal-700 text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Yearly · 2 Months Free
              </button>
            </div>
          </div>

          <div className={`grid gap-6 mt-12 ${activePlans.length === 1 ? 'max-w-md mx-auto' : activePlans.length === 2 ? 'md:grid-cols-2 max-w-4xl mx-auto' : 'md:grid-cols-3'}`}>
            {activePlans.map((plan) => {
              const price = computePlanPrice(plan.id, cycle, state.plans);
              return (
                <div
                  key={plan.id}
                  className={`rounded-2xl p-6 sm:p-7 bg-white flex flex-col border ${
                    plan.popular
                      ? 'border-teal-600 ring-2 ring-teal-600/20 shadow-xl'
                      : 'border-slate-200 shadow-sm'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-2xl font-extrabold text-slate-900">{plan.name}</h2>
                    {plan.popular && (
                      <span className="px-2.5 py-1 rounded-md bg-teal-700 text-white text-[11px] font-bold uppercase">
                        Most Popular
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-slate-500 mt-1.5">{plan.tagline}</p>

                  <div className="mt-6 pb-5 border-b border-slate-100">
                    <div className="font-mono text-3xl sm:text-4xl font-extrabold text-slate-900">
                      {formatPKR(price)}
                      <span className="text-sm font-sans font-medium text-slate-500">
                        /{cycle === 'yearly' ? 'year' : 'month'}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-teal-700 mt-1.5">
                      {plan.doctorLimit} · {plan.staffLimit}
                      {cycle === 'yearly' ? ` · ~${formatPKR(Math.round(price / 12))}/mo` : ''}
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
                    onClick={() => navigate(`/checkout?plan=${plan.id}&cycle=${cycle}`)}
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
    </SalesLayout>
  );
};
