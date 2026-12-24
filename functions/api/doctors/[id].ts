import { PagesFunction } from '../_types';
import { cleanStr, errorJson, isValidPublicImageUrl, json, parseJsonArray, parseJsonBody, requireAuth } from '../_lib';

export const onRequestPatch: PagesFunction<{ id: string }> = async ({ request, env, params }) => {
  const auth = await requireAuth(request, env, ['Admin', 'Doctor', 'Receptionist']);
  if ('response' in auth) return auth.response;

  const body = await parseJsonBody(request);
  if (!body) return errorJson('Invalid JSON payload.', 400);

  const id = cleanStr(params.id, 80);
  const { clinicId, role, doctorId } = auth.session;

  if (role === 'doctor' && doctorId && doctorId !== id) {
    return errorJson('Doctors can only update their own profile.', 403);
  }

  const existing = await env.DB.prepare('SELECT * FROM doctors WHERE id = ? AND clinic_id = ?')
    .bind(id, clinicId)
    .first<Record<string, unknown>>();
  if (!existing) return errorJson('Doctor not found.', 404);

  const available =
    body.available !== undefined ? (body.available ? 1 : 0) : Number(existing.available ?? 1);
  const showOnWebsite =
    body.showOnWebsite !== undefined
      ? body.showOnWebsite
        ? 1
        : 0
      : Number(existing.show_on_website ?? 1);
  const bio = body.bio !== undefined ? cleanStr(body.bio, 500) : String(existing.bio || '');
  const fee = body.fee !== undefined ? Math.max(0, Number(body.fee) || 0) : Number(existing.fee || 2000);
  const room = body.room !== undefined ? cleanStr(body.room, 40) : String(existing.room || 'Room 101');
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

  await env.DB.prepare(
    `UPDATE doctors
     SET available = ?, show_on_website = ?, bio = ?, fee = ?, room = ?, start_time = ?, end_time = ?, days = ?, avatar_url = ?
     WHERE id = ? AND clinic_id = ?`
  )
    .bind(available, showOnWebsite, bio, fee, room, startTime, endTime, JSON.stringify(days), avatarUrl || null, id, clinicId)
    .run();

  return json({
    ok: true,
    doctor: {
      id,
      available: Boolean(available),
      showOnWebsite: Boolean(showOnWebsite),
      bio,
      fee,
      room,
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
  const res = await env.DB.prepare('DELETE FROM doctors WHERE id = ? AND clinic_id = ?')
    .bind(id, clinicId)
    .run();

  if (!res.meta.changes) return errorJson('Doctor not found.', 404);
  return json({ ok: true });
};
