import { PagesFunction } from '../_types';
import {
  cleanStr,
  errorJson,
  hashPassword,
  json,
  makeId,
  normalizeRole,
  parseJsonBody,
  requireAuth,
  todayISO,
} from '../_lib';

const ALLOWED_CREATE_ROLES = new Set(['admin', 'doctor', 'receptionist', 'nurse']);

export const onRequestGet: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env, ['super_admin', 'admin']);
  if ('response' in auth) return auth.response;

  const { clinicId } = auth.session;
  const { results } = await env.DB.prepare(
    `SELECT u.id, u.name, u.username, u.email, u.role, u.doctor_id AS doctorId,
            u.must_change_password AS mustChangePassword, u.guidance_seen AS guidanceSeen,
            u.active, u.created_at AS createdAt,
            d.name AS doctorName, d.specialty AS doctorSpecialty
     FROM users u
     LEFT JOIN doctors d ON d.id = u.doctor_id AND d.clinic_id = u.clinic_id
     WHERE u.clinic_id = ? AND lower(u.role) != 'platform_admin'
     ORDER BY CASE lower(u.role)
       WHEN 'super_admin' THEN 0
       WHEN 'admin' THEN 1
       WHEN 'doctor' THEN 2
       WHEN 'receptionist' THEN 3
       ELSE 4
     END, u.name ASC`
  )
    .bind(clinicId)
    .all<Record<string, unknown>>();

  const users = (results || []).map((u) => ({
    id: String(u.id),
    name: String(u.name || ''),
    username: u.username ? String(u.username) : undefined,
    email: String(u.email || ''),
    role: normalizeRole(String(u.role || 'receptionist')),
    doctorId: u.doctorId ? String(u.doctorId) : undefined,
    doctorName: u.doctorName ? String(u.doctorName) : undefined,
    doctorSpecialty: u.doctorSpecialty ? String(u.doctorSpecialty) : undefined,
    mustChangePassword: Boolean(Number(u.mustChangePassword ?? 0)),
    guidanceSeen: Boolean(Number(u.guidanceSeen ?? 0)),
    active: Boolean(Number(u.active ?? 1)),
    createdAt: String(u.createdAt || ''),
  }));

  return json({ users });
};

export const onRequestPost: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env, ['super_admin', 'admin']);
  if ('response' in auth) return auth.response;

  const body = await parseJsonBody(request);
  if (!body) return errorJson('Invalid JSON payload.', 400);

  const name = cleanStr(body.name, 120);
  const email = cleanStr(body.email, 120).toLowerCase();
  const rawUsername = cleanStr(body.username, 60).toLowerCase().replace(/[^a-z0-9._-]/g, '');
  const username = rawUsername || (email.includes('@') ? email.split('@')[0].replace(/[^a-z0-9._-]/g, '') : '');
  const tempPassword = typeof body.tempPassword === 'string' ? body.tempPassword : typeof body.password === 'string' ? body.password : '';
  const requestedRole = normalizeRole(String(body.role || 'receptionist'));
  const role = ALLOWED_CREATE_ROLES.has(requestedRole) ? requestedRole : 'receptionist';
  const doctorId = cleanStr(body.doctorId, 80) || null;
  const phone = cleanStr(body.phone, 40) || '';

  if (!name || !email) {
    return errorJson('Name and email are required.', 400);
  }
  if (!tempPassword || tempPassword.length < 6) {
    return errorJson('Temporary password must be at least 6 characters.', 400);
  }

  const { clinicId } = auth.session;

  if (role === 'doctor' && doctorId) {
    const doc = await env.DB.prepare('SELECT id FROM doctors WHERE id = ? AND clinic_id = ? LIMIT 1')
      .bind(doctorId, clinicId)
      .first();
    if (!doc) return errorJson('Linked doctor profile not found.', 404);
  }

  const existing = await env.DB.prepare(
    'SELECT id FROM users WHERE lower(email) = ? OR (username IS NOT NULL AND lower(username) = ?) LIMIT 1'
  )
    .bind(email, username || email)
    .first();
  if (existing) {
    return errorJson('A user with this email or username already exists.', 409);
  }

  const userId = makeId('usr');
  const passwordHash = await hashPassword(tempPassword);
  const today = todayISO();

  const stmts = [
    env.DB.prepare(
      `INSERT INTO users (id, clinic_id, name, username, email, password_hash, role, doctor_id, must_change_password, guidance_seen, active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 0, 1)`
    ).bind(userId, clinicId, name, username || null, email, passwordHash, role, role === 'doctor' ? doctorId : null),
  ];

  // Keep staff directory in sync if no matching staff row exists
  const existingStaff = await env.DB.prepare(
    'SELECT id FROM staff WHERE clinic_id = ? AND (lower(email) = ? OR (doctor_id IS NOT NULL AND doctor_id = ?)) LIMIT 1'
  )
    .bind(clinicId, email, doctorId || '__none__')
    .first();

  if (!existingStaff) {
    stmts.push(
      env.DB.prepare(
        `INSERT INTO staff (id, clinic_id, name, email, phone, role, shift, joined_date, active, doctor_id)
         VALUES (?, ?, ?, ?, ?, ?, '09:00 AM – 05:00 PM', ?, 1, ?)`
      ).bind(makeId('stf'), clinicId, name, email, phone, role, today, role === 'doctor' ? doctorId : null)
    );
  }

  await env.DB.batch(stmts);

  return json(
    {
      ok: true,
      user: {
        id: userId,
        name,
        username: username || undefined,
        email,
        role,
        doctorId: role === 'doctor' && doctorId ? doctorId : undefined,
        mustChangePassword: true,
        guidanceSeen: false,
        active: true,
        createdAt: today,
      },
    },
    201
  );
};
