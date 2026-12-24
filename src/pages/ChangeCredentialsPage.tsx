import React, { useState } from 'react';
import { Lock, CheckCircle2, PlayCircle, ArrowRight, Check } from 'lucide-react';
import { useStore } from '../store';
import { getPasswordStrength } from '../utils';
import { navigate } from '../router';
import { FormField, btnPrimary, btnSecondary, inputClass } from '../components/UI';

export const ChangeCredentialsPage: React.FC<{ onOpenGuidance: () => void }> = ({
  onOpenGuidance,
}) => {
  const { state, changeCredentials, markGuidanceSeen } = useStore();
  const user = state.currentUser;

  const [username, setUsername] = useState(user?.username || '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const strength = getPasswordStrength(password);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (username.trim().length < 4) {
      setError('Username must be at least 4 characters.');
      return;
    }
    if (!strength.valid) {
      setError('Please meet all password strength requirements below.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    const res = await changeCredentials({ username, password, confirmPassword });
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || 'Could not update credentials.');
      return;
    }
    setDone(true);
  };

  if (done) {
    return (
      <div className="min-h-screen bg-[#F4F7F9] flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 p-6 sm:p-10 text-center space-y-5 shadow-sm">
          <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-9 h-9" />
          </div>
          <div className="space-y-2">
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
              Account Secured!
            </h1>
            <p className="text-sm sm:text-base text-slate-600">
              Your private username and strong password are saved. Would you like to watch the quick Guidance Video before opening your dashboard?
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                void markGuidanceSeen();
                onOpenGuidance();
                navigate('/dashboard');
              }}
              className={`${btnPrimary} flex-1 min-h-[48px]`}
            >
              <PlayCircle className="w-4 h-4" />
              Watch Guidance Video
            </button>
            <button
              type="button"
              onClick={() => {
                void markGuidanceSeen();
                navigate('/dashboard');
              }}
              className={`${btnSecondary} flex-1 min-h-[48px]`}
            >
              Skip for now
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0B1526] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md space-y-5">
        <div className="text-center text-white space-y-2">
          <div className="w-12 h-12 rounded-xl bg-teal-600 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="font-display text-2xl font-extrabold">Set Your Private Login</h1>
          <p className="text-sm text-slate-300">
            First-time login requires replacing your temporary password before entering{' '}
            <strong>{state.settings.clinicName}</strong>.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="bg-white rounded-2xl p-6 space-y-4 shadow-2xl">
          {error && (
            <div className="px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
              {error}
            </div>
          )}

          <FormField label="New Username" required>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. dr.imran.shifa"
              className={`${inputClass} font-mono`}
              autoComplete="username"
            />
          </FormField>

          <FormField label="New Strong Password" required>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter strong password"
              className={inputClass}
              autoComplete="new-password"
            />
          </FormField>

          <div className="bg-slate-50 rounded-lg p-3 border border-slate-200 space-y-1.5">
            {strength.checks.map((c) => (
              <div
                key={c.label}
                className={`flex items-center gap-2 text-xs font-medium ${
                  c.ok ? 'text-emerald-700' : 'text-slate-500'
                }`}
              >
                <Check className={`w-3.5 h-3.5 ${c.ok ? 'opacity-100' : 'opacity-30'}`} />
                <span>{c.label}</span>
              </div>
            ))}
          </div>

          <FormField label="Confirm New Password" required>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repeat new password"
              className={inputClass}
              autoComplete="new-password"
            />
          </FormField>

          <button type="submit" disabled={submitting} className={`${btnPrimary} w-full min-h-[48px]`}>
            {submitting ? 'Saving...' : 'Update Username & Password'}
          </button>
        </form>
      </div>
    </div>
  );
};
