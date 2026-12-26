import React, { useState, useRef, useEffect } from 'react';
import {
  CheckCircle2,
  Upload,
  Building2,
  Smartphone,
  ShieldCheck,
  ArrowLeft,
  Copy,
  FileText,
} from 'lucide-react';
import { SalesLayout } from '../components/SalesLayout';
import { useStore } from '../store';
import { ManualPaymentMethod, PlanTier, SubscriptionRequest } from '../types';
import { computePlanPrice, formatPKR } from '../utils';
import { FormField, btnPrimary, btnSecondary, inputClass } from '../components/UI';
import { navigate } from '../router';

const PAYMENT_DETAILS: Record<
  ManualPaymentMethod,
  { title: string; accountTitle: string; accountNo: string; note: string }
> = {
  'Bank Transfer': {
    title: 'HBL / Meezan Bank Transfer',
    accountTitle: 'MediSaaS Technologies PK',
    accountNo: 'PK42 MEZN 0002 1101 0492 8810',
    note: 'Send exact amount and enter the bank transfer reference / STAN ID.',
  },
  JazzCash: {
    title: 'JazzCash Business Wallet',
    accountTitle: 'MediSaaS Billing',
    accountNo: '0300-0000112',
    note: 'Send via JazzCash app or *786# and copy the TID from SMS.',
  },
  EasyPaisa: {
    title: 'EasyPaisa Merchant Account',
    accountTitle: 'MediSaaS Billing',
    accountNo: '0345-0000229',
    note: 'Send via EasyPaisa app and copy the transaction ID.',
  },
};

