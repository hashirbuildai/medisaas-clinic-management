import { PagesFunction } from '../_types';
import {
  cleanStr,
  errorJson,
  isValidPublicImageUrl,
  json,
  makeId,
  parseJsonArray,
  parseJsonBody,
  requireAuth,
  todayISO,
} from '../_lib';

interface DoctorRow {
  id: string;
  name: string;
  specialty: string;
  qualification: string;
  bio: string;
  fee: number;
  room: string;
  phone: string;
  email: string;
  days: string;
  start_time: string;
  end_time: string;
  avatar_url: string | null;
  available: number;
  show_on_website: number;
  max_tokens_per_day: number;
}

export const onRequestGet: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env);
  if ('response' in auth) return auth.response;

  const { clinicId } = auth.session;
  const { results } = await env.DB.prepare(
    `SELECT id, name, specialty, qualification, bio, fee, room, phone, email, days,
            start_time, end_time, avatar_url, available, COALESCE(show_on_website, 1) AS show_on_website, max_tokens_per_day
     FROM doctors WHERE clinic_id = ? ORDER BY name ASC`
  )
    .bind(clinicId)
    .all<DoctorRow>();

  const doctors = results.map((d) => ({
    id: d.id,
    name: d.name,
    specialty: d.specialty,
    qualification: d.qualification,
    bio: d.bio || '',
    fee: Number(d.fee),
    room: d.room,
    phone: d.phone,
    email: d.email,
    days: parseJsonArray(d.days),
    startTime: d.start_time,
    endTime: d.end_time,
    avatarUrl: d.avatar_url || undefined,
    available: Boolean(d.available),
    showOnWebsite: Boolean(Number(d.show_on_website ?? 1)),
    maxTokensPerDay: Number(d.max_tokens_per_day),
  }));

  return json({ doctors });
};

export const onRequestPost: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env, ['Admin']);
  if ('response' in auth) return auth.response;

  const body = await parseJsonBody(request);
  if (!body) return errorJson('Invalid JSON payload.', 400);

  const name = cleanStr(body.name, 120);
  const specialty = cleanStr(body.specialty, 100);
  const qualification = cleanStr(body.qualification, 120) || 'MBBS';
  const bio = cleanStr(body.bio, 500);
  const fee = Math.max(0, Number(body.fee) || 2000);
  const room = cleanStr(body.room, 40) || 'Room 101';
  const phone = cleanStr(body.phone, 40);
  const email = cleanStr(body.email, 120);
  const days = parseJsonArray(body.days);
  const startTime = cleanStr(body.startTime, 10) || '09:00';
  const endTime = cleanStr(body.endTime, 10) || '15:00';
  const avatarUrl = typeof body.avatarUrl === 'string' ? body.avatarUrl.trim() : '';
  const showOnWebsite = body.showOnWebsite === undefined ? 1 : body.showOnWebsite ? 1 : 0;
  const maxTokensPerDay = Math.max(1, Number(body.maxTokensPerDay) || 25);

  if (!name || !specialty || !phone) {
    return errorJson('Name, specialty, and phone are required.', 400);
  }
  if (!isValidPublicImageUrl(avatarUrl)) {
    return errorJson('Doctor photo must be a valid image URL or upload.', 400);
  }

  const { clinicId } = auth.session;
  const docId = makeId('doc');
  const staffId = makeId('stf');
  const finalDays = days.length > 0 ? days : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];

  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO doctors (id, clinic_id, name, specialty, qualification, bio, fee, room, phone, email, days, start_time, end_time, avatar_url, available, show_on_website, max_tokens_per_day)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
    ).bind(
      docId,
      clinicId,
      name,
      specialty,
      qualification,
      bio,
      fee,
      room,
      phone,
      email,
      JSON.stringify(finalDays),
      startTime,
      endTime,
      avatarUrl || null,
      showOnWebsite,
      maxTokensPerDay
    ),
    env.DB.prepare(
      `INSERT INTO staff (id, clinic_id, name, email, phone, role, shift, joined_date, active, doctor_id)
       VALUES (?, ?, ?, ?, ?, 'Doctor', ?, ?, 1, ?)`
    ).bind(staffId, clinicId, name, email, phone, `${startTime} – ${endTime}`, todayISO(), docId),
  ]);

  return json(
    {
      doctor: {
        id: docId,
        name,
        specialty,
        qualification,
        bio,
        fee,
        room,
        phone,
        email,
        days: finalDays,
        startTime,
        endTime,
        avatarUrl: avatarUrl || undefined,
        available: true,
        showOnWebsite: Boolean(showOnWebsite),
        maxTokensPerDay,
      },
    },
    201
  );
};
