import { PagesFunction } from '../_types';
import {
  cleanStr,
  errorJson,
  hashPassword,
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
  login_user_id: string | null;
  login_username: string | null;
  login_email: string | null;
  login_active: number | null;
}

export const onRequestGet: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env);
  if ('response' in auth) return auth.response;

  const { clinicId } = auth.session;
  const { results } = await env.DB.prepare(
    `SELECT d.id, d.name, d.specialty, d.qualification, d.bio, d.fee, d.room, d.phone, d.email, d.days,
            d.start_time, d.end_time, d.avatar_url, d.available,
            COALESCE(d.show_on_website, 1) AS show_on_website, d.max_tokens_per_day,
            (SELECT u.id FROM users u WHERE u.clinic_id = d.clinic_id AND u.doctor_id = d.id LIMIT 1) AS login_user_id,
            (SELECT u.username FROM users u WHERE u.clinic_id = d.clinic_id AND u.doctor_id = d.id LIMIT 1) AS login_username,
            (SELECT u.email FROM users u WHERE u.clinic_id = d.clinic_id AND u.doctor_id = d.id LIMIT 1) AS login_email,
            (SELECT u.active FROM users u WHERE u.clinic_id = d.clinic_id AND u.doctor_id = d.id LIMIT 1) AS login_active
     FROM doctors d WHERE d.clinic_id = ? ORDER BY d.name ASC`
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
    hasLogin: Boolean(d.login_user_id),
    loginUserId: d.login_user_id || undefined,
    loginUsername: d.login_username || undefined,
    loginEmail: d.login_email || undefined,
    loginActive: d.login_active !== null ? Boolean(Number(d.login_active)) : false,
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

  const enableLogin = Boolean(body.enableLogin);
  const loginEmail = cleanStr(body.loginEmail || email, 120).toLowerCase();
  const loginUsername = cleanStr(body.loginUsername, 60).toLowerCase().replace(/[^a-z0-9._-]/g, '');
  const tempPassword = typeof body.tempPassword === 'string' ? body.tempPassword : '';

  if (!name || !specialty || !phone) {
    return errorJson('Name, specialty, and phone are required.', 400);
  }
  if (!isValidPublicImageUrl(avatarUrl)) {
    return errorJson('Doctor photo must be a valid image URL or upload.', 400);
  }
  if (enableLogin) {
    if (!loginEmail || !loginEmail.includes('@')) {
      return errorJson('A valid login email is required when ERP login is enabled.', 400);
    }
    if (!tempPassword || tempPassword.length < 6) {
      return errorJson('Temporary password must be at least 6 characters.', 400);
    }
    const existingUser = await env.DB.prepare(
      'SELECT id FROM users WHERE lower(email) = ? OR (username IS NOT NULL AND lower(username) = ?) LIMIT 1'
    )
      .bind(loginEmail, loginUsername || loginEmail)
      .first();
    if (existingUser) {
      return errorJson('A login account with this email or username already exists.', 409);
    }
  }

  const { clinicId } = auth.session;
  const docId = makeId('doc');
  const staffId = makeId('stf');
  const finalDays = days.length > 0 ? days : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  let loginUserId: string | undefined;

  const stmts = [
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
      email || loginEmail,
      JSON.stringify(finalDays),
      startTime,
      endTime,
      avatarUrl || null,
      showOnWebsite,
      maxTokensPerDay
    ),
    env.DB.prepare(
      `INSERT INTO staff (id, clinic_id, name, email, phone, role, shift, joined_date, active, doctor_id)
       VALUES (?, ?, ?, ?, ?, 'doctor', ?, ?, 1, ?)`
    ).bind(staffId, clinicId, name, email || loginEmail, phone, `${startTime} – ${endTime}`, todayISO(), docId),
  ];

  if (enableLogin) {
    loginUserId = makeId('usr');
    const passwordHash = await hashPassword(tempPassword);
    stmts.push(
      env.DB.prepare(
        `INSERT INTO users (id, clinic_id, name, username, email, password_hash, role, doctor_id, must_change_password, guidance_seen, active)
         VALUES (?, ?, ?, ?, ?, ?, 'doctor', ?, 1, 0, 1)`
      ).bind(loginUserId, clinicId, name, loginUsername || null, loginEmail, passwordHash, docId)
    );
  }

  await env.DB.batch(stmts);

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
        email: email || loginEmail,
        days: finalDays,
        startTime,
        endTime,
        avatarUrl: avatarUrl || undefined,
        available: true,
        showOnWebsite: Boolean(showOnWebsite),
        maxTokensPerDay,
        hasLogin: enableLogin,
        loginUserId,
        loginUsername: enableLogin ? loginUsername || undefined : undefined,
        loginEmail: enableLogin ? loginEmail : undefined,
        loginActive: enableLogin,
      },
    },
    201
  );
};
