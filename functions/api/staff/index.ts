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

const ALLOWED_ROLES = new Set(['super_admin', 'admin', 'doctor', 'receptionist', 'nurse']);

export const onRequestGet: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env, ['super_admin', 'admin']);
  if ('response' in auth) return auth.response;

  const { clinicId } = auth.session;
  const { results } = await env.DB.prepare(
    `SELECT id, name, email, phone, role, shift, joined_date AS joinedDate, active, doctor_id AS doctorId
     FROM staff WHERE clinic_id = ? ORDER BY name ASC`
  )
    .bind(clinicId)
    .all<{
      id: string;
      name: string;
      email: string;
      phone: string;
      role: string;
      shift: string;
      joinedDate: string;
      active: number;
      doctorId: string | null;
    }>();

  const staff = results.map((s) => ({
    ...s,
    role: normalizeRole(s.role),
    active: Boolean(s.active),
    doctorId: s.doctorId || undefined,
  }));

  return json({ staff });
};

export const onRequestPost: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env, ['super_admin', 'admin']);
  if ('response' in auth) return auth.response;

  const body = await parseJsonBody(request);
  if (!body) return errorJson('Invalid JSON payload.', 400);

  const name = cleanStr(body.name, 120);
  const email = cleanStr(body.email, 120).toLowerCase();
  const phone = cleanStr(body.phone, 40);
  const requestedRole = normalizeRole(String(body.role || 'receptionist'));
  const role =
    ALLOWED_ROLES.has(requestedRole) && requestedRole !== 'super_admin'
      ? requestedRole
      : requestedRole === 'super_admin' && auth.session.role === 'super_admin'
        ? 'super_admin'
        : 'receptionist';
  const shift = cleanStr(body.shift, 60) || '09:00 AM – 05:00 PM';
  const username = cleanStr(body.username, 60).toLowerCase().replace(/[^a-z0-9._-]/g, '');
  const password = typeof body.password === 'string' ? body.password : '';

  if (!name || !email || !phone) {
    return errorJson('Name, email, and phone are required.', 400);
  }
  if (password && password.length < 6) {
    return errorJson('Login password must be at least 6 characters.', 400);
  }

  const { clinicId } = auth.session;
  const id = makeId('stf');
  const joinedDate = todayISO();

  const statements = [
    env.DB.prepare(
      `INSERT INTO staff (id, clinic_id, name, email, phone, role, shift, joined_date, active, doctor_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, NULL)`
    ).bind(id, clinicId, name, email, phone, role, shift, joinedDate),
  ];

  // If password is provided, also provision a clinic-scoped login account in users table
  if (password) {
    const existingUser = await env.DB.prepare(
      'SELECT id FROM users WHERE lower(email) = ? OR (username IS NOT NULL AND lower(username) = ?)'
    )
      .bind(email, username || email)
      .first();
    if (existingUser) {
      return errorJson('A login account with this email or username already exists.', 409);
    }
    const passwordHash = await hashPassword(password);
    statements.push(
      env.DB.prepare(
        `INSERT INTO users (id, clinic_id, name, username, email, password_hash, role, must_change_password, guidance_seen, active)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1, 0, 1)`
      ).bind(makeId('usr'), clinicId, name, username || null, email, passwordHash, role)
    );
  }

  await env.DB.batch(statements);

  return json(
    {
      member: {
        id,
        name,
        email,
        phone,
        role,
        shift,
        joinedDate,
        active: true,
        username: username || undefined,
      },
    },
    201
  );
};
