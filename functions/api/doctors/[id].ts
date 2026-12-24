import { PagesFunction } from '../_types';
import { cleanStr, errorJson, json, parseJsonBody, requireAuth } from '../_lib';

export const onRequestPatch: PagesFunction<{ id: string }> = async ({ request, env, params }) => {
  const auth = await requireAuth(request, env, ['Admin', 'Doctor', 'Receptionist']);
  if ('response' in auth) return auth.response;

  const body = await parseJsonBody(request);
  if (!body) return errorJson('Invalid JSON payload.', 400);

  const id = cleanStr(params.id, 80);
  const { clinicId, role, doctorId } = auth.session;

  if (role === 'Doctor' && doctorId && doctorId !== id) {
    return errorJson('Doctors can only update their own availability.', 403);
  }

  const available = body.available ? 1 : 0;
  const res = await env.DB.prepare(
    'UPDATE doctors SET available = ? WHERE id = ? AND clinic_id = ?'
  )
    .bind(available, id, clinicId)
    .run();

  if (!res.meta.changes) return errorJson('Doctor not found.', 404);
  return json({ ok: true, available: Boolean(available) });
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
