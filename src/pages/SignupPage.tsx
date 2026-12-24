import React, { useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { useStore } from '../store';
import { navigate } from '../router';
import { CLINIC_AUTH_IMAGE } from '../seed';
import { FormField, inputClass, btnPrimary } from '../components/UI';
import { BrandMark } from '../components/Layout';
import { PlanTier } from '../types';

const PLANS: { id: PlanTier; price: string; summary: string }[] = [
  { id: 'Starter', price: 'PKR 4,900/mo', summary: 'Up to 2 doctors & 1 branch' },
  { id: 'Growth', price: 'PKR 9,900/mo', summary: 'Up to 8 doctors & reports' },
  { id: 'Pro', price: 'PKR 18,500/mo', summary: 'Unlimited doctors & staff roles' },
];

export const SignupPage: React.FC = () => {
  const { signup } = useStore();
  const [clinicName, setClinicName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('Lahore');
  const [password, setPassword] = useState('');
  const [plan, setPlan] = useState<PlanTier>('Growth');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!clinicName.trim() || !ownerName.trim() || !email.trim() || !phone.trim() || !city.trim()) {
      setError('Please fill in all required clinic details.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    const res = await signup({ clinicName, ownerName, email, phone, city, password, plan });
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || 'Could not create account.');
      return;
    }
    navigate('/dashboard');
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-[#F4F7F9]">
      <div className="hidden lg:flex lg:col-span-5 relative overflow-hidden bg-[#0B1526]">
        <img
          src={CLINIC_AUTH_IMAGE}
          alt="Modern outpatient clinic reception"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B1526]/95 via-[#0B1526]/70 to-[#0B1526]/40" />
        <div className="relative z-10 flex flex-col justify-between p-10 xl:p-12 text-white w-full">
          <BrandMark />
          <div className="space-y-4">
            <p className="text-sm font-semibold text-teal-300">Setup in under 2 minutes</p>
            <h1 className="text-3xl font-bold leading-tight tracking-tight">
              Launch your clinic workspace with sample Pakistani records.
            </h1>
            <ul className="space-y-2.5 text-sm text-slate-200 pt-2">
              <li className="flex items-center gap-2.5">
                <Check className="w-4 h-4 text-teal-400 shrink-0" />
                Auto token numbers per doctor per day
              </li>
              <li className="flex items-center gap-2.5">
                <Check className="w-4 h-4 text-teal-400 shrink-0" />
                Printable PKR receipts & prescription history
              </li>
              <li className="flex items-center gap-2.5">
                <Check className="w-4 h-4 text-teal-400 shrink-0" />
                Role access for Admin, Doctor & Receptionist
              </li>
            </ul>
          </div>
          <div className="text-xs text-slate-300">All demo data stays safely in your browser storage.</div>
        </div>
      </div>

      <div className="lg:col-span-7 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-xl space-y-6">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              Create your clinic account
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Register your clinic name, city, and preferred plan.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            {error && (
              <div className="px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
                {error}
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-4">
              <FormField label="Clinic name" required>
                <input
                  type="text"
                  value={clinicName}
                  onChange={(e) => setClinicName(e.target.value)}
                  placeholder="e.g. Al-Noor Family Clinic"
                  className={inputClass}
                />
              </FormField>
              <FormField label="Owner name" required>
                <input
                  type="text"
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="e.g. Dr. Salman Ahmed"
                  className={inputClass}
                />
              </FormField>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <FormField label="Email" required>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="owner@clinic.pk"
                  className={inputClass}
                />
              </FormField>
              <FormField label="Phone" required>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0300-1234567"
                  className={inputClass}
                />
              </FormField>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <FormField label="City" required>
                <select value={city} onChange={(e) => setCity(e.target.value)} className={inputClass}>
                  <option value="Lahore">Lahore</option>
                  <option value="Karachi">Karachi</option>
                  <option value="Islamabad">Islamabad</option>
                  <option value="Rawalpindi">Rawalpindi</option>
                  <option value="Faisalabad">Faisalabad</option>
                  <option value="Multan">Multan</option>
                  <option value="Peshawar">Peshawar</option>
                  <option value="Quetta">Quetta</option>
                </select>
              </FormField>
              <FormField label="Password" required>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className={inputClass}
                />
              </FormField>
            </div>

            <div className="space-y-2 pt-1">
              <label className="block text-sm font-medium text-slate-700">
                Select plan <span className="text-rose-600">*</span>
              </label>
              <div className="grid sm:grid-cols-3 gap-2.5">
                {PLANS.map((p) => {
                  const selected = plan === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPlan(p.id)}
                      className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                        selected
                          ? 'border-teal-600 bg-teal-50/70'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div className="text-sm font-bold text-slate-900">{p.id}</div>
                      <div className="text-xs font-mono font-semibold text-teal-700 mt-0.5">
                        {p.price}
                      </div>
                      <div className="text-xs text-slate-500 mt-1">{p.summary}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <button type="submit" disabled={submitting} className={`${btnPrimary} w-full mt-2`}>
              {submitting ? 'Creating account...' : 'Create Clinic Account'}
              <ArrowRight className="w-4 h-4" />
            </button>

            <div className="text-center text-sm text-slate-600 pt-1">
              Already registered?{' '}
              <a
                href="#/login"
                className="font-semibold text-teal-700 hover:text-teal-800 hover:underline"
              >
                Sign in
              </a>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
