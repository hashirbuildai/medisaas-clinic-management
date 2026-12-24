import {
  checkPublicRateLimit,
  cleanStr,
  isProPlan,
  isValidPhone,
  normalizePhoneDigits,
  publicJson,
  publicOptions,
  todayISO,
  validatePublicApiAccess,
} from '../../../_lib';
import { PagesFunction } from '../../../_types';

export const onRequestOptions: PagesFunction = async ({ request }) => publicOptions(request);

export const onRequestGet: PagesFunction<{ slug: string }> = async ({ request, env, params }) => {
  const slug = cleanStr(params.slug, 80).toLowerCase();
  const url = new URL(request.url);
  const rawPhone = cleanStr(url.searchParams.get('phone'), 30);
  const tokenNum = Math.floor(Number(url.searchParams.get('token')));

  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const allowed = await checkPublicRateLimit(env, `tok:${slug}:${ip}`, 30, 300);
  if (!allowed) {
    return publicJson({ error: 'Too many status checks. Please wait a minute.' }, request, 429);
  }

  if (!slug || !isValidPhone(rawPhone) || !Number.isFinite(tokenNum) || tokenNum < 1) {
    return publicJson(
      { error: 'Please provide a valid phone number and token number.' },
      request,
      400
    );
  }

  const clinic = await env.DB.prepare(
    `SELECT id, name, slug, plan, status, website_enabled, api_key_hash, allowed_origins FROM clinics
     WHERE lower(slug) = ? AND id != 'platform' AND status = 'active' LIMIT 1`
  )
    .bind(slug)
    .first<{
      id: string;
      name: string;
      slug: string;
      plan: string;
      status: string;
      website_enabled: number;
      api_key_hash: string | null;
      allowed_origins: string | null;
    }>();

  if (!clinic) return publicJson({ error: 'Clinic not found.' }, request, 404);

  const access = await validatePublicApiAccess(request, env, clinic, `tok:${slug}`);
  if (!access.ok) return access.response;

  if (!isProPlan(clinic.plan) || !Number(clinic.website_enabled ?? 1)) {
    return publicJson({ error: 'Live token status requires the Pro plan.', upgradeRequired: true }, request, 403);
  }

  const targetPhone = normalizePhoneDigits(rawPhone);
  const today = todayISO();

  // Match strictly by clinic_id + token_number + patient phone (most recent first, prefer today)
  const { results } = await env.DB.prepare(
    `SELECT a.id, a.token_number, a.doctor_id, a.doctor_name, a.date, a.time, a.status, p.phone
     FROM appointments a
     JOIN patients p ON p.id = a.patient_id AND p.clinic_id = a.clinic_id
     WHERE a.clinic_id = ? AND a.token_number = ?
     ORDER BY CASE WHEN a.date = ? THEN 0 ELSE 1 END, a.date DESC
     LIMIT 25`
  )
    .bind(clinic.id, tokenNum, today)
    .all<{
      id: string;
      token_number: number;
      doctor_id: string;
      doctor_name: string;
      date: string;
      time: string;
      status: string;
      phone: string;
    }>();

  const match = (results || []).find((r) => normalizePhoneDigits(r.phone) === targetPhone);
  if (!match) {
    return publicJson(
      { error: 'No appointment matched that phone number and token number.' },
      request,
      404
    );
  }

  // Only return a numeric count of patients ahead—never other patients' names or details
  let patientsAhead = 0;
  if (match.status === 'Waiting') {
    const aheadRow = await env.DB.prepare(
      `SELECT COUNT(*) AS cnt FROM appointments
       WHERE clinic_id = ? AND doctor_id = ? AND date = ?
         AND status IN ('Waiting', 'In Consultation')
         AND token_number < ?`
    )
      .bind(clinic.id, match.doctor_id, match.date, match.token_number)
      .first<{ cnt: number }>();
    patientsAhead = Number(aheadRow?.cnt || 0);
  }

  const doc = await env.DB.prepare(
    'SELECT room FROM doctors WHERE id = ? AND clinic_id = ? LIMIT 1'
  )
    .bind(match.doctor_id, clinic.id)
    .first<{ room: string }>();

  return publicJson(
    {
      token: {
        tokenNumber: Number(match.token_number),
        clinicName: clinic.name,
        doctorName: match.doctor_name,
        room: doc?.room || '',
        date: match.date,
        time: match.time,
        status: match.status,
        patientsAhead,
      },
    },
    request
  );
};
