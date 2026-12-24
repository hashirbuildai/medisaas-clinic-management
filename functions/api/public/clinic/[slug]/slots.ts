import {
  cleanStr,
  isProPlan,
  isValidIsoDate,
  parseJsonArray,
  publicJson,
  publicOptions,
  todayISO,
  validatePublicApiAccess,
} from '../../../_lib';
import { PagesFunction } from '../../../_types';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function parseHHMM(raw: string): number {
  const parts = String(raw || '09:00').split(':');
  return (Number(parts[0]) || 0) * 60 + (Number(parts[1]) || 0);
}

function formatHHMM(minutes: number): string {
  const h = Math.floor(minutes / 60) % 24;
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export const onRequestOptions: PagesFunction = async ({ request }) => publicOptions(request);

export const onRequestGet: PagesFunction<{ slug: string }> = async ({ request, env, params }) => {
  const slug = cleanStr(params.slug, 80).toLowerCase();
  const url = new URL(request.url);
  const doctorId = cleanStr(url.searchParams.get('doctor_id'), 80);
  const date = isValidIsoDate(url.searchParams.get('date'))
    ? String(url.searchParams.get('date'))
    : todayISO();

  if (!slug || !doctorId) {
    return publicJson({ error: 'Clinic slug and doctor_id are required.' }, request, 400);
  }

  const clinic = await env.DB.prepare(
    `SELECT id, slug, plan, status, website_enabled, api_key_hash, allowed_origins FROM clinics
     WHERE lower(slug) = ? AND id != 'platform' AND status = 'active' LIMIT 1`
  )
    .bind(slug)
    .first<{
      id: string;
      slug: string;
      plan: string;
      status: string;
      website_enabled: number;
      api_key_hash: string | null;
      allowed_origins: string | null;
    }>();

  if (!clinic) return publicJson({ error: 'Clinic not found.' }, request, 404);

  const access = await validatePublicApiAccess(request, env, clinic, `slots:${slug}`);
  if (!access.ok) return access.response;

  if (!isProPlan(clinic.plan) || !Number(clinic.website_enabled ?? 0)) {
    return publicJson({ error: 'Online booking requires the Pro plan and External Website Connect.', upgradeRequired: true }, request, 403);
  }

  const doctor = await env.DB.prepare(
    `SELECT id, name, days, start_time, end_time, max_tokens_per_day, available
     FROM doctors WHERE id = ? AND clinic_id = ? AND COALESCE(show_on_website, 1) = 1 LIMIT 1`
  )
    .bind(doctorId, clinic.id)
    .first<{
      id: string;
      name: string;
      days: string;
      start_time: string;
      end_time: string;
      max_tokens_per_day: number;
      available: number;
    }>();

  if (!doctor) return publicJson({ error: 'Doctor not found.' }, request, 404);

  const [y, m, d] = date.split('-').map(Number);
  const dayLabel = DAY_NAMES[new Date(y, m - 1, d).getDay()];
  const workingDays = parseJsonArray(doctor.days);
  const worksOnDay = workingDays.length === 0 || workingDays.includes(dayLabel);

  const { results: bookedRows } = await env.DB.prepare(
    `SELECT time FROM appointments
     WHERE clinic_id = ? AND doctor_id = ? AND date = ? AND status != 'Cancelled'`
  )
    .bind(clinic.id, doctor.id, date)
    .all<{ time: string }>();

  const bookedSet = new Set((bookedRows || []).map((r) => r.time));
  const totalBooked = bookedRows?.length || 0;
  const maxTokens = Math.max(1, Number(doctor.max_tokens_per_day || 25));

  const slots: Array<{ time: string; available: boolean }> = [];
  if (worksOnDay && totalBooked < maxTokens) {
    const start = parseHHMM(doctor.start_time || '09:00');
    const end = parseHHMM(doctor.end_time || '15:00');
    const step = 30;
    for (let t = start; t < end; t += step) {
      const hhmm = formatHHMM(t);
      slots.push({ time: hhmm, available: !bookedSet.has(hhmm) });
    }
  }

  return publicJson(
    {
      date,
      dayLabel,
      doctorId: doctor.id,
      doctorName: doctor.name,
      worksOnDay,
      doctorAvailable: Boolean(doctor.available),
      remainingTokens: Math.max(0, maxTokens - totalBooked),
      slots,
    },
    request
  );
};
