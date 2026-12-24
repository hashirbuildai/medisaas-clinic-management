import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  Stethoscope,
  ClipboardList,
  ArrowRight,
  KeyRound,
  Crown,
  ArrowLeft,
  AlertCircle,
} from 'lucide-react';
import { useStore, DemoLoginKey } from '../store';
import { navigate, softwarePath } from '../router';
import { CLINIC_AUTH_IMAGE } from '../seed';
import { FormField, inputClass, btnPrimary } from '../components/UI';
import { BrandMark } from '../components/Layout';
import { slugifyClinicName } from '../utils';

interface ClinicSoftwareBranding {
  slug: string;
  clinicName: string;
  city: string;
  phone: string;
  logoDataUrl: string;
  logoInitials: string;
  primaryColor: string;
  status?: string;
}

export const LoginPage: React.FC<{ clinicSlug?: string }> = ({ clinicSlug }) => {
  const { login, demoLogin, state, dataMode } = useStore();
  const normalizedSlug = slugifyClinicName(clinicSlug || state.settings.slug || 'shifa-care');

  const [branding, setBranding] = useState<ClinicSoftwareBranding>(() => {
    const matched = state.clientClinics.find((c) => slugifyClinicName(c.slug || c.name) === normalizedSlug);
    if (matched) {
      return {
        slug: matched.slug || normalizedSlug,
        clinicName: matched.name,
        city: matched.city || 'Pakistan',
        phone: matched.phone || '',
        logoDataUrl: matched.logoDataUrl || '',
        logoInitials: (matched.name || 'MS').slice(0, 2).toUpperCase(),
        primaryColor: '#0F766E',
        status: matched.status,
      };
    }
    return {
      slug: normalizedSlug,
      clinicName: state.settings.clinicName,
      city: state.settings.city,
      phone: state.settings.phone,
      logoDataUrl: state.settings.logoDataUrl || '',
      logoInitials: state.settings.logoInitials || 'SC',
      primaryColor: state.settings.primaryColor || '#0F766E',
    };
  });
  const [clinicNotFound, setClinicNotFound] = useState(false);

  const [identifier, setIdentifier] = useState(
    normalizedSlug === 'shifa-care' ? 'super@medisaas.demo' : ''
  );
  const [password, setPassword] = useState(normalizedSlug === 'shifa-care' ? 'demo123' : '');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    setClinicNotFound(false);

    const applyLocalFallback = () => {
      const matched = state.clientClinics.find(
        (c) => slugifyClinicName(c.slug || c.name) === normalizedSlug
      );
      if (matched) {
        setBranding({
          slug: matched.slug || normalizedSlug,
          clinicName: matched.name,
          city: matched.city || 'Pakistan',
          phone: matched.phone || '',
          logoDataUrl: matched.logoDataUrl || '',
          logoInitials: (matched.name || 'MS').slice(0, 2).toUpperCase(),
          primaryColor: '#0F766E',
          status: matched.status,
        });
      } else if (
        slugifyClinicName(state.settings.slug || state.settings.clinicName) === normalizedSlug ||
        normalizedSlug === 'shifa-care'
      ) {
        setBranding({
          slug: normalizedSlug,
          clinicName: state.settings.clinicName,
          city: state.settings.city,
          phone: state.settings.phone,
          logoDataUrl: state.settings.logoDataUrl || '',
          logoInitials: state.settings.logoInitials || 'SC',
          primaryColor: state.settings.primaryColor || '#0F766E',
        });
      } else {
        setClinicNotFound(true);
      }
    };

    if (dataMode === 'api') {
      fetch(`/api/public/software/${encodeURIComponent(normalizedSlug)}`)
        .then(async (res) => {
          if (!active) return;
          if (res.status === 404) {
            setClinicNotFound(true);
            return;
          }
          if (!res.ok) {
            applyLocalFallback();
            return;
          }
          const data = (await res.json()) as Partial<ClinicSoftwareBranding>;
          setBranding({
            slug: data.slug || normalizedSlug,
            clinicName: data.clinicName || state.settings.clinicName,
            city: data.city || state.settings.city,
            phone: data.phone || '',
            logoDataUrl: data.logoDataUrl || '',
            logoInitials: data.logoInitials || (data.clinicName || 'MS').slice(0, 2).toUpperCase(),
            primaryColor: data.primaryColor || '#0F766E',
            status: data.status,
          });
        })
        .catch(() => {
          if (active) applyLocalFallback();
        });
    } else {
      applyLocalFallback();
    }

    return () => {
      active = false;
    };
  }, [normalizedSlug, dataMode, state.clientClinics, state.settings]);

  const brandColor = branding.primaryColor || '#0F766E';
  const isDemoClinic = normalizedSlug === 'shifa-care';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!identifier.trim() || !password.trim()) {
      setError('Please enter your email/username and password.');
      return;
    }
    setSubmitting(true);
    const res = await login(identifier, password, normalizedSlug);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || 'Login failed.');
      return;
    }
    if (res.user?.role === 'platform_admin') {
      navigate('/platform-admin');
    } else if (res.user?.mustChangePassword) {
      navigate('/change-credentials');
    } else {
      navigate(softwarePath(res.user?.clinicSlug || normalizedSlug, '/dashboard'));
    }
  };

  const handleDemo = async (key: DemoLoginKey) => {
    setError('');
    setSubmitting(true);
    const res = await demoLogin(key, normalizedSlug);
    setSubmitting(false);
    if (!res.ok || !res.user) {
      setError(res.error || 'Demo sign in failed.');
      return;
    }
    if (res.user.role === 'platform_admin') {
      navigate('/platform-admin');
    } else if (res.user.mustChangePassword) {
      navigate('/change-credentials');
    } else {
      navigate(softwarePath(res.user.clinicSlug || normalizedSlug, '/dashboard'));
    }
  };

  const demoRows: {
    key: DemoLoginKey;
    label: string;
    email: string;
    pw: string;
    note?: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { key: 'super_admin', label: 'Super Admin', email: 'super@medisaas.demo', pw: 'demo123', icon: Crown },
    {
      key: 'first_login',
      label: 'First Login Demo',
      email: 'first@medisaas.demo',
      pw: 'temp123',
      note: 'Forced change + video',
      icon: KeyRound,
    },
    { key: 'admin', label: 'Clinic Admin', email: 'admin@medisaas.demo', pw: 'demo123', icon: ShieldCheck },
    { key: 'doctor', label: 'Doctor (Dr. Tariq Khan)', email: 'doctor@medisaas.demo', pw: 'demo123', icon: Stethoscope },
    { key: 'receptionist', label: 'Receptionist', email: 'reception@medisaas.demo', pw: 'demo123', icon: ClipboardList },
  ];

  if (clinicNotFound) {
    return (
      <div className="min-h-screen bg-[#F4F7F9] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 p-6 text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-rose-50 text-rose-700 flex items-center justify-center mx-auto">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-slate-900">Clinic software link not found</h1>
          <p className="text-sm text-slate-600">
            We couldn&apos;t find a clinic workspace for <span className="font-mono font-semibold">{normalizedSlug}</span>. Double-check the private link sent by your administrator.
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            <button type="button" onClick={() => navigate('/')} className={btnPrimary}>
              Back to MediSaaS
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-[#F4F7F9]">
      {/* Visual Side */}
      <div className="hidden lg:flex lg:col-span-5 xl:col-span-6 relative overflow-hidden bg-[#0B1526]">
        <img
          src={CLINIC_AUTH_IMAGE}
          alt="Modern outpatient clinic reception"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B1526]/95 via-[#0B1526]/70 to-[#0B1526]/40" />
        <div className="relative z-10 flex flex-col justify-between p-10 xl:p-14 text-white w-full">
          <BrandMark
            logoUrl={branding.logoDataUrl}
            clinicName={branding.clinicName}
            primaryColor={brandColor}
          />
          <div className="max-w-lg space-y-4">
            <p className="text-sm font-semibold text-teal-300">
              {branding.city}
              {branding.phone ? ` · ${branding.phone}` : ''}
            </p>
            <h1 className="text-4xl font-bold leading-tight tracking-tight" style={{ textWrap: 'balance' }}>
              Calm, reliable clinic operations from token queue to receipt.
            </h1>
            <p className="text-base text-slate-200 leading-relaxed">
              Manage patient records, prescriptions, daily doctor schedules, PKR billing, documents, and monthly clinic reports in one workspace.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-300">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="hover:text-white cursor-pointer inline-flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              MediSaaS Home
            </button>
            <span>·</span>
            <button
              type="button"
              onClick={() => navigate(`/clinic/${branding.slug}`)}
              className="hover:text-white cursor-pointer"
            >
              Public Clinic Website
            </button>
          </div>
        </div>
      </div>

      {/* Form Side */}
      <div className="lg:col-span-7 xl:col-span-6 flex items-center justify-center p-5 sm:p-8">
        <div className="w-full max-w-md space-y-5">
          <div className="lg:hidden flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              {branding.logoDataUrl ? (
                <img
                  src={branding.logoDataUrl}
                  alt="Clinic logo"
                  className="w-8 h-8 rounded-lg object-contain border border-slate-200 bg-white p-0.5"
                />
              ) : (
                <div
                  className="w-8 h-8 rounded-lg text-white flex items-center justify-center font-bold text-sm"
                  style={{ backgroundColor: brandColor }}
                >
                  {branding.logoInitials.slice(0, 2)}
                </div>
              )}
              <span className="font-display text-lg font-extrabold text-slate-900 truncate max-w-[190px]">
                {branding.clinicName}
              </span>
            </div>
            <button
              type="button"
              onClick={() => navigate(`/clinic/${branding.slug}`)}
              className="text-xs font-semibold text-teal-700 hover:underline whitespace-nowrap"
            >
              Public Site
            </button>
          </div>

          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              Sign in to {branding.clinicName}
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              {branding.city} ·{' '}
              <span className="font-mono text-xs text-teal-700">
                #/software/{branding.slug}/login
              </span>
            </p>
          </div>

          {branding.status === 'On Hold' && (
            <div className="px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-900">
              This clinic account is currently on hold. Please contact MediSaaS support to reactivate access.
            </div>
          )}
          {branding.status === 'Banned' && (
            <div className="px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800">
              This clinic account has been suspended. Please contact platform administration.
            </div>
          )}

          <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-4">
            {error && (
              <div className="px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
                {error}
              </div>
            )}

            <FormField label="Email or Username" required>
              <input
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="name@clinic.pk or username"
                className={inputClass}
                autoComplete="username"
              />
            </FormField>

            <FormField label="Password" required>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className={inputClass}
                autoComplete="current-password"
              />
            </FormField>

            <button
              type="submit"
              disabled={submitting}
              className={`${btnPrimary} w-full`}
              style={{ backgroundColor: brandColor }}
            >
              {submitting ? 'Signing in...' : 'Sign In'}
              <ArrowRight className="w-4 h-4" />
            </button>

            <div className="flex items-center justify-between text-xs text-slate-600 pt-1">
              <button
                type="button"
                onClick={() => navigate(`/clinic/${branding.slug}`)}
                className="font-semibold text-teal-700 hover:underline cursor-pointer"
              >
                Open Public Website
              </button>
              <span className="text-slate-400">
                {dataMode === 'api' ? 'Cloudflare D1' : 'Offline demo'}
              </span>
            </div>
          </form>

          {/* One-click demo accounts (shown only for demo clinic shifa-care) */}
          {isDemoClinic && (
            <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900">Quick Demo Login</h3>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                  Demo Only
                </span>
              </div>

              <div className="space-y-1.5">
                {demoRows.map((row) => {
                  const Icon = row.icon;
                  return (
                    <button
                      key={row.key}
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleDemo(row.key)}
                      className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg border border-slate-200 hover:border-teal-500 hover:bg-teal-50/40 disabled:opacity-60 text-left transition-colors cursor-pointer min-h-[46px]"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Icon className="w-4 h-4 text-teal-700 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-semibold text-slate-900 truncate">
                            {row.label}
                            {row.note && (
                              <span className="ml-1.5 text-[10px] font-semibold text-amber-700">
                                ({row.note})
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono truncate">
                            {row.email} / {row.pw}
                          </div>
                        </div>
                      </div>
                      <span className="text-xs font-semibold text-teal-700 whitespace-nowrap">
                        Sign in
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
