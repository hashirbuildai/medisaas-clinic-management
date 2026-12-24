import React, { useState } from 'react';
import { ShieldCheck, Stethoscope, ClipboardList, ArrowRight } from 'lucide-react';
import { useStore } from '../store';
import { navigate } from '../router';
import { CLINIC_AUTH_IMAGE } from '../seed';
import { FormField, inputClass, btnPrimary } from '../components/UI';
import { BrandMark } from '../components/Layout';
import { UserRole } from '../types';

export const LoginPage: React.FC = () => {
  const { login, demoLogin, state, dataMode } = useStore();
  const [email, setEmail] = useState('admin@medisaas.demo');
  const [password, setPassword] = useState('demo123');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password.trim()) {
      setError('Please enter both email and password.');
      return;
    }
    setSubmitting(true);
    const res = await login(email, password);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || 'Login failed.');
      return;
    }
    navigate('/dashboard');
  };

  const handleDemo = (role: UserRole) => {
    demoLogin(role);
    navigate('/dashboard');
  };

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
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B1526]/95 via-[#0B1526]/65 to-[#0B1526]/35" />
        <div className="relative z-10 flex flex-col justify-between p-10 xl:p-14 text-white w-full">
          <BrandMark />
          <div className="max-w-lg space-y-4">
            <p className="text-sm font-semibold text-teal-300">
              Built for Pakistani Clinics
            </p>
            <h1 className="text-4xl font-bold leading-tight tracking-tight" style={{ textWrap: 'balance' }}>
              Calm, reliable clinic operations from token queue to receipt.
            </h1>
            <p className="text-base text-slate-200 leading-relaxed">
              Manage patient records, prescriptions, daily doctor schedules, PKR billing, and monthly clinic reports in one workspace.
            </p>
            <div className="pt-4 grid grid-cols-3 gap-6 border-t border-white/15 text-sm">
              <div>
                <div className="text-2xl font-bold font-mono tabular-nums">14+</div>
                <div className="text-slate-300 mt-0.5">Demo patients</div>
              </div>
              <div>
                <div className="text-2xl font-bold font-mono tabular-nums">4</div>
                <div className="text-slate-300 mt-0.5">Specialists</div>
              </div>
              <div>
                <div className="text-2xl font-bold font-mono tabular-nums">PKR</div>
                <div className="text-slate-300 mt-0.5">Ready receipts</div>
              </div>
            </div>
          </div>
          <div className="text-xs text-slate-300">
            MediSaaS — Clinic Management · Offline-ready browser demo
          </div>
        </div>
      </div>

      {/* Form Side */}
      <div className="lg:col-span-7 xl:col-span-6 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          <div className="lg:hidden flex items-center gap-2.5 mb-2">
            <div className="w-8 h-8 rounded-lg bg-teal-700 text-white flex items-center justify-center font-bold text-lg">
              +
            </div>
            <span className="font-display text-xl font-extrabold text-slate-900">MediSaaS</span>
          </div>

          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              Sign in to your clinic
            </h2>
            <p className="text-sm text-slate-600 mt-1.5">
              Access {state.settings.clinicName} ·{' '}
              <span className="font-medium text-teal-700">
                {dataMode === 'api' ? 'Cloudflare D1 ready' : 'Offline demo mode'}
              </span>
            </p>
          </div>

          <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            {error && (
              <div className="px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
                {error}
              </div>
            )}

            <FormField label="Email address" required>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@medisaas.demo"
                className={inputClass}
                autoComplete="email"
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

            <button type="submit" disabled={submitting} className={`${btnPrimary} w-full`}>
              {submitting ? 'Signing in...' : 'Sign In'}
              <ArrowRight className="w-4 h-4" />
            </button>

            <div className="text-center text-sm text-slate-600 pt-1">
              New clinic?{' '}
              <a
                href="#/signup"
                className="font-semibold text-teal-700 hover:text-teal-800 hover:underline"
              >
                Create clinic account
              </a>
            </div>
          </form>

          {/* One-click demo accounts */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">Quick Demo Login</h3>
              <span className="text-xs text-slate-500 font-mono">Password: demo123</span>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => handleDemo('Admin')}
                className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg border border-slate-200 hover:border-teal-500 hover:bg-teal-50/40 text-left transition-colors cursor-pointer min-h-[48px]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900">Admin</div>
                    <div className="text-xs text-slate-500 font-mono truncate">admin@medisaas.demo</div>
                  </div>
                </div>
                <span className="text-xs font-semibold text-teal-700 whitespace-nowrap">Sign in</span>
              </button>

              <button
                type="button"
                onClick={() => handleDemo('Doctor')}
                className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg border border-slate-200 hover:border-teal-500 hover:bg-teal-50/40 text-left transition-colors cursor-pointer min-h-[48px]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Stethoscope className="w-4 h-4 text-teal-700 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900">Doctor (Dr. Tariq Khan)</div>
                    <div className="text-xs text-slate-500 font-mono truncate">doctor@medisaas.demo</div>
                  </div>
                </div>
                <span className="text-xs font-semibold text-teal-700 whitespace-nowrap">Sign in</span>
              </button>

              <button
                type="button"
                onClick={() => handleDemo('Receptionist')}
                className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg border border-slate-200 hover:border-teal-500 hover:bg-teal-50/40 text-left transition-colors cursor-pointer min-h-[48px]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <ClipboardList className="w-4 h-4 text-teal-700 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900">Receptionist</div>
                    <div className="text-xs text-slate-500 font-mono truncate">reception@medisaas.demo</div>
                  </div>
                </div>
                <span className="text-xs font-semibold text-teal-700 whitespace-nowrap">Sign in</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
