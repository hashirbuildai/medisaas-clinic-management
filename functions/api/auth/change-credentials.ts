import { PagesFunction } from '../_types';
import {
  cleanStr,
  errorJson,
  hashPassword,
  json,
  parseJsonBody,
  requireAuth,
  updateSession,
} from '../_lib';

export const onRequestPost: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env);
  if ('response' in auth) return auth.response;

  const body = await parseJsonBody(request);
  if (!body) return errorJson('Invalid JSON payload.', 400);

  const username = cleanStr(body.username, 60).toLowerCase().replace(/[^a-z0-9._-]/g, '');
  const password = typeof body.password === 'string' ? body.password : '';
  const confirmPassword = typeof body.confirmPassword === 'string' ? body.confirmPassword : password;

  if (!username || username.length < 4) {
    return errorJson('Username must be at least 4 characters (letters, numbers, dot, underscore).', 400);
  }
  if (password.length < 8 || !/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/\d/.test(password)) {
    return errorJson('Password must be 8+ characters with uppercase, lowercase, and a number.', 400);
  }
  if (password !== confirmPassword) {
    return errorJson('Passwords do not match.', 400);
  }

  const existing = await env.DB.prepare(
    'SELECT id FROM users WHERE lower(username) = ? AND id != ?'
  )
    .bind(username, auth.session.userId)
    .first();

  if (existing) {
    return errorJson('This username is already taken. Please choose another.', 409);
  }

  const passwordHash = await hashPassword(password);
  await env.DB.prepare(
    'UPDATE users SET username = ?, password_hash = ?, must_change_password = 0 WHERE id = ?'
  )
    .bind(username, passwordHash, auth.session.userId)
    .run();

  await updateSession(env, request, {
    username,
    mustChangePassword: false,
  });

  return json({
    ok: true,
    user: {
      id: auth.session.userId,
      name: auth.session.name,
      username,
      email: auth.session.email,
      role: auth.session.role,
      doctorId: auth.session.doctorId || undefined,
      mustChangePassword: false,
      guidanceSeen: Boolean(auth.session.guidanceSeen),
    },
  });
};
