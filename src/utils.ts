import { BillingCycle, PlanConfig, PlanTier, UserRole } from './types';

export type PlanSpec = PlanConfig;

export const PLAN_CATALOG: PlanConfig[] = [
  {
    id: 'Starter',
    tier: 'Starter',
    name: 'Starter',
    monthlyPkr: 2999,
    yearlyPkr: null,
    doctorLimit: '1 Doctor',
    staffLimit: 'Up to 3 Staff',
    tagline: 'Essential clinic desk software for solo practitioners.',
    popular: false,
    active: true,
    sortOrder: 1,
    features: [
      '1 Doctor profile & schedule',
      'Patient records & visit history',
      'Token queue & appointments',
      'PKR billing & printable receipts',
      'WhatsApp-ready clinic support',
    ],
  },
  {
    id: 'Growth',
    tier: 'Growth',
    name: 'Growth',
    monthlyPkr: 6999,
    yearlyPkr: null,
    doctorLimit: 'Up to 5 Doctors',
    staffLimit: 'Up to 15 Staff',
    tagline: 'Full clinic software with lab files, reports, and staff roles.',
    popular: true,
    active: true,
    sortOrder: 2,
    features: [
      'Up to 5 Doctors with live queues',
      'Everything in Starter',
      'Digital prescriptions & vitals',
      'Patient lab & scan file uploads',
      'Monthly revenue & doctor reports',
      'Staff roles & admin permissions',
    ],
  },
  {
    id: 'Pro',
    tier: 'Pro',
    name: 'Pro',
    monthlyPkr: 15000,
    yearlyPkr: null,
    doctorLimit: 'Unlimited Doctors',
    staffLimit: 'Unlimited Staff',
    tagline: 'Complete software + External website connect (slug + API key).',
    popular: false,
    active: true,
    sortOrder: 3,
    features: [
      'Everything in Growth (unlimited doctors & staff)',
      'External website connect (slug + API key)',
      'Remote booking & live token status API',
      'Advance payment verification workflow',
      'Custom domain allowlist & priority support',
      'Multi-branch ready architecture',
    ],
  },
];

export function computePlanPrice(
  plan: PlanTier,
  _cycle: BillingCycle = 'monthly',
  plans?: PlanConfig[]
): number {
  const list = plans && plans.length > 0 ? plans : PLAN_CATALOG;
  const spec = list.find((p) => p.id === plan || p.tier === plan) || PLAN_CATALOG[1];
  return spec.monthlyPkr;
}

export function isProPlan(plan: string | undefined | null): boolean {
  return String(plan || '').trim().toLowerCase() === 'pro';
}

export function slugifyClinicName(name: string): string {
  return (
    String(name || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'clinic'
  );
}

export function normalizePhoneDigits(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.startsWith('92') && digits.length >= 12) return '0' + digits.slice(2);
  return digits;
}

export function normalizeClinicStatus(raw: string | undefined | null): 'active' | 'hold' | 'banned' | 'removed' {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'hold' || s === 'suspended') return 'hold';
  if (s === 'banned') return 'banned';
  if (s === 'removed') return 'removed';
  return 'active';
}

export function formatClinicStatusLabel(raw: string | undefined | null): string {
  switch (normalizeClinicStatus(raw)) {
    case 'hold':
      return 'On Hold';
    case 'banned':
      return 'Banned';
    case 'removed':
      return 'Removed';
    default:
      return 'Active';
  }
}

export function getClinicAccessBlockMessage(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const s = normalizeClinicStatus(raw);
  if (s === 'hold') {
    return 'This clinic account is currently on hold. Please contact MediSaaS support to restore access.';
  }
  if (s === 'banned') {
    return 'This clinic account has been banned by the platform administrator. Contact MediSaaS support if you believe this is an error.';
  }
  if (s === 'removed') {
    return 'This clinic account has been removed and can no longer be accessed.';
  }
  return null;
}

export function computeExpiryDate(cycle: BillingCycle, baseIso?: string): string {
  const d = baseIso ? new Date(baseIso) : new Date();
  if (Number.isNaN(d.getTime())) {
    const f = new Date();
    f.setDate(f.getDate() + (cycle === 'yearly' ? 365 : 30));
    return formatKarachiISO(f);
  }
  if (cycle === 'yearly') {
    d.setFullYear(d.getFullYear() + 1);
  } else {
    d.setDate(d.getDate() + 30);
  }
  return formatKarachiISO(d);
}

export function normalizeRole(role: string | undefined | null): UserRole {
  const lower = String(role || '').trim().toLowerCase();
  if (lower === 'platform_admin') return 'platform_admin';
  if (lower === 'super_admin') return 'super_admin';
  if (lower === 'admin') return 'admin';
  if (lower === 'doctor') return 'doctor';
  if (lower === 'receptionist') return 'receptionist';
  if (lower === 'nurse') return 'nurse';
  return 'receptionist';
}

export function formatRoleLabel(role: UserRole | string): string {
  switch (normalizeRole(role)) {
    case 'platform_admin':
      return 'Platform Admin';
    case 'super_admin':
      return 'Super Admin';
    case 'admin':
      return 'Admin';
    case 'doctor':
      return 'Doctor';
    case 'receptionist':
      return 'Receptionist';
    case 'nurse':
      return 'Nurse';
    default:
      return 'Staff';
  }
}