export const CheckoutPage: React.FC<{
  initialPlan?: string;
  initialCycle?: string;
}> = ({ initialPlan }) => {
  const { state, submitSubscriptionRequest, showToast, dataMode } = useStore();
  const activePlans = state.plans.filter((p) => p.active);
  const selectablePlans = activePlans.length > 0 ? activePlans : state.plans;
  const safePlan: PlanTier =
    initialPlan === 'Starter' || initialPlan === 'Pro' || initialPlan === 'Growth'
      ? initialPlan
      : selectablePlans[0]?.id || 'Growth';

  const [plan, setPlan] = useState<PlanTier>(safePlan);
  const [clinicName, setClinicName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('Lahore');
  const [paymentMethod, setPaymentMethod] = useState<ManualPaymentMethod>('Bank Transfer');
  const [transactionId, setTransactionId] = useState('');
  const [notes, setNotes] = useState('');
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedRequest, setSubmittedRequest] = useState<SubscriptionRequest | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!screenshotFile || !screenshotFile.type.startsWith('image/')) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(screenshotFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [screenshotFile]);

  const selectedPlanObj = state.plans.find((p) => p.id === plan);
  const amountPkr = computePlanPrice(plan, 'monthly', state.plans);
  const payInfo = PAYMENT_DETAILS[paymentMethod];

  const handleCopyAccount = async () => {
    try {
      await navigator.clipboard.writeText(payInfo.accountNo);
      showToast('Account number copied');
    } catch {
      showToast('Could not copy automatically', 'info');
    }
  };

  const handleFileChange = (file: File | undefined) => {
    setError('');
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(file.type)) {
      setError('Payment proof must be JPG, PNG, WebP, or PDF.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('File must be under 10 MB.');
      return;
    }
    setScreenshotFile(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!clinicName.trim() || !ownerName.trim() || !email.trim() || !phone.trim() || !city.trim()) {
      setError('Please complete all required clinic and contact details.');
      return;
    }
    if (!transactionId.trim()) {
      setError('Please enter your Bank / JazzCash / EasyPaisa transaction ID.');
      return;
    }
    if (!screenshotFile) {
      setError('Please upload your payment screenshot or receipt PDF.');
      return;
    }

    setSubmitting(true);
    const res = await submitSubscriptionRequest({
      clinicName,
      ownerName,
      email,
      phone,
      city,
      plan,
      billingCycle: 'monthly',
      paymentMethod,
      transactionId,
      notes,
      screenshotFile,
    });
    setSubmitting(false);

    if (!res.ok || !res.request) {
      setError(res.error || 'Could not submit your request.');
      return;
    }
    setSubmittedRequest(res.request);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (submittedRequest) {
    return (
      <SalesLayout activePath="/checkout">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-10 text-center space-y-5 shadow-sm">
            <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-amber-700">
                Status: Pending Admin Approval
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
                Subscription Request Received
              </h1>
              <p className="text-sm sm:text-base text-slate-600 max-w-lg mx-auto">
                Thank you, <strong>{submittedRequest.ownerName}</strong>. Our admin team will verify your{' '}
                {submittedRequest.paymentMethod} payment, create your clinic's{' '}
                <strong>Super Admin login</strong>, and send the software link to{' '}
                <span className="font-mono break-all">{submittedRequest.phone}</span> and{' '}
                <span className="font-mono break-all">{submittedRequest.email}</span>.
              </p>
            </div>

            <div className="bg-slate-50 rounded-xl border border-slate-200 p-4 text-left space-y-2 text-sm max-w-md mx-auto">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Reference Number</span>
                <span className="font-mono font-bold text-slate-900">{submittedRequest.referenceNo}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Clinic</span>
                <span className="font-semibold text-slate-900 truncate">{submittedRequest.clinicName}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Plan</span>
                <span className="font-semibold text-teal-700">
                  {submittedRequest.plan} (Monthly)
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Amount</span>
                <span className="font-mono font-bold text-slate-900">
                  {formatPKR(submittedRequest.amountPkr)}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Transaction ID</span>
                <span className="font-mono text-slate-800 break-all">{submittedRequest.transactionId}</span>
              </div>
            </div>

            <div className="pt-3 flex flex-col sm:flex-row justify-center gap-3">
              <button
                type="button"
                onClick={() => navigate('/platform-admin')}
                className={btnPrimary}
              >
                Open Platform Admin (Demo Review)
              </button>
              <button
                type="button"
                onClick={() => navigate('/')}
                className={btnSecondary}
              >
                Back to Website
              </button>
            </div>
          </div>
        </div>
      </SalesLayout>
    );
  }

  return (
    <SalesLayout activePath="/checkout">
      <div className="bg-slate-50 py-8 sm:py-14 pb-28 lg:pb-14">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => navigate('/pricing')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 mb-4 sm:mb-5 cursor-pointer min-h-[44px]"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Pricing
          </button>

          <div className="mb-6 sm:mb-8">
            <h1
              className="font-display font-extrabold text-slate-900 tracking-tight"
              style={{ fontSize: 'clamp(1.55rem, 3.8vw, 2rem)' }}
            >
              Activate Your Clinic (Manual Payment)
            </h1>
            <p className="text-slate-600 mt-1 text-sm sm:text-base">
              No card payment required. Transfer in PKR, upload your screenshot, and our admin activates your Super Admin login.
              {dataMode !== 'api' && (
                <span className="ml-2 inline-block px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-xs font-semibold">
                  Demo data mode
                </span>
              )}
            </p>
          </div>

          <form id="checkout-form" onSubmit={handleSubmit} className="grid lg:grid-cols-12 gap-5 sm:gap-6 items-start">
            {/* Left Form */}
            <div className="lg:col-span-7 space-y-5">
              {error && (
                <div role="alert" className="px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
                  {error}
                </div>
              )}

              <section className="bg-white rounded-xl border border-slate-200 p-4 sm:p-6 space-y-4 scroll-mt-20">
                <h2 className="text-base font-bold text-slate-900">1. Clinic &amp; Owner Details</h2>
                <div className="grid sm:grid-cols-2 gap-4">
                  <FormField label="Clinic name" required>
                    <input
                      type="text"
                      autoComplete="organization"
                      enterKeyHint="next"
                      value={clinicName}
                      onChange={(e) => setClinicName(e.target.value)}
                      placeholder="e.g. Al-Shifa Medical Center"
                      className={inputClass}
                    />
                  </FormField>
                  <FormField label="Owner / Doctor name" required>
                    <input
                      type="text"
                      autoComplete="name"
                      enterKeyHint="next"
                      value={ownerName}
                      onChange={(e) => setOwnerName(e.target.value)}
                      placeholder="e.g. Dr. Kamran Siddiqui"
                      className={inputClass}
                    />
                  </FormField>
                  <FormField label="Email address" required>
                    <input
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      enterKeyHint="next"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="owner@clinic.pk"
                      className={inputClass}
                    />
                  </FormField>
                  <FormField label="WhatsApp / Phone" required>
                    <input
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      enterKeyHint="next"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="0300-1234567"
                      className={`${inputClass} font-mono`}
                    />
                  </FormField>
                  <FormField label="City" required>
                    <input
                      type="text"
                      autoComplete="address-level2"
                      enterKeyHint="next"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Lahore"
                      className={inputClass}
                    />
                  </FormField>
                  <FormField label="Selected plan" required>
                    <select
                      value={plan}
                      onChange={(e) => setPlan(e.target.value as PlanTier)}
                      className={inputClass}
                    >
                      {selectablePlans.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} — {p.doctorLimit} ({formatPKR(computePlanPrice(p.id, 'monthly', state.plans))}/mo)
                        </option>
                      ))}
                    </select>
                  </FormField>
                </div>
              </section>

              <section className="bg-white rounded-xl border border-slate-200 p-4 sm:p-6 space-y-4 scroll-mt-20">
                <h2 className="text-base font-bold text-slate-900">2. Manual Payment &amp; Proof Upload</h2>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {(['Bank Transfer', 'JazzCash', 'EasyPaisa'] as ManualPaymentMethod[]).map((method) => {
                    const active = paymentMethod === method;
                    const Icon = method === 'Bank Transfer' ? Building2 : Smartphone;
                    return (
                      <button
                        key={method}
                        type="button"
                        onClick={() => setPaymentMethod(method)}
                        className={`flex items-center justify-center gap-2 px-3 py-3 rounded-lg border text-sm font-semibold cursor-pointer min-h-[48px] transition-colors ${
                          active
                            ? 'bg-teal-700 text-white border-teal-700'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{method}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Account Instructions */}
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-1.5">
                  <div className="text-xs font-bold uppercase tracking-wide text-teal-700">
                    {payInfo.title} (Demo Account)
                  </div>
                  <div className="text-sm text-slate-700">
                    Account Title: <strong>{payInfo.accountTitle}</strong>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <span className="font-mono text-sm sm:text-base font-bold text-slate-900 break-all">
                      {payInfo.accountNo}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopyAccount()}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer min-h-[44px] sm:min-h-[36px]"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      Copy
                    </button>
                  </div>
                  <p className="text-xs text-slate-500 pt-1">{payInfo.note}</p>
                </div>

                <FormField label="Transaction / Reference ID" required>
                  <input
                    type="text"
                    enterKeyHint="next"
                    value={transactionId}
                    onChange={(e) => setTransactionId(e.target.value)}
                    placeholder="e.g. HBL-9940128 or JC-55192033"
                    className={`${inputClass} font-mono`}
                  />
                </FormField>

                <FormField label="Upload Payment Screenshot / PDF" required>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    capture="environment"
                    className="hidden"
                    onChange={(e) => handleFileChange(e.target.files?.[0])}
                  />
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      className={`${btnSecondary} w-full sm:w-auto min-h-[48px]`}
                    >
                      <Upload className="w-4 h-4" />
                      {screenshotFile ? 'Change Screenshot' : 'Upload Payment Screenshot'}
                    </button>
                    {screenshotFile && (
                      <div className="flex items-center gap-2.5 text-xs text-emerald-700 font-medium min-w-0">
                        {previewUrl ? (
                          <img
                            src={previewUrl}
                            alt="Uploaded payment proof preview"
                            className="w-10 h-10 rounded-md object-cover border border-emerald-200 shrink-0"
                          />
                        ) : (
                          <FileText className="w-4 h-4 shrink-0" />
                        )}
                        <span className="truncate">{screenshotFile.name}</span>
                      </div>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Accepts JPG, PNG, WebP, or PDF (max 10 MB). Stored securely in Cloudflare KV/R2.
                  </p>
                </FormField>

                <FormField label="Notes (optional)">
                  <textarea
                    rows={2}
                    enterKeyHint="done"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Any special request, branch count, or preferred username..."
                    className={inputClass}
                  />
                </FormField>
              </section>

              <button
                type="submit"
                disabled={submitting}
                className={`hidden lg:inline-flex ${btnPrimary} w-full py-3.5 text-base min-h-[52px]`}
              >
                {submitting ? 'Submitting Request...' : 'Request Admin Approval'}
              </button>
            </div>

            {/* Right Summary */}
            <aside className="lg:col-span-5 lg:sticky lg:top-24 bg-white rounded-xl border border-slate-200 p-4 sm:p-6 space-y-4 sm:space-y-5">
              <h2 className="text-base font-bold text-slate-900">Order Summary</h2>

              <div className="space-y-2.5 text-sm border-y border-slate-100 py-4">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Selected Plan</span>
                  <span className="font-bold text-slate-900">{selectedPlanObj?.name || plan}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Billing</span>
                  <span className="font-medium text-slate-800">Monthly (no lock-in)</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">External Website Connect</span>
                  <span className={`font-semibold text-right ${plan === 'Pro' ? 'text-emerald-700' : 'text-slate-500'}`}>
                    {plan === 'Pro' ? 'Eligible (Platform Admin key)' : 'Pro plan only'}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Payment Method</span>
                  <span className="font-medium text-slate-800">{paymentMethod}</span>
                </div>
                <div className="flex justify-between gap-2 pt-2 border-t border-slate-100 text-base">
                  <span className="font-bold text-slate-900">Total Payable</span>
                  <span className="font-mono font-extrabold text-teal-700 tabular-nums">
                    {formatPKR(amountPkr)}/mo
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-2.5 text-xs text-slate-600 leading-relaxed">
                <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
                <span>
                  After approval, you receive a clinic login link, Super Admin username, and temporary password. On first login you will set your own private username &amp; password.
                </span>
              </div>
            </aside>
          </form>
        </div>

        {/* Sticky Mobile Submit Bar */}
        <div className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur border-t border-slate-200 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgba(15,23,42,0.06)]">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-slate-500 truncate">
                {selectedPlanObj?.name || plan} Plan
              </div>
              <div className="font-mono text-base font-extrabold text-teal-700 tabular-nums">
                {formatPKR(amountPkr)}/mo
              </div>
            </div>
            <button
              type="submit"
              form="checkout-form"
              disabled={submitting}
              className={`${btnPrimary} min-h-[48px] px-5 shrink-0`}
            >
              {submitting ? 'Submitting...' : 'Request Approval'}
            </button>
          </div>
        </div>
      </div>
    </SalesLayout>
  );
};
