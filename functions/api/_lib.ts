import { Env, SessionData, UserRole } from './_types';

export const SESSION_COOKIE = 'medisaas_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days
const PBKDF2_ITERATIONS = 100000;

export function json(data: unknown, status = 200, extraHeaders?: Record<string, string>): Response {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...(extraHeaders || {}),
  };
  return new Response(JSON.stringify(data), { status, headers });
}

export function errorJson(message: string, status = 400): Response {
  return json({ error: message }, status);
}

export function makeId(prefix: string): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}_${Date.now().toString(36)}_${hex}`;
}

export function todayISO(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function dateISOInKarachi(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim();
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export async function sha256Hex(value: string): Promise<string> {
  const data = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return bytesToHex(new Uint8Array(digest));
}

export function generateClinicApiKey(): { plainKey: string; prefix: string } {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  const secret = bytesToHex(bytes);
  const plainKey = `msk_live_${secret}`;
  return { plainKey, prefix: plainKey.slice(0, 15) + '…' + plainKey.slice(-4) };
}

export async function verifyApiKeyHash(plainKey: string, storedHash: string | null | undefined): Promise<boolean> {
  if (!plainKey || !storedHash) return false;
  const computed = await sha256Hex(plainKey.trim());
  const a = new TextEncoder().encode(computed);
  const b = new TextEncoder().encode(storedHash.trim());
  return timingSafeEqual(a, b);
}

export async function hashPassword(password: string): Promise<string> {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  const hashBytes = new Uint8Array(derivedBits);
  return `pbkdf2$${PBKDF2_ITERATIONS}$${bytesToHex(salt)}$${bytesToHex(hashBytes)}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  if (!password || !storedHash || typeof storedHash !== 'string') return false;
  const parts = storedHash.split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2') return false;
  const iterations = Number(parts[1]);
  if (!Number.isFinite(iterations) || iterations < 10000 || iterations > 500000) return false;
  const saltHex = parts[2].trim();
  const expectedHex = parts[3].trim();
  if (!/^[0-9a-fA-F]+$/.test(saltHex) || saltHex.length % 2 !== 0) return false;
  if (!/^[0-9a-fA-F]+$/.test(expectedHex) || expectedHex.length === 0 || expectedHex.length % 2 !== 0) {
    return false;
  }
  try {
    const salt = hexToBytes(saltHex);
    const expected = hexToBytes(expectedHex);
    const enc = new TextEncoder();
    const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, [
      'deriveBits',
    ]);
    const derivedBits = await crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: salt as BufferSource,
        iterations,
        hash: 'SHA-256',
      },
      keyMaterial,
      expected.length * 8
    );
    const actual = new Uint8Array(derivedBits);
    return timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

