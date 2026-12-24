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
  clinic_slug: string | null;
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

  const identifier = cleanStr(body.email || body.username || body.identifier, 120).toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';
  const requestedClinicSlug = cleanStr(body.clinicSlug || body.slug, 80).toLowerCase();

  if (!identifier || !password) {
    return errorJson('Email/username and password are required.', 400);
  }

  try {
    const user = await env.DB.prepare(
      `SELECT u.id, u.clinic_id, c.slug AS clinic_slug, u.name, u.username, u.email, u.password_hash, u.role,
              u.doctor_id, u.must_change_password, u.guidance_seen, u.active,
              c.status AS clinic_status
       FROM users u
       LEFT JOIN clinics c ON c.id = u.clinic_id
       WHERE lower(trim(u.email)) = ? OR lower(trim(COALESCE(u.username, ''))) = ?
       ORDER BY CASE WHEN ? != '' AND lower(trim(COALESCE(c.slug, ''))) = ? THEN 0 ELSE 1 END,
                u.active DESC,
                u.created_at ASC
       LIMIT 1`
    )
      .bind(identifier, identifier, requestedClinicSlug, requestedClinicSlug)
      .first<UserRow>();

    if (!user) {
      return errorJson('Invalid email/username or password.', 401);
    }

    const role = normalizeRole(user.role);
    if (role !== 'platform_admin') {
      const blockMsg = getClinicAccessBlockMessage(user.clinic_status);
      if (blockMsg) {
        return errorJson(blockMsg, 403);
      }
      if (requestedClinicSlug && (user.clinic_slug || '').trim().toLowerCase() !== requestedClinicSlug) {
        return errorJson(
          'These credentials belong to a different clinic. Please use your own clinic software link.',
          403
        );
      }
    }

    if (!user.active) {
      return errorJson('Invalid email/username or password.', 401);
    }

    const valid = await verifyPassword(password, user.password_hash);
    if (!valid) {
      return errorJson('Invalid email/username or password.', 401);
    }

    const clinicSlug = user.clinic_slug || '';
    const sessionData = {
      userId: user.id,
      clinicId: user.clinic_id,
      clinicSlug,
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
          clinicSlug: clinicSlug || undefined,
          mustChangePassword: Boolean(user.must_change_password),
          guidanceSeen: Boolean(user.guidance_seen),
        },
        clinicId: user.clinic_id,
        clinicSlug,
      },
      200,
      { 'Set-Cookie': buildSessionCookie(token, request) }
    );
  } catch {
    return errorJson('Unable to sign in right now.', 500);
  }
};
