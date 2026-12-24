import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  CreditCard,
  ExternalLink,
  Globe,
  Sparkles,
  Upload,
  AlertCircle,
  Clock,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { useStore } from '../store';
import { navigate } from '../router';
import { ManualPaymentMethod, PlanTier } from '../types';
import {
  PLAN_CATALOG,
  formatPKR,
  formatShortDate,
  isProPlan,
  slugifyClinicName,
} from '../utils';
import { FormField, PageHeader, btnPrimary, btnSecondary, inputClass } from '../components/UI';

const PLAN_ORDER: PlanTier[] = ['Starter', 'Growth', 'Pro'];

export const YourPlanPage: React.FC = () => {
  const {
    state,
    clinicPlanRequests,
    loadMyPlan,
    submitPlanUpgradeRequest,
    showToast,
  } = useStore();

  const currentPlan = state.settings.plan || 'Starter';
  const isPro = isProPlan(currentPlan);
  const clinicSlug = state.settings.slug || slugifyClinicName(state.settings.clinicName);
  const livePlans = state.plans.length > 0 ? state.plans : [];

  const getPlanPrice = (tier: PlanTier): number => {
    const matched = livePlans.find((p) => p.id === tier);
    if (matched) return matched.monthlyPkr;
    const fallback = PLAN_CATALOG.find((p) => p.id === tier || p.tier === tier);
    return fallback ? fallback.monthlyPkr : 2999;
  };

  const getPlanFeatures = (tier: PlanTier): string[] => {
    const matched = livePlans.find((p) => p.id === tier);
    if (matched && matched.features.length > 0) return matched.features;
    const fallback = PLAN_CATALOG.find((p) => p.id === tier || p.tier === tier);
    return fallback ? fallback.features : [];
  };

  const [selectedPlan, setSelectedPlan] = useState<PlanTier>(
    currentPlan === 'Pro' ? 'Pro' : 'Pro'
  );
  const [paymentMethod, setPaymentMethod] = useState<ManualPaymentMethod>('Bank Transfer');
  const [transactionId, setTransactionId] = useState('');
  const [notes, setNotes] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void loadMyPlan();
  }, [loadMyPlan]);

  useEffect(() => {
    if (selectedPlan === currentPlan) {
      const next = PLAN_ORDER.find((p) => p !== currentPlan);
      if (next) setSelectedPlan(next);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPlan]);

  const targetPrice = getPlanPrice(selectedPlan);
  const isSamePlan = selectedPlan === currentPlan;
  const isUpgrade =
    PLAN_ORDER.indexOf(selectedPlan) > PLAN_ORDER.indexOf(currentPlan);

  const hasPending = clinicPlanRequests.some((r) => r.status === 'Pending');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (isSamePlan) {
      setFormError('Select a different plan to upgrade or downgrade, or renew your subscription.');
    }
    if (!transactionId.trim()) {
      setFormError('Please enter your Bank / JazzCash / EasyPaisa transaction ID.');
      return;
    }
    setSubmitting(true);
    const res = await submitPlanUpgradeRequest({
      toPlan: selectedPlan,
      paymentMethod,
      transactionId: transactionId.trim(),
      notes: notes.trim(),
      screenshotFile: proofFile,
    });
    setSubmitting(false);
    if (!res.ok) {
      setFormError(res.error || 'Could not submit plan change request.');
      return;
    }
    setTransactionId('');
    setNotes('');
    setProofFile(null);
    if (fileRef.current) fileRef.current.value = '';
    showToast(`Plan request ${res.request?.referenceNo || ''} submitted for approval`);
  };

  const latestRejected = clinicPlanRequests.find((r) => r.status === 'Rejected');

  return (
    <div className="space-y-6 max-w-5xl">
      <PageHeader
        title="Your Plan"
        description={`Monthly subscription billing for ${state.settings.clinicName}`}
        actions={
          isPro && state.settings.websiteEnabled ? (
            <button
              type="button"
              onClick={() => navigate(`/clinic/${clinicSlug}`)}
              className={btnSecondary}
            >
              <ExternalLink className="w-4 h-4" />
              Open Connected Site
            </button>
          ) : undefined
        }
      />

      {/* Current Plan Summary */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
                <CreditCard className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-xl font-bold text-slate-900">{currentPlan} Plan</h2>
                  <span className="px-2 py-0.5 rounded text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    Active
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  Monthly subscription · No hidden yearly lock-in
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-sm text-slate-700">
              <div>
                <span className="text-slate-500">Monthly Price: </span>
                <span className="font-mono font-bold text-slate-900 tabular-nums">
                  {formatPKR(getPlanPrice(currentPlan))}
                </span>
                <span className="text-slate-500 text-xs">/mo</span>
              </div>
              <div>
                <span className="text-slate-500">Renewal / Expiry: </span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {state.settings.expiresAt ? formatShortDate(state.settings.expiresAt) : 'Active (Monthly)'}
                </span>
              </div>
              <div className="inline-flex items-center gap-1.5">
                <Globe className={`w-4 h-4 ${isPro && state.settings.websiteEnabled ? 'text-teal-700' : 'text-slate-400'}`} />
                <span className={isPro && state.settings.websiteEnabled ? 'text-teal-800 font-semibold' : 'text-slate-500'}>
                  {isPro
                    ? state.settings.websiteEnabled
                      ? 'External Website Connect: Active'
                      : 'External Website Connect: Eligible (Ask Platform Admin)'
                    : 'External Website Connect (Pro only)'}
                </span>
              </div>
            </div>
          </div>

          <div className="lg:max-w-xs w-full bg-slate-50 rounded-xl border border-slate-200 p-4 space-y-1.5">
            <div className="text-xs font-semibold text-slate-700 uppercase tracking-wide">
              Included in {currentPlan}
            </div>
            <ul className="space-y-1 text-xs text-slate-600">
              {getPlanFeatures(currentPlan).slice(0, 5).map((f) => (
                <li key={f} className="flex items-start gap-1.5">
                  <Check className="w-3.5 h-3.5 text-teal-700 shrink-0 mt-0.5" />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {!isPro && (
          <div className="mt-5 rounded-xl bg-slate-900 text-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-300 uppercase tracking-wide">
                <Sparkles className="w-3.5 h-3.5" />
                Unlock Pro
              </div>
              <p className="text-sm font-semibold">
                Upgrade to Pro (Rs 15,000/mo) for External website connect (slug + API key) &amp; remote booking sync.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedPlan('Pro');
                document.getElementById('plan-change-form')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="px-4 py-2.5 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-sm whitespace-nowrap shrink-0 cursor-pointer"
            >
              Select Pro Plan
            </button>
          </div>
        )}
      </section>

      {/* Rejection Notice */}
      {latestRejected && latestRejected.rejectReason && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" />
          <div className="space-y-1 text-sm">
            <div className="font-bold text-rose-900">
              Last request ({latestRejected.referenceNo}) was rejected
            </div>
            <p className="text-rose-800">Reason: {latestRejected.rejectReason}</p>
          </div>
        </div>
      )}

      {/* Plan Comparison / Selection */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {PLAN_ORDER.map((tier) => {
          const price = getPlanPrice(tier);
          const isCurrent = tier === currentPlan;
          const isSelected = tier === selectedPlan;
          return (
            <button
              key={tier}
              type="button"
              onClick={() => setSelectedPlan(tier)}
              className={`text-left rounded-2xl border-2 p-5 transition-all cursor-pointer flex flex-col justify-between gap-4 ${
                isSelected
                  ? 'border-teal-700 bg-teal-50/40'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-lg font-bold text-slate-900">{tier}</span>
                  {isCurrent ? (
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-900 text-white">
                      Current
                    </span>
                  ) : tier === 'Pro' ? (
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-teal-100 text-teal-800">
                      Website API
                    </span>
                  ) : null}
                </div>
                <div>
                  <span className="text-2xl font-bold font-mono tabular-nums text-slate-900">
                    {formatPKR(price)}
                  </span>
                  <span className="text-xs text-slate-500"> / month</span>
                </div>
                <ul className="space-y-1.5 text-xs text-slate-600">
                  {getPlanFeatures(tier).map((feat) => (
                    <li key={feat} className="flex items-start gap-1.5">
                      <Check className="w-3.5 h-3.5 text-teal-700 shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div
                className={`w-full text-center py-2 rounded-lg text-xs font-bold ${
                  isSelected
                    ? 'bg-teal-700 text-white'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                {isSelected ? 'Selected' : isCurrent ? 'Renew Current' : `Choose ${tier}`}
              </div>
            </button>
          );
        })}
      </section>

      {/* Upgrade / Downgrade Request Form */}
      <section
        id="plan-change-form"
        className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5 scroll-mt-20"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              {isSamePlan
                ? `Renew ${selectedPlan} Plan`
                : isUpgrade
                  ? `Upgrade: ${currentPlan} → ${selectedPlan}`
                  : `Change Plan: ${currentPlan} → ${selectedPlan}`}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Pay manually via Bank Transfer, JazzCash, or EasyPaisa and upload your payment screenshot. Platform Admin verifies and activates your new plan (+30 days expiry).
            </p>
          </div>
          <div className="text-left sm:text-right shrink-0">
            <div className="text-xs text-slate-500">Amount Due</div>
            <div className="text-xl font-bold font-mono tabular-nums text-teal-800">
              {formatPKR(targetPrice)}
            </div>
          </div>
        </div>

        {/* Payment Instructions */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-1">
            <div className="font-bold text-slate-900">Bank Transfer (Meezan)</div>
            <div className="font-mono text-slate-700">MediSaaS Technologies</div>
            <div className="font-mono text-slate-600">0204-0105992211</div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-1">
            <div className="font-bold text-slate-900">JazzCash</div>
            <div className="font-mono text-slate-700">0300-8844221</div>
            <div className="text-slate-500">Title: MediSaaS Billing</div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-1">
            <div className="font-bold text-slate-900">EasyPaisa</div>
            <div className="font-mono text-slate-700">0345-8844221</div>
            <div className="text-slate-500">Title: MediSaaS Billing</div>
          </div>
        </div>

        {hasPending && (
          <div className="rounded-lg bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-900 flex items-center gap-2">
            <Clock className="w-4 h-4 shrink-0" />
            You have a pending plan change request under review by Platform Admin.
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {formError && (
            <div className="px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
              {formError}
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <FormField label="Payment Method" required>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as ManualPaymentMethod)}
                className={inputClass}
              >
                <option value="Bank Transfer">Bank Transfer</option>
                <option value="JazzCash">JazzCash</option>
                <option value="EasyPaisa">EasyPaisa</option>
              </select>
            </FormField>
            <FormField label="Transaction ID / Reference" required>
              <input
                type="text"
                value={transactionId}
                onChange={(e) => setTransactionId(e.target.value)}
                placeholder="e.g. TXN-99881234"
                className={`${inputClass} font-mono`}
              />
            </FormField>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <FormField label="Payment Screenshot (PNG, JPG, WebP, or PDF)">
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,application/pdf"
                onChange={(e) => setProofFile(e.target.files?.[0] || null)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className={`${btnSecondary} w-full justify-start`}
              >
                <Upload className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  {proofFile ? proofFile.name : 'Upload payment proof screenshot'}
                </span>
              </button>
            </FormField>

            <FormField label="Notes (optional)">
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Paid from Meezan mobile app"
                className={inputClass}
              />
            </FormField>
          </div>

          <div className="flex justify-end pt-2">
            <button type="submit" disabled={submitting} className={btnPrimary}>
              {submitting
                ? 'Submitting Request...'
                : `Submit Request (${formatPKR(targetPrice)})`}
            </button>
          </div>
        </form>
      </section>

      {/* Request History */}
      <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100">
          <h2 className="text-base font-bold text-slate-900">Plan Request History</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Track your submitted upgrades, downgrades, and renewals.
          </p>
        </div>

        {clinicPlanRequests.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-slate-500">
            No plan change requests submitted yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 whitespace-nowrap">Reference</th>
                  <th className="py-3 px-4 whitespace-nowrap">Change</th>
                  <th className="py-3 px-4 whitespace-nowrap">Amount</th>
                  <th className="py-3 px-4 whitespace-nowrap">Method / Txn</th>
                  <th className="py-3 px-4 whitespace-nowrap">Date</th>
                  <th className="py-3 px-4 whitespace-nowrap">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {clinicPlanRequests.map((req) => (
                  <tr key={req.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                      {req.referenceNo}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-xs font-semibold text-slate-800">
                      {req.fromPlan ? `${req.fromPlan} → ${req.toPlan || req.plan}` : req.plan}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs font-bold tabular-nums text-slate-900 whitespace-nowrap">
                      {formatPKR(req.amountPkr)}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {req.paymentMethod} · <span className="font-mono">{req.transactionId}</span>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap tabular-nums">
                      {formatShortDate(req.createdAt.slice(0, 10))}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="space-y-1">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold border ${
                            req.status === 'Approved'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : req.status === 'Rejected'
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {req.status === 'Approved' ? (
                            <CheckCircle2 className="w-3 h-3" />
                          ) : req.status === 'Rejected' ? (
                            <XCircle className="w-3 h-3" />
                          ) : (
                            <Clock className="w-3 h-3" />
                          )}
                          {req.status}
                        </span>
                        {req.status === 'Rejected' && req.rejectReason && (
                          <div className="text-[11px] text-rose-700 max-w-[240px] whitespace-normal">
                            {req.rejectReason}
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
