import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Hash,
  Search,
  ShieldCheck,
  Stethoscope,
  Upload,
  XCircle,
} from 'lucide-react';
import { useStore } from '../store';
import type { AppointmentPaymentStatus, ManualPaymentMethod } from '../types';
import { formatPKR, normalizePhoneDigits, todayISO } from '../utils';
import { fileToDataUrl } from '../fileDb';

interface TokenResult {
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

function formatTime12(hhmm: string): string {
  const [hStr, mStr] = String(hhmm || '').split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h)) return hhmm;
  const suffix = h >= 12 ? 'PM' : 'AM';
  return `${h % 12 || 12}:${String(m || 0).padStart(2, '0')} ${suffix}`;
}

export const TokenStatusPage: React.FC<{
  slug: string;
  initialPhone?: string;
  initialToken?: string;
}> = ({ slug, initialPhone = '', initialToken = '' }) => {
  const { state, reuploadPublicDemoAdvance, showToast } = useStore();
  const normalizedSlug = slug.trim().toLowerCase();

  const [phone, setPhone] = useState(initialPhone);
  const [token, setToken] = useState(initialToken);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<TokenResult | null>(null);
  const [usedApi, setUsedApi] = useState(false);

  const [reupMethod, setReupMethod] = useState<ManualPaymentMethod>('Bank Transfer');
  const [reupTxnId, setReupTxnId] = useState('');
  const [reupFile, setReupFile] = useState<File | null>(null);
  const [reupDataUrl, setReupDataUrl] = useState('');
  const [reupFileName, setReupFileName] = useState('');
  const [reupFileType, setReupFileType] = useState('');
  const [reupBusy, setReupBusy] = useState(false);
  const [reupError, setReupError] = useState('');

  const lookup = useCallback(
    async (rawPhone: string, rawToken: string) => {
      const cleanDigits = normalizePhoneDigits(rawPhone);
      const tokenNum = Math.floor(Number(rawToken));
      if (cleanDigits.length < 10 || !Number.isFinite(tokenNum) || tokenNum < 1) {
        setError('Please enter a valid phone number and token number.');
        setResult(null);
        return;
      }

      setLoading(true);
      setError('');

      try {
        const res = await fetch(
          `/api/public/clinic/${encodeURIComponent(normalizedSlug)}/token-status?phone=${encodeURIComponent(rawPhone)}&token=${encodeURIComponent(String(tokenNum))}`
        );
        const contentType = res.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          setUsedApi(true);
          const data = (await res.json()) as { error?: string; token?: TokenResult };
          if (!res.ok || !data.token) {
            setResult(null);
            setError(data.error || 'No appointment matched that phone and token number.');
          } else {
            setResult(data.token);
          }
          return;
        }
      } catch {
        // Offline / preview fallback below
      } finally {
        setLoading(false);
      }

      setUsedApi(false);
      // Demo / local fallback
      const today = todayISO();
      const matching = state.appointments
        .filter((a) => a.tokenNumber === tokenNum)
        .sort((a, b) => {
          if (a.date === today && b.date !== today) return -1;
          if (b.date === today && a.date !== today) return 1;
          return b.date.localeCompare(a.date);
        });

      const found = matching.find((apt) => {
        const p = state.patients.find((pat) => pat.id === apt.patientId);
        return (
          (p && normalizePhoneDigits(p.phone) === cleanDigits) ||
          normalizePhoneDigits(apt.patientPhone || '') === cleanDigits
        );
      });

      if (!found) {
        setResult(null);
        setError('No appointment matched that phone number and token number.');
        return;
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
      const clinicObj = state.clientClinics.find((c) => c.slug === normalizedSlug);
      const billTotal = Number(found.billTotal ?? doc?.fee ?? 0);
      const advanceAmount = Number(found.advanceAmount || 0);

      setResult({
        tokenNumber: found.tokenNumber,
        clinicName: clinicObj?.name || state.settings.clinicName,
        doctorName: found.doctorName,
        room: doc?.room || '',
        date: found.date,
        time: found.time,
        status: found.status,
        patientsAhead,
        billTotal,
        advanceRequired: Boolean(found.advanceRequired),
        advanceAmount,
        remainingDue: Math.max(0, billTotal - advanceAmount),
        paymentStatus: found.paymentStatus || 'none',
        paymentMethod: found.advancePaymentMethod,
        transactionId: found.transactionId,
        rejectReason: found.advanceRejectReason,
      });
    },
    [normalizedSlug, state.appointments, state.clientClinics, state.doctors, state.patients, state.settings.clinicName]
  );

  useEffect(() => {
    if (initialPhone && initialToken) {
      lookup(initialPhone, initialToken);
    }
  }, [initialPhone, initialToken, lookup]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    lookup(phone, token);
  };

  const handleReupFileChange = async (file: File | undefined) => {
    if (!file) return;
    setReupError('');
    if (!['image/png', 'image/jpeg', 'image/webp', 'application/pdf'].includes(file.type)) {
      setReupError('File must be PNG, JPG, WebP, or PDF.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setReupError('File must be under 10 MB.');
      return;
    }
    try {
      const dataUrl = await fileToDataUrl(file);
      setReupFile(file);
      setReupDataUrl(dataUrl);
      setReupFileName(file.name);
      setReupFileType(file.type);
    } catch {
      setReupError('Could not read file.');
    }
  };

  const handleReuploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!result) return;
    setReupError('');
    if (reupTxnId.trim().length < 4) {
      setReupError('Please enter your new transaction ID.');
      return;
    }
    if (!reupFile && !reupDataUrl) {
      setReupError('Please upload your payment screenshot or PDF receipt.');
      return;
    }
    setReupBusy(true);
    try {
      if (usedApi) {
        const fd = new FormData();
        fd.append('phone', phone.trim());
        fd.append('tokenNumber', String(result.tokenNumber));
        fd.append('paymentMethod', reupMethod);
        fd.append('transactionId', reupTxnId.trim());
        if (reupFile) fd.append('screenshot', reupFile);
        const res = await fetch(
          `/api/public/clinic/${encodeURIComponent(normalizedSlug)}/reupload-advance`,
          { method: 'POST', body: fd }
        );
        const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
        if (!res.ok || !data.ok) {
          setReupError(data.error || 'Could not upload updated payment proof.');
          return;
        }
      } else {
        const res = reuploadPublicDemoAdvance(normalizedSlug, {
          phone: phone.trim(),
          tokenNumber: result.tokenNumber,
          paymentMethod: reupMethod,
          transactionId: reupTxnId.trim(),
          screenshotDataUrl: reupDataUrl,
          screenshotName: reupFileName || 'advance-proof.png',
          screenshotType: reupFileType || 'image/png',
        });
        if (!res.ok) {
          setReupError(res.error || 'Could not update payment proof.');
          return;
        }
      }
      showToast('Updated advance proof submitted for clinic verification');
      setReupTxnId('');
      setReupFile(null);
      setReupDataUrl('');
      setReupFileName('');
      await lookup(phone, String(result.tokenNumber));
    } finally {
      setReupBusy(false);
    }
  };

  const statusMeta = (status: string) => {
    if (status === 'Completed') {
      return {
        color: 'bg-emerald-50 border-emerald-200 text-emerald-800',
        icon: <CheckCircle2 className="w-5 h-5 text-emerald-600" />,
      };
    }
    if (status === 'In Consultation') {
      return {
        color: 'bg-blue-50 border-blue-200 text-blue-800',
        icon: <Stethoscope className="w-5 h-5 text-blue-600" />,
      };
    }
    if (status === 'Cancelled') {
      return {
        color: 'bg-rose-50 border-rose-200 text-rose-800',
        icon: <XCircle className="w-5 h-5 text-rose-600" />,
      };
    }
    return {
      color: 'bg-amber-50 border-amber-200 text-amber-800',
      icon: <Clock className="w-5 h-5 text-amber-600" />,
    };
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-3xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <a
            href={`#/clinic/${normalizedSlug}`}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-700 hover:text-slate-900 min-h-[40px]"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Clinic Website
          </a>
          <span className="text-xs font-medium text-slate-500">Live Token Status</span>
        </div>
      </header>

      <main className="flex-1 max-w-lg w-full mx-auto px-4 py-10 space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs space-y-6">
          <div className="space-y-1.5">
            <div className="w-11 h-11 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center mb-3">
              <Hash className="w-5 h-5" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Check your Token Status
            </h1>
            <p className="text-sm text-slate-600">
              Enter the phone number used during booking along with your token number.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-700">Phone Number</span>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0300-1234567"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none min-h-[46px]"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-700">Token Number</span>
              <input
                type="number"
                required
                min={1}
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="e.g. 4"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-3 text-sm text-slate-900 tabular-nums focus:border-teal-600 focus:outline-none min-h-[46px]"
              />
            </label>
            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 px-4 py-3 text-sm font-bold text-white min-h-[48px]"
            >
              <Search className="w-4 h-4" />
              {loading ? 'Checking...' : 'Check Status'}
            </button>
          </form>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
              {error}
            </div>
          )}

          {result && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-medium text-slate-500">{result.clinicName}</div>
                  <div className="text-2xl font-extrabold tabular-nums text-slate-900">
                    Token #{result.tokenNumber}
                  </div>
                </div>
                <div
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold ${
                    statusMeta(result.status).color
                  }`}
                >
                  {statusMeta(result.status).icon}
                  {result.status}
                </div>
              </div>

              {result.status === 'Waiting' && (
                <div className="rounded-xl bg-white border border-slate-200 px-4 py-3 flex items-center justify-between">
                  <span className="text-sm text-slate-600">Patients ahead in queue</span>
                  <span className="text-2xl font-extrabold tabular-nums text-teal-700">
                    {result.patientsAhead}
                  </span>
                </div>
              )}

              {result.advanceRequired && (
                <div
                  className={`rounded-xl border px-4 py-3 space-y-1.5 text-xs ${
                    result.paymentStatus === 'advance_verified'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : result.paymentStatus === 'advance_rejected'
                        ? 'bg-rose-50 border-rose-200 text-rose-900'
                        : 'bg-amber-50 border-amber-200 text-amber-900'
                  }`}
                >
                  <div className="font-bold text-sm">
                    {result.paymentStatus === 'advance_verified'
                      ? 'Advance Payment Verified'
                      : result.paymentStatus === 'advance_rejected'
                        ? 'Advance Payment Rejected'
                        : 'Advance verification pending'}
                  </div>
                  <div className="tabular-nums flex flex-wrap gap-x-4 gap-y-1">
                    <span>Total Bill: <strong>{formatPKR(result.billTotal || 0)}</strong></span>
                    <span>Advance (5%): <strong>{formatPKR(result.advanceAmount || 0)}</strong></span>
                    <span>Remaining: <strong>{formatPKR(result.remainingDue || 0)}</strong></span>
                  </div>
                  {result.paymentStatus === 'advance_rejected' && result.rejectReason && (
                    <div className="text-rose-800 font-medium">
                      Reason: {result.rejectReason}
                    </div>
                  )}
                </div>
              )}

              <div className="text-sm text-slate-700 space-y-1.5 pt-1 border-t border-slate-200">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Doctor</span>
                  <span className="font-semibold text-right">{result.doctorName}</span>
                </div>
                {result.room && (
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Room</span>
                    <span className="font-semibold">{result.room}</span>
                  </div>
                )}
                <div className="flex justify-between gap-2 tabular-nums">
                  <span className="text-slate-500">Date & Slot</span>
                  <span className="font-semibold">
                    {result.date} · {formatTime12(result.time)}
                  </span>
                </div>
              </div>

              {result.advanceRequired && result.paymentStatus === 'advance_rejected' && (
                <form
                  onSubmit={(e) => void handleReuploadSubmit(e)}
                  className="pt-3 border-t border-slate-200 space-y-2.5"
                >
                  <div className="text-xs font-bold text-rose-900">
                    Re-upload Payment Proof or Contact Clinic
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['Bank Transfer', 'JazzCash', 'EasyPaisa'] as ManualPaymentMethod[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setReupMethod(m)}
                        className={`rounded-lg border py-2 text-[11px] font-semibold cursor-pointer ${
                          reupMethod === m
                            ? 'border-teal-700 bg-teal-50 text-teal-900'
                            : 'border-slate-200 bg-white text-slate-700'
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
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-mono"
                  />
                  <label className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 cursor-pointer">
                    <Upload className="w-4 h-4 text-teal-700" />
                    <span className="truncate">{reupFileName || 'Choose Payment Screenshot / PDF'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,application/pdf"
                      className="hidden"
                      onChange={(e) => void handleReupFileChange(e.target.files?.[0])}
                    />
                  </label>
                  {reupError && (
                    <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-2">
                      {reupError}
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={reupBusy}
                    className="w-full rounded-xl bg-rose-600 hover:bg-rose-700 text-white py-2.5 text-xs font-bold disabled:opacity-60 cursor-pointer"
                  >
                    {reupBusy ? 'Uploading...' : 'Submit Updated Payment Proof'}
                  </button>
                </form>
              )}
            </div>
          )}

          <p className="flex items-start gap-2 text-[11px] text-slate-500 pt-2">
            <ShieldCheck className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
            <span>
              For privacy, only your token status and a numeric count of patients ahead are shown.
              Other patients’ names and details are never displayed.
            </span>
          </p>
        </div>
      </main>
    </div>
  );
};
