import { PagesFunction } from '../_types';
import { cleanStr, errorJson, hashPassword, json, normalizeRole, parseJsonBody, requireAuth } from '../_lib';

export const onRequestPatch: PagesFunction<{ id: string }> = async ({ request, env, params }) => {
  const auth = await requireAuth(request, env, ['super_admin', 'admin']);
  if ('response' in auth) return auth.response;

  const userId = cleanStr(params.id, 80);
  const { clinicId, userId: actorId } = auth.session;

  const target = await env.DB.prepare(
    'SELECT id, role, email, doctor_id, active FROM users WHERE id = ? AND clinic_id = ? LIMIT 1'
  )
    .bind(userId, clinicId)
    .first<{ id: string; role: string; email: string; doctor_id: string | null; active: number }>();

  if (!target) return errorJson('User not found.', 404);
  if (normalizeRole(target.role) === 'platform_admin') {
    return errorJson('Cannot modify platform admin account.', 403);
  }
  if (normalizeRole(target.role) === 'super_admin' && auth.session.role !== 'super_admin') {
    return errorJson('Only Super Admin can modify a Super Admin account.', 403);
  }

  const body = await parseJsonBody(request);
  if (!body) return errorJson('Invalid JSON payload.', 400);

  if (typeof body.resetPassword === 'string') {
    if (body.resetPassword.length < 6) {
      return errorJson('Temporary password must be at least 6 characters.', 400);
    }
    const passwordHash = await hashPassword(body.resetPassword);
    await env.DB.prepare(
      'UPDATE users SET password_hash = ?, must_change_password = 1, active = 1 WHERE id = ? AND clinic_id = ?'
    )
      .bind(passwordHash, userId, clinicId)
      .run();
    return json({ ok: true, mustChangePassword: true, active: true });
  }

  const nextActive = body.active !== undefined ? (body.active ? 1 : 0) : target.active;
  if (userId === actorId && nextActive === 0) {
    return errorJson('You cannot deactivate your own logged-in account.', 400);
  }

  const nextName = body.name !== undefined ? cleanStr(body.name, 120) : undefined;
  const requestedRole = body.role !== undefined ? normalizeRole(String(body.role)) : undefined;
  const nextRole =
    requestedRole && ['admin', 'doctor', 'receptionist', 'nurse'].includes(requestedRole)
      ? requestedRole
      : target.role;

  await env.DB.prepare(
    `UPDATE users
     SET active = ?, role = ?, name = COALESCE(?, name)
     WHERE id = ? AND clinic_id = ?`
  )
    .bind(nextActive, nextRole, nextName || null, userId, clinicId)
    .run();

  return json({ ok: true, active: Boolean(nextActive), role: normalizeRole(nextRole) });
};

export const onRequestDelete: PagesFunction<{ id: string }> = async ({ request, env, params }) => {
  const auth = await requireAuth(request, env, ['super_admin', 'admin']);
  if ('response' in auth) return auth.response;

  const userId = cleanStr(params.id, 80);
  const { clinicId, userId: actorId } = auth.session;

  if (userId === actorId) {
    return errorJson('You cannot delete your own logged-in account.', 400);
  }

  const target = await env.DB.prepare(
    'SELECT id, role FROM users WHERE id = ? AND clinic_id = ? LIMIT 1'
  )
    .bind(userId, clinicId)
    .first<{ id: string; role: string }>();

  if (!target) return errorJson('User not found.', 404);
  if (normalizeRole(target.role) === 'super_admin') {
    return errorJson('Super Admin account cannot be deleted here.', 403);
  }

  await env.DB.prepare('DELETE FROM users WHERE id = ? AND clinic_id = ?')
    .bind(userId, clinicId)
    .run();

  return json({ ok: true });
};
