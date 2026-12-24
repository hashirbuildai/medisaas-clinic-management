import { PagesFunction, UserRole } from '../_types';
import {
  buildSessionCookie,
  cleanStr,
  createSession,
  errorJson,
  json,
  parseJsonBody,
  verifyPassword,
} from '../_lib';

interface UserRow {
  id: string;
  clinic_id: string;
  name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  doctor_id: string | null;
  active: number;
}

export const onRequestPost: PagesFunction = async ({ request, env }) => {
  const body = await parseJsonBody(request);
  if (!body) return errorJson('Invalid JSON payload.', 400);

  const email = cleanStr(body.email, 120).toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';

  if (!email || !password) {
    return errorJson('Email and password are required.', 400);
  }

  try {
    const user = await env.DB.prepare(
      'SELECT id, clinic_id, name, email, password_hash, role, doctor_id, active FROM users WHERE email = ?'
    )
      .bind(email)
      .first<UserRow>();

    if (!user || !user.active) {
      return errorJson('Invalid email or password.', 401);
    }

    const valid = await verifyPassword(password, user.password_hash);
    if (!valid) {
      return errorJson('Invalid email or password.', 401);
    }

    const sessionData = {
      userId: user.id,
      clinicId: user.clinic_id,
      name: user.name,
      email: user.email,
      role: user.role,
      doctorId: user.doctor_id,
      createdAt: new Date().toISOString(),
    };

    const token = await createSession(env, sessionData);

    return json(
      {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          doctorId: user.doctor_id || undefined,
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
