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
} from '../_lib';

export const onRequestPatch: PagesFunction<{ id: string }> = async ({ request, env, params }) => {
  const auth = await requireAuth(request, env, ['Admin', 'Doctor', 'Receptionist']);
  if ('response' in auth) return auth.response;

  const body = await parseJsonBody(request);
  if (!body) return errorJson('Invalid JSON payload.', 400);

  const id = cleanStr(params.id, 80);
  const { clinicId, role, doctorId } = auth.session;
  const isAdmin = role === 'admin' || role === 'super_admin' || role === 'platform_admin';

  if (role === 'doctor' && doctorId !== id) {
    return errorJson('Doctors can only update their own profile.', 403);
  }

  const existing = await env.DB.prepare('SELECT * FROM doctors WHERE id = ? AND clinic_id = ?')
    .bind(id, clinicId)
    .first<Record<string, unknown>>();
  if (!existing) return errorJson('Doctor not found.', 404);

  // Admin action: enable / disable / reset linked doctor ERP login
  if (
    isAdmin &&
    (body.enableLogin === true || body.loginActive !== undefined || typeof body.resetLoginPassword === 'string')
  ) {
    const existingLogin = await env.DB.prepare(
      'SELECT id, email, username, active FROM users WHERE clinic_id = ? AND doctor_id = ? LIMIT 1'
    )
      .bind(clinicId, id)
      .first<{ id: string; email: string; username: string | null; active: number }>();

    if (typeof body.resetLoginPassword === 'string') {
      if (body.resetLoginPassword.length < 6) {
        return errorJson('Temporary password must be at least 6 characters.', 400);
      }
      if (!existingLogin) return errorJson('No ERP login exists for this doctor yet.', 404);
      const passwordHash = await hashPassword(body.resetLoginPassword);
      await env.DB.prepare(
        'UPDATE users SET password_hash = ?, must_change_password = 1, active = 1 WHERE id = ? AND clinic_id = ?'
      )
        .bind(passwordHash, existingLogin.id, clinicId)
        .run();
      return json({ ok: true, hasLogin: true, loginActive: true, mustChangePassword: true });
    }

    if (body.enableLogin === true && !existingLogin) {
      const loginEmail = cleanStr(body.loginEmail || String(existing.email || ''), 120).toLowerCase();
      const loginUsername = cleanStr(body.loginUsername, 60).toLowerCase().replace(/[^a-z0-9._-]/g, '');
      const tempPassword = typeof body.tempPassword === 'string' ? body.tempPassword : '';
      if (!loginEmail || !loginEmail.includes('@')) {
        return errorJson('Valid login email is required.', 400);
      }
      if (tempPassword.length < 6) {
        return errorJson('Temporary password must be at least 6 characters.', 400);
      }
      const conflict = await env.DB.prepare(
        'SELECT id FROM users WHERE lower(email) = ? OR (username IS NOT NULL AND lower(username) = ?) LIMIT 1'
      )
        .bind(loginEmail, loginUsername || loginEmail)
        .first();
      if (conflict) {
        return errorJson('A user with this email or username already exists.', 409);
      }
      const userId = makeId('usr');
      const passwordHash = await hashPassword(tempPassword);
      await env.DB.prepare(
        `INSERT INTO users (id, clinic_id, name, username, email, password_hash, role, doctor_id, must_change_password, guidance_seen, active)
         VALUES (?, ?, ?, ?, ?, ?, 'doctor', ?, 1, 0, 1)`
      )
        .bind(userId, clinicId, String(existing.name || 'Doctor'), loginUsername || null, loginEmail, passwordHash, id)
        .run();
      return json({
        ok: true,
        hasLogin: true,
        loginUserId: userId,
        loginEmail,
        loginUsername: loginUsername || undefined,
        loginActive: true,
      });
    }

    if (body.loginActive !== undefined && existingLogin) {
      const nextActive = body.loginActive ? 1 : 0;
      await env.DB.prepare('UPDATE users SET active = ? WHERE id = ? AND clinic_id = ?')
        .bind(nextActive, existingLogin.id, clinicId)
        .run();
      return json({ ok: true, hasLogin: true, loginActive: Boolean(nextActive) });
    }
  }

  // Doctor profile update (name, specialty, qualification, bio, photo, timings, fee if permitted)
  const clinicPolicy = await env.DB.prepare(
    'SELECT COALESCE(doctor_can_edit_fee, 1) AS doctor_can_edit_fee FROM clinics WHERE id = ? LIMIT 1'
  )
    .bind(clinicId)
    .first<{ doctor_can_edit_fee: number }>();
  const canEditFee = isAdmin || Boolean(Number(clinicPolicy?.doctor_can_edit_fee ?? 1));

  const name =
    body.name !== undefined && (isAdmin || role === 'doctor')
      ? cleanStr(body.name, 120) || String(existing.name || '')
      : String(existing.name || '');
  const specialty =
    body.specialty !== undefined && (isAdmin || role === 'doctor')
      ? cleanStr(body.specialty, 100) || String(existing.specialty || '')
      : String(existing.specialty || '');
  const qualification =
    body.qualification !== undefined && (isAdmin || role === 'doctor')
      ? cleanStr(body.qualification, 120) || String(existing.qualification || 'MBBS')
      : String(existing.qualification || 'MBBS');
  const available =
    body.available !== undefined ? (body.available ? 1 : 0) : Number(existing.available ?? 1);
  const showOnWebsite =
    body.showOnWebsite !== undefined
      ? body.showOnWebsite
        ? 1
        : 0
      : Number(existing.show_on_website ?? 1);
  const bio = body.bio !== undefined ? cleanStr(body.bio, 500) : String(existing.bio || '');
  const fee =
    body.fee !== undefined && canEditFee
      ? Math.max(0, Number(body.fee) || 0)
      : Number(existing.fee || 2000);
  const room = body.room !== undefined ? cleanStr(body.room, 40) : String(existing.room || 'Room 101');
  const phone = body.phone !== undefined ? cleanStr(body.phone, 40) : String(existing.phone || '');
  const startTime =
    body.startTime !== undefined ? cleanStr(body.startTime, 10) : String(existing.start_time || '09:00');
  const endTime =
    body.endTime !== undefined ? cleanStr(body.endTime, 10) : String(existing.end_time || '15:00');
  const days =
    body.days !== undefined ? parseJsonArray(body.days) : parseJsonArray(existing.days);
  const avatarUrl =
    body.avatarUrl !== undefined
      ? typeof body.avatarUrl === 'string'
        ? body.avatarUrl.trim()
        : ''
      : String(existing.avatar_url || '');

  if (avatarUrl && !isValidPublicImageUrl(avatarUrl)) {
    return errorJson('Doctor photo must be a valid image URL or upload.', 400);
  }

  await env.DB.batch([
    env.DB.prepare(
      `UPDATE doctors
       SET name = ?, specialty = ?, qualification = ?, available = ?, show_on_website = ?,
           bio = ?, fee = ?, room = ?, phone = ?, start_time = ?, end_time = ?, days = ?, avatar_url = ?
       WHERE id = ? AND clinic_id = ?`
    ).bind(
      name,
      specialty,
      qualification,
      available,
      showOnWebsite,
      bio,
      fee,
      room,
      phone,
      startTime,
      endTime,
      JSON.stringify(days),
      avatarUrl || null,
      id,
      clinicId
    ),
    env.DB.prepare(
      'UPDATE users SET name = ? WHERE clinic_id = ? AND doctor_id = ?'
    ).bind(name, clinicId, id),
    env.DB.prepare(
      'UPDATE staff SET name = ?, shift = ? WHERE clinic_id = ? AND doctor_id = ?'
    ).bind(name, `${startTime} – ${endTime}`, clinicId, id),
  ]);

  return json({
    ok: true,
    doctor: {
      id,
      name,
      specialty,
      qualification,
      available: Boolean(available),
      showOnWebsite: Boolean(showOnWebsite),
      bio,
      fee,
      room,
      phone,
      startTime,
      endTime,
      days,
      avatarUrl: avatarUrl || undefined,
    },
  });
};

export const onRequestDelete: PagesFunction<{ id: string }> = async ({ request, env, params }) => {
  const auth = await requireAuth(request, env, ['Admin']);
  if ('response' in auth) return auth.response;

  const id = cleanStr(params.id, 80);
  const { clinicId } = auth.session;
  await env.DB.prepare('DELETE FROM users WHERE clinic_id = ? AND doctor_id = ?').bind(clinicId, id).run();
  const res = await env.DB.prepare('DELETE FROM doctors WHERE id = ? AND clinic_id = ?')
    .bind(id, clinicId)
    .run();

  if (!res.meta.changes) return errorJson('Doctor not found.', 404);
  return json({ ok: true });
};