export function isClinicAdminRole(role: UserRole | string): boolean {
  const r = normalizeRole(role);
  return r === 'super_admin' || r === 'admin';
}

export function formatKarachiISO(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function todayISO(): string {
  return formatKarachiISO(new Date());
}

export function offsetDateISO(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return formatKarachiISO(d);
}

export function formatPKTTime(date: Date): string {
  return date.toLocaleTimeString('en-GB', {
    timeZone: 'Asia/Karachi',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

export function formatPKR(amount: number): string {
  const rounded = Math.round(Number.isFinite(amount) ? amount : 0);
  return `PKR ${rounded.toLocaleString('en-PK')}`;
}

export function formatShortDate(isoDate: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.slice(0, 10).split('-');
  if (parts.length !== 3) return isoDate;
  const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDayLabel(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  return date.toLocaleDateString('en-GB', { weekday: 'short' });
}

export function generateId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function generateTempPassword(): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const pick = (chars: string) => chars[Math.floor(Math.random() * chars.length)];
  return `Ms${pick(upper)}${pick(lower)}${pick(lower)}-${pick(digits)}${pick(digits)}${pick(digits)}${pick(upper)}`;
}

export function canAccessRoute(role: UserRole, path: string): boolean {
  const r = normalizeRole(role);
  if (path === '/platform-admin') {
    return r === 'platform_admin';
  }
  if (path === '/staff' || path === '/settings' || path === '/your-plan') {
    return r === 'super_admin' || r === 'admin';
  }
  if (path === '/inbox') {
    return r === 'super_admin' || r === 'admin' || r === 'receptionist' || r === 'doctor';
  }
  if (path === '/reports') {
    return r === 'super_admin' || r === 'admin' || r === 'doctor';
  }
  return true;
}

export function getInitials(name: string): string {
  const cleaned = name.replace(/^Dr\.\s+/i, '').trim();
  const parts = cleaned.split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function parseEmbedVideoUrl(rawUrl: string): { kind: 'embed' | 'direct' | 'none'; src: string } {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return { kind: 'none', src: '' };
  if (trimmed.startsWith('data:video/') || /\.(mp4|webm)(\?|$)/i.test(trimmed)) {
    return { kind: 'direct', src: trimmed };
  }
  try {
    const u = new URL(trimmed);
    if (u.hostname.includes('youtube.com')) {
      const v = u.searchParams.get('v');
      if (v) return { kind: 'embed', src: `https://www.youtube.com/embed/${v}` };
      if (u.pathname.startsWith('/embed/')) return { kind: 'embed', src: trimmed };
      if (u.pathname.startsWith('/shorts/')) {
        const id = u.pathname.split('/')[2];
        if (id) return { kind: 'embed', src: `https://www.youtube.com/embed/${id}` };
      }
    }
    if (u.hostname === 'youtu.be') {
      const id = u.pathname.replace('/', '').trim();
      if (id) return { kind: 'embed', src: `https://www.youtube.com/embed/${id}` };
    }
    if (u.hostname.includes('vimeo.com')) {
      if (u.hostname.includes('player.vimeo.com')) return { kind: 'embed', src: trimmed };
      const id = u.pathname.split('/').filter(Boolean)[0];
      if (id && /^\d+$/.test(id)) return { kind: 'embed', src: `https://player.vimeo.com/video/${id}` };
    }
    if (u.protocol === 'https:' || u.protocol === 'http:') {
      return { kind: 'embed', src: trimmed };
    }
  } catch {
    return { kind: 'none', src: '' };
  }
  return { kind: 'none', src: '' };
}

export function getPasswordStrength(password: string): {
  score: number;
  valid: boolean;
  checks: { label: string; ok: boolean }[];
} {
  const checks = [
    { label: 'At least 8 characters', ok: password.length >= 8 },
    { label: 'One uppercase letter (A–Z)', ok: /[A-Z]/.test(password) },
    { label: 'One lowercase letter (a–z)', ok: /[a-z]/.test(password) },
    { label: 'One number (0–9)', ok: /\d/.test(password) },
  ];
  const score = checks.filter((c) => c.ok).length;
  return { score, valid: score === checks.length, checks };
}

export const DEFAULT_ADVANCE_THRESHOLD = 5000;
export const DEFAULT_ADVANCE_PERCENT = 5;
export const DEFAULT_ADVANCE_PAYMENT_DETAILS = [
  'Bank Transfer: Meezan Bank · Acct 0214-0105992211 (Title: Shifa Care Medical Center)',
  'JazzCash: 0300-4411220 (Imran Qadir)',
  'EasyPaisa: 0345-4411220 (Imran Qadir)',
].join('\n');

export function computeAdvanceAmount(
  totalBill: number,
  threshold = DEFAULT_ADVANCE_THRESHOLD,
  percent = DEFAULT_ADVANCE_PERCENT
): number {
  const cleanTotal = Number.isFinite(Number(totalBill)) ? Math.max(0, Number(totalBill)) : 0;
  const cleanThreshold =
    Number.isFinite(Number(threshold)) && Number(threshold) > 0
      ? Number(threshold)
      : DEFAULT_ADVANCE_THRESHOLD;
  const cleanPercent =
    Number.isFinite(Number(percent)) && Number(percent) > 0
      ? Number(percent)
      : DEFAULT_ADVANCE_PERCENT;
  if (cleanTotal <= cleanThreshold) return 0;
  return Math.max(100, Math.round((cleanTotal * cleanPercent) / 100));
}