export function getCookie(request: Request, name: string): string | null {
  const cookieHeader = request.headers.get('Cookie');
  if (!cookieHeader) return null;
  const cookies = cookieHeader.split(';');
  for (const part of cookies) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

export function buildSessionCookie(token: string, request: Request, maxAge = SESSION_TTL_SECONDS): string {
  const url = new URL(request.url);
  const secureFlag = url.protocol === 'https:' ? '; Secure' : '';
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secureFlag}`;
}

export async function createSession(env: Env, session: SessionData): Promise<string> {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  const token = bytesToHex(bytes);
  await env.SESSIONS.put(`session:${token}`, JSON.stringify(session), {
    expirationTtl: SESSION_TTL_SECONDS,
  });
  return token;
}

export async function destroySession(env: Env, request: Request): Promise<void> {
  const token = getCookie(request, SESSION_COOKIE);
  if (!token) return;
  await env.SESSIONS.delete(`session:${token}`);
}

export function verifySameOrigin(request: Request): boolean {
  const method = request.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;
  const origin = request.headers.get('Origin');
  if (!origin) {
    // Allow non-browser or same-origin requests with explicit custom header
    return request.headers.get('X-Requested-With') === 'MediSaaS';
  }
  try {
    const originHost = new URL(origin).host;
    const reqHost = request.headers.get('X-Forwarded-Host') || new URL(request.url).host;
    return originHost === reqHost;
  } catch {
    return false;
  }
}

export function normalizeRole(role: string): UserRole {
  const lower = String(role || '').trim().toLowerCase();
  if (lower === 'platform_admin') return 'platform_admin';
  if (lower === 'super_admin') return 'super_admin';
  if (lower === 'admin') return 'admin';
  if (lower === 'doctor') return 'doctor';
  if (lower === 'receptionist') return 'receptionist';
  if (lower === 'nurse') return 'nurse';
  return 'receptionist';
}

export function roleAllowed(userRole: string, allowedRoles?: UserRole[]): boolean {
  if (!allowedRoles || allowedRoles.length === 0) return true;
  const normalizedUser = normalizeRole(userRole);
  if (normalizedUser === 'platform_admin') {
    return allowedRoles.some((r) => normalizeRole(r) === 'platform_admin');
  }
  const expandedAllowed = new Set(allowedRoles.map((r) => normalizeRole(r)));
  if (expandedAllowed.has(normalizedUser)) return true;
  // super_admin inherits all clinic admin permissions
  if (normalizedUser === 'super_admin' && expandedAllowed.has('admin')) return true;
  return false;
}

export async function updateSession(env: Env, request: Request, patch: Partial<SessionData>): Promise<void> {
  const token = getCookie(request, SESSION_COOKIE);
  if (!token) return;
  const raw = await env.SESSIONS.get(`session:${token}`);
  if (!raw) return;
  try {
    const current = JSON.parse(raw) as SessionData;
    const next: SessionData = { ...current, ...patch };
    await env.SESSIONS.put(`session:${token}`, JSON.stringify(next), {
      expirationTtl: SESSION_TTL_SECONDS,
    });
  } catch {
    // ignore corrupt session
  }
}

export async function requireAuth(
  request: Request,
  env: Env,
  allowedRoles?: UserRole[]
): Promise<{ session: SessionData } | { response: Response }> {
  if (!verifySameOrigin(request)) {
    return { response: errorJson('Cross-origin request blocked.', 403) };
  }
  const token = getCookie(request, SESSION_COOKIE);
  if (!token) {
    return { response: errorJson('Please sign in to continue.', 401) };
  }
  const raw = await env.SESSIONS.get(`session:${token}`);
  if (!raw) {
    return { response: errorJson('Session expired. Please sign in again.', 401) };
  }
  let session: SessionData;
  try {
    session = JSON.parse(raw) as SessionData;
  } catch {
    return { response: errorJson('Invalid session. Please sign in again.', 401) };
  }
  session.role = normalizeRole(session.role);
  if (!roleAllowed(session.role, allowedRoles)) {
    return { response: errorJson('You do not have permission for this action.', 403) };
  }
  // Enforce clinic Hold / Ban / Remove immediately even for existing sessions
  if (session.role !== 'platform_admin' && session.clinicId) {
    try {
      const clinic = await env.DB.prepare('SELECT status FROM clinics WHERE id = ?')
        .bind(session.clinicId)
        .first<{ status: string }>();
      const blockMsg = getClinicAccessBlockMessage(clinic?.status);
      if (blockMsg) {
        await destroySession(env, request);
        return { response: errorJson(blockMsg, 403) };
      }
    } catch {
      // Allow graceful fail-closed only if explicitly blocked
    }
  }
  return { session };
}

export type ClinicStatusValue = 'active' | 'hold' | 'banned' | 'removed';

export function normalizeClinicStatus(raw: string | null | undefined): ClinicStatusValue {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'hold' || s === 'suspended') return 'hold';
  if (s === 'banned') return 'banned';
  if (s === 'removed') return 'removed';
  return 'active';
}

export function getClinicAccessBlockMessage(rawStatus: string | null | undefined): string | null {
  if (!rawStatus) return null;
  const status = normalizeClinicStatus(rawStatus);
  if (status === 'hold') {
    return 'This clinic account is currently on hold. Please contact MediSaaS support to restore access.';
  }
  if (status === 'banned') {
    return 'This clinic account has been banned by the platform administrator. Contact MediSaaS support if you believe this is an error.';
  }
  if (status === 'removed') {
    return 'This clinic account has been removed and can no longer be accessed.';
  }
  return null;
}

export function computeExpiryDate(billingCycle: string, baseIso?: string): string {
  const d = baseIso ? new Date(baseIso) : new Date();
  if (Number.isNaN(d.getTime())) {
    const fallback = new Date();
    fallback.setDate(fallback.getDate() + (billingCycle === 'yearly' ? 365 : 30));
    return dateISOInKarachi(fallback);
  }
  if (billingCycle === 'yearly') {
    d.setFullYear(d.getFullYear() + 1);
  } else {
    d.setDate(d.getDate() + 30);
  }
  return dateISOInKarachi(d);
}

export function isValidIsoDate(raw: unknown): boolean {
  return typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.trim());
}

export function isValidVideoUrl(raw: string): boolean {
  if (!raw) return true;
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

export function sanitizeFilename(raw: string): string {
  const base = raw.replace(/[/\\]/g, '').replace(/[^a-zA-Z0-9._-]/g, '_');
  const trimmed = base.replace(/^_+/, '').slice(0, 120);
  return trimmed || 'document';
}

export function safeHeaderFilename(raw: string): string {
  return raw.replace(/[/\\"'\r\n]/g, '_').slice(0, 120) || 'document';
}

export interface DbPlanDto {
  id: 'Starter' | 'Growth' | 'Pro';
  tier: 'Starter' | 'Growth' | 'Pro';
  name: string;
  monthlyPkr: number;
  yearlyPkr: number | null;
  tagline: string;
  doctorLimit: string;
  staffLimit: string;
  features: string[];
  popular: boolean;
  active: boolean;
  sortOrder: number;
}

export const DEFAULT_PLANS: DbPlanDto[] = [
  {
    id: 'Starter',
    tier: 'Starter',
    name: 'Starter',
    monthlyPkr: 2999,
    yearlyPkr: null,
    tagline: 'Essential clinic desk software for solo practitioners.',
    doctorLimit: '1 Doctor',
    staffLimit: 'Up to 3 Staff',
    features: [
      '1 Doctor profile & schedule',
      'Patient records & visit history',
      'Token queue & appointments',
      'PKR billing & printable receipts',
      'WhatsApp-ready clinic support',
    ],
    popular: false,
    active: true,
    sortOrder: 1,
  },
  {
    id: 'Growth',
    tier: 'Growth',
    name: 'Growth',
    monthlyPkr: 6999,
    yearlyPkr: null,
    tagline: 'Full clinic software with lab files, reports, and staff roles.',
    doctorLimit: 'Up to 5 Doctors',
    staffLimit: 'Up to 15 Staff',
    features: [
      'Up to 5 Doctors with live queues',
      'Everything in Starter',
      'Digital prescriptions & vitals',
      'Patient lab & scan file uploads',
      'Monthly revenue & doctor reports',
      'Staff roles & admin permissions',
    ],
    popular: true,
    active: true,
    sortOrder: 2,
  },
  {
    id: 'Pro',
    tier: 'Pro',
    name: 'Pro',
    monthlyPkr: 15000,
    yearlyPkr: null,
    tagline: 'Complete software + External website connect (slug + API key).',
    doctorLimit: 'Unlimited Doctors',
    staffLimit: 'Unlimited Staff',
    features: [
      'Everything in Growth (unlimited doctors & staff)',
      'External website connect (slug + API key)',
      'Remote booking & live token status API',
      '5% advance payment verification workflow',
      'Allowed-domain CORS & priority support',
      'Multi-branch ready architecture',
    ],
    popular: false,
    active: true,
    sortOrder: 3,
  },
];

export function computePlanPrice(plan: string, _cycle = 'monthly'): number {
  if (plan === 'Starter') return 2999;
  if (plan === 'Pro') return 15000;
  return 6999;
}

export async function getPlanPriceFromDb(env: Env, plan: string, _cycle = 'monthly'): Promise<number> {
  try {
    const row = await env.DB.prepare(
      'SELECT monthly_pkr FROM plans WHERE id = ? LIMIT 1'
    )
      .bind(plan)
      .first<{ monthly_pkr: number }>();
    if (row && Number.isFinite(Number(row.monthly_pkr)) && Number(row.monthly_pkr) > 0) {
      return Math.round(Number(row.monthly_pkr));
    }
  } catch {
    // Fall back to defaults if plans table is not yet migrated
  }
  return computePlanPrice(plan, 'monthly');
}

export async function storeBinary(
  env: Env,
  baseKey: string,
  buffer: ArrayBuffer,
  contentType: string,
  fileName: string
): Promise<{ storedKey: string; backend: 'kv' | 'r2' } | null> {
  if (env.FILES_KV) {
    await env.FILES_KV.put(baseKey, buffer, {
      metadata: { contentType, fileName, size: buffer.byteLength },
    });
    return { storedKey: `kv:${baseKey}`, backend: 'kv' };
  }
  if (env.FILES) {
    await env.FILES.put(baseKey, buffer, {
      httpMetadata: {
        contentType,
        contentDisposition: `inline; filename="${safeHeaderFilename(fileName)}"`,
      },
    });
    return { storedKey: baseKey, backend: 'r2' };
  }
  return null;
}

export async function readBinary(
  env: Env,
  storedKey: string
): Promise<{ body: ArrayBuffer | ReadableStream<Uint8Array>; size?: number } | null> {
  const isKvKey = storedKey.startsWith('kv:');
  const key = isKvKey ? storedKey.slice(3) : storedKey;
  if (env.FILES_KV && (isKvKey || !env.FILES)) {
    const buffer = await env.FILES_KV.get(key, 'arrayBuffer');
    if (!buffer) return null;
    return { body: buffer, size: buffer.byteLength };
  }
  if (env.FILES) {
    const obj = await env.FILES.get(key);
    if (!obj) return null;
    return { body: obj.body, size: obj.size };
  }
  return null;
}

export async function deleteBinary(env: Env, storedKey: string): Promise<void> {
  if (!storedKey) return;
  const isKvKey = storedKey.startsWith('kv:');
  const key = isKvKey ? storedKey.slice(3) : storedKey;
  try {
    if (env.FILES_KV && (isKvKey || !env.FILES)) {
      await env.FILES_KV.delete(key);
    } else if (env.FILES) {
      await env.FILES.delete(key);
    }
  } catch {
    // ignore missing binary
  }
}

export function isValidHexColor(raw: unknown): boolean {
  return typeof raw === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.trim());
}

export function isValidLogoDataUrl(raw: string): boolean {
  return (
    raw === '' ||
    (/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(raw) && raw.length <= 2_800_000)
  );
}

export function isValidPublicImageUrl(raw: string): boolean {
  const s = (raw || '').trim();
  if (!s) return true;
  if (/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(s) && s.length <= 3_500_000) {
    return true;
  }
  if (s.startsWith('/src/assets/') || s.startsWith('/api/public/media/')) {
    return !s.includes('..');
  }
  try {
    const u = new URL(s);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

export function slugifyClinicName(name: string): string {
  const cleaned = String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return cleaned || 'clinic';
}

export async function ensureUniqueClinicSlug(
  env: Env,
  desired: string,
  excludeClinicId?: string
): Promise<string> {
  const base = slugifyClinicName(desired);
  let candidate = base;
  for (let i = 0; i < 20; i++) {
    const row = excludeClinicId
      ? await env.DB.prepare('SELECT id FROM clinics WHERE lower(slug) = ? AND id != ? LIMIT 1')
          .bind(candidate, excludeClinicId)
          .first()
      : await env.DB.prepare('SELECT id FROM clinics WHERE lower(slug) = ? LIMIT 1')
          .bind(candidate)
          .first();
    if (!row) return candidate;
    candidate = `${base}-${i + 2}`;
  }
  return `${base}-${Date.now().toString(36).slice(-4)}`;
}

export function normalizePhoneDigits(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.startsWith('92') && digits.length >= 12) return '0' + digits.slice(2);
  return digits;
}

export function isValidPhone(raw: string): boolean {
  const digits = normalizePhoneDigits(raw);
  return digits.length >= 10 && digits.length <= 13;
}

export function parseAllowedOrigins(raw: string | null | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(/[\s,;]+/)
    .map((s) => s.trim().toLowerCase().replace(/\/+$/, ''))
    .filter(Boolean);
}

export function isOriginAllowed(origin: string | null, allowedCsv: string | null | undefined): boolean {
  const allowed = parseAllowedOrigins(allowedCsv);
  if (allowed.length === 0) return true;
  if (!origin) return true;
  const cleanOrigin = origin.trim().toLowerCase().replace(/\/+$/, '');
  let originHost = cleanOrigin;
  try {
    originHost = new URL(cleanOrigin).host.toLowerCase();
  } catch {
    // keep raw string
  }
  return allowed.some((entry) => {
    if (entry === '*') return true;
    const normalized = entry.replace(/^https?:\/\//, '');
    return cleanOrigin === entry || originHost === normalized || originHost.endsWith(`.${normalized}`);
  });
}

export const DEMO_CLINIC_ID = 'clinic_demo_1';
export const DEMO_CLINIC_SLUG = 'shifa-care';
export const DEMO_PUBLIC_API_KEY = 'msk_demo_shifa_care_public_2026';
export const DEMO_PUBLIC_API_KEY_HASH =
  'cf46eb2a3a6720be58dacba5e7efb75918ae230c8887346da141544d0cb8ff16';
export const DEMO_PUBLIC_API_KEY_PREFIX = 'msk_demo_shifa_…2026';

export async function validatePublicApiAccess(
  request: Request,
  env: Env,
  clinic: {
    id: string;
    slug?: string | null;
    api_key_hash?: string | null;
    allowed_origins?: string | null;
  },
  bucketPrefix: string
): Promise<{ ok: true; viaApiKey: boolean } | { ok: false; response: Response }> {
  const providedKey = (request.headers.get('X-Api-Key') || '').trim();
  const origin = request.headers.get('Origin');
  const referer = request.headers.get('Referer') || '';
  const secFetchSite = (request.headers.get('Sec-Fetch-Site') || '').toLowerCase();

  let reqHost = '';
  let originHost = '';
  let refererHost = '';
  try {
    reqHost = (request.headers.get('X-Forwarded-Host') || new URL(request.url).host).toLowerCase();
  } catch {
    reqHost = '';
  }
  if (origin) {
    try {
      originHost = new URL(origin).host.toLowerCase();
    } catch {
      originHost = '';
    }
  }
  if (referer) {
    try {
      refererHost = new URL(referer).host.toLowerCase();
    } catch {
      refererHost = '';
    }
  }

  const isSameOrigin = Boolean(
    reqHost &&
      ((originHost && originHost === reqHost) ||
        (!origin && (secFetchSite === 'same-origin' || refererHost === reqHost)))
  );
  const isDemoClinic =
    clinic.id === DEMO_CLINIC_ID ||
    String(clinic.slug || '').toLowerCase() === DEMO_CLINIC_SLUG;
  const isKnownDemoOrigin = Boolean(
    origin &&
      /^https?:\/\/(shifa-care-clinic\.pages\.dev|([a-z0-9-]+\.)?shifacare\.pk)(:\d+)?$/i.test(
        origin.trim()
      )
  );

  if (providedKey) {
    const validDbHash = await verifyApiKeyHash(providedKey, clinic.api_key_hash);
    const validDemoFallback =
      isDemoClinic && !clinic.api_key_hash && providedKey === DEMO_PUBLIC_API_KEY;
    if (!validDbHash && !validDemoFallback) {
      return {
        ok: false,
        response: publicJson(
          {
            error:
              'Invalid or revoked API key. Ask MediSaaS platform admin for a valid X-Api-Key.',
          },
          request,
          401
        ),
      };
    }
    if (!isSameOrigin && !isOriginAllowed(origin, clinic.allowed_origins)) {
      return {
        ok: false,
        response: publicJson(
          { error: 'This domain is not authorized in clinic Allowed Origins.' },
          request,
          403
        ),
      };
    }
    const keyTag = (await sha256Hex(providedKey)).slice(0, 12);
    const allowed = await checkPublicRateLimit(env, `${bucketPrefix}:key:${keyTag}`, 120, 60);
    if (!allowed) {
      return {
        ok: false,
        response: publicJson({ error: 'API rate limit exceeded. Please retry shortly.' }, request, 429),
      };
    }
    return { ok: true, viaApiKey: true };
  }

  // Exception: keep connected demo clinic (shifa-care) working on same-origin preview and demo site
  if (isDemoClinic && (isSameOrigin || isKnownDemoOrigin)) {
    const ip = request.headers.get('CF-Connecting-IP') || 'demo';
    const allowed = await checkPublicRateLimit(env, `${bucketPrefix}:demo:${ip}`, 120, 60);
    if (!allowed) {
      return {
        ok: false,
        response: publicJson({ error: 'API rate limit exceeded. Please retry shortly.' }, request, 429),
      };
    }
    return { ok: true, viaApiKey: false };
  }

  return {
    ok: false,
    response: publicJson(
      {
        error:
          'API key required. External website requests must send a valid X-Api-Key header and clinic slug generated by MediSaaS Platform Admin.',
      },
      request,
      401
    ),
  };
}

export function publicCorsHeaders(request: Request, allowedOriginOverride?: string): Record<string, string> {
  const origin = allowedOriginOverride || request.headers.get('Origin') || '*';
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Requested-With, X-Api-Key',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

export function publicJson(
  data: unknown,
  request: Request,
  status = 200,
  allowedOriginOverride?: string
): Response {
  return json(data, status, publicCorsHeaders(request, allowedOriginOverride));
}

export function publicOptions(request: Request): Response {
  return new Response(null, { status: 204, headers: publicCorsHeaders(request) });
}

export async function checkPublicRateLimit(
  env: Env,
  bucketKey: string,
  maxRequests: number,
  windowSeconds: number
): Promise<boolean> {
  if (!env.SESSIONS) return true;
  try {
    const nowWindow = Math.floor(Date.now() / 1000 / windowSeconds);
    const key = `rl:${bucketKey}:${nowWindow}`;
    const raw = await env.SESSIONS.get(key);
    const count = raw ? Number(raw) : 0;
    if (count >= maxRequests) return false;
    await env.SESSIONS.put(key, String(count + 1), {
      expirationTtl: Math.max(60, windowSeconds * 2),
    });
    return true;
  } catch {
    return true;
  }
}

export function isSafeHttpUrl(raw: string): boolean {
  const s = (raw || '').trim();
  if (!s) return true;
  try {
    const u = new URL(s);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isProPlan(plan: string | undefined | null): boolean {
  return String(plan || '').trim().toLowerCase() === 'pro';
}

export async function parseJsonBody<T = Record<string, unknown>>(request: Request): Promise<T | null> {
  try {
    return (await request.json()) as T;
  } catch {
    return null;
  }
}

export function cleanStr(val: unknown, maxLen = 300): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

export function parseJsonArray(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.filter((v): v is string => typeof v === 'string');
  if (typeof raw !== 'string') return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

export function parseJsonObjectArray<T>(raw: unknown): T[] {
  if (Array.isArray(raw)) return raw as T[];
  if (typeof raw !== 'string') return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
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
  const cleanThreshold = Number.isFinite(Number(threshold)) && Number(threshold) > 0 ? Number(threshold) : DEFAULT_ADVANCE_THRESHOLD;
  const cleanPercent = Number.isFinite(Number(percent)) && Number(percent) > 0 ? Number(percent) : DEFAULT_ADVANCE_PERCENT;
  if (cleanTotal <= cleanThreshold) return 0;
  return Math.max(100, Math.round((cleanTotal * cleanPercent) / 100));
}

export function buildDemoAdvanceSvg(params: {
  method: string;
  amount: number;
  txnId: string;
  patientName: string;
  date: string;
}): string {
  const esc = (s: string) =>
    String(s || '').replace(/[<>&"']/g, (c) =>
      ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' }[c] || c)
    );
  return `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="340" viewBox="0 0 520 340">
  <rect width="520" height="340" fill="#F8FAFC" rx="16"/>
  <rect x="20" y="20" width="480" height="300" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="2" rx="14"/>
  <rect x="20" y="20" width="480" height="58" fill="#0F766E" rx="14"/>
  <text x="44" y="55" font-family="system-ui,sans-serif" font-size="18" font-weight="700" fill="#FFFFFF">${esc(params.method)} Transfer Receipt (Demo)</text>
  <text x="44" y="114" font-family="system-ui,sans-serif" font-size="14" fill="#64748B">Advance Paid</text>
  <text x="44" y="148" font-family="system-ui,sans-serif" font-size="30" font-weight="800" fill="#0F172A">Rs ${Math.round(params.amount).toLocaleString('en-PK')}</text>
  <line x1="44" y1="170" x2="476" y2="170" stroke="#E2E8F0" stroke-width="1.5"/>
  <text x="44" y="204" font-family="system-ui,sans-serif" font-size="13" fill="#64748B">Transaction ID</text>
  <text x="200" y="204" font-family="monospace" font-size="14" font-weight="700" fill="#0F172A">${esc(params.txnId)}</text>
  <text x="44" y="238" font-family="system-ui,sans-serif" font-size="13" fill="#64748B">Patient</text>
  <text x="200" y="238" font-family="system-ui,sans-serif" font-size="14" font-weight="600" fill="#0F172A">${esc(params.patientName)}</text>
  <text x="44" y="272" font-family="system-ui,sans-serif" font-size="13" fill="#64748B">Date</text>
  <text x="200" y="272" font-family="system-ui,sans-serif" font-size="14" fill="#0F172A">${esc(params.date)}</text>
</svg>`;
}

export type NotificationAudience =
  | 'all_staff'
  | 'admins'
  | 'front_desk'
  | 'doctors'
  | 'receptionists'
  | 'specific_user';

export interface NotificationCreateInput {
  clinicId: string;
  title: string;
  message: string;
  type?: string;
  priority?: 'Normal' | 'High' | 'Urgent';
  link?: string;
  audienceType?: NotificationAudience;
  targetUserId?: string | null;
  targetRole?: string | null;
  createdByUserId?: string | null;
  createdByName?: string;
}

export function prepareNotificationStatement(env: Env, input: NotificationCreateInput) {
  const id = makeId('notif');
  const title = cleanStr(input.title, 140);
  const message = cleanStr(input.message, 500);
  const type = cleanStr(input.type || 'general', 60) || 'general';
  const priority =
    input.priority === 'Urgent' || input.priority === 'High' ? input.priority : 'Normal';
  const link = cleanStr(input.link || '', 240);
  const audienceType: NotificationAudience = input.audienceType || 'all_staff';
  const targetUserId = input.targetUserId ? cleanStr(input.targetUserId, 80) : null;
  const targetRole = input.targetRole ? cleanStr(input.targetRole, 40) : null;
  const createdByUserId = input.createdByUserId ? cleanStr(input.createdByUserId, 80) : null;
  const createdByName = cleanStr(input.createdByName || 'System', 100) || 'System';

  return {
    id,
    stmt: env.DB.prepare(
      `INSERT INTO notifications (
         id, clinic_id, title, message, type, priority, link,
         audience_type, target_user_id, target_role, created_by_user_id, created_by_name, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`
    ).bind(
      id,
      input.clinicId,
      title,
      message,
      type,
      priority,
      link,
      audienceType,
      targetUserId,
      targetRole,
      createdByUserId,
      createdByName
    ),
  };
}

export async function createNotification(env: Env, input: NotificationCreateInput): Promise<string | null> {
  if (!input.clinicId || !input.title) return null;
  try {
    const { id, stmt } = prepareNotificationStatement(env, input);
    await stmt.run();
    return id;
  } catch (err) {
    console.error('Failed to create notification:', err);
    return null;
  }
}

export function isNotificationVisibleToSession(
  n: {
    audience_type?: string | null;
    target_user_id?: string | null;
    target_role?: string | null;
  },
  session: SessionData
): boolean {
  const role = normalizeRole(session.role);
  if (role === 'platform_admin') return false;
  const audience = String(n.audience_type || 'all_staff');
  if (audience === 'specific_user') {
    if (n.target_user_id && n.target_user_id === session.userId) return true;
    if (n.target_role && normalizeRole(n.target_role) === role) return !n.target_user_id;
    return false;
  }
  if (audience === 'all_staff') return true;
  if (audience === 'admins') return role === 'super_admin' || role === 'admin';
  if (audience === 'front_desk') {
    return role === 'super_admin' || role === 'admin' || role === 'receptionist';
  }
  if (audience === 'doctors') return role === 'doctor';
  if (audience === 'receptionists') return role === 'receptionist';
  return true;
}
