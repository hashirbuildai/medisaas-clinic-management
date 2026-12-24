import { PagesFunction } from '../_types';
import {
  buildSessionCookie,
  cleanStr,
  createSession,
  errorJson,
  getClinicAccessBlockMessage,
  json,
  normalizeRole,
  parseJsonBody,
  verifyPassword,
} from '../_lib';

interface UserRow {
  id: string;
  clinic_id: string;
  name: string;
  username: string | null;
  email: string;
  password_hash: string;
  role: string;
  doctor_id: string | null;
  must_change_password: number;
  guidance_seen: number;
  active: number;
  clinic_status: string | null;
}

export const onRequestPost: PagesFunction = async ({ request, env }) => {
  const body = await parseJsonBody(request);
  if (!body) return errorJson('Invalid JSON payload.', 400);

  const identifier = cleanStr(body.email || body.username, 120).toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';

  if (!identifier || !password) {
    return errorJson('Email/username and password are required.', 400);
  }

  try {
    const user = await env.DB.prepare(
      `SELECT u.id, u.clinic_id, u.name, u.username, u.email, u.password_hash, u.role,
              u.doctor_id, u.must_change_password, u.guidance_seen, u.active,
              c.status AS clinic_status
       FROM users u
       LEFT JOIN clinics c ON c.id = u.clinic_id
       WHERE lower(u.email) = ? OR lower(u.username) = ?
       LIMIT 1`
    )
      .bind(identifier, identifier)
      .first<UserRow>();

    if (!user || !user.active) {
      return errorJson('Invalid email/username or password.', 401);
    }

    const role = normalizeRole(user.role);
    if (role !== 'platform_admin') {
      const blockMsg = getClinicAccessBlockMessage(user.clinic_status);
      if (blockMsg) {
        return errorJson(blockMsg, 403);
      }
    }

    const valid = await verifyPassword(password, user.password_hash);
    if (!valid) {
      return errorJson('Invalid email/username or password.', 401);
    }

    const sessionData = {
      userId: user.id,
      clinicId: user.clinic_id,
      name: user.name,
      username: user.username || undefined,
      email: user.email,
      role,
      doctorId: user.doctor_id,
      mustChangePassword: Boolean(user.must_change_password),
      guidanceSeen: Boolean(user.guidance_seen),
      createdAt: new Date().toISOString(),
    };

    const token = await createSession(env, sessionData);

    return json(
      {
        user: {
          id: user.id,
          name: user.name,
          username: user.username || undefined,
          email: user.email,
          role,
          doctorId: user.doctor_id || undefined,
          mustChangePassword: Boolean(user.must_change_password),
          guidanceSeen: Boolean(user.guidance_seen),
        },
        clinicId: user.clinic_id,
      },
      200,
      { 'Set-Cookie': buildSessionCookie(token, request) }
    );
  } catch {
    return errorJson('Unable to sign in right now.', 500);
  }
};
