import { PagesFunction } from '../_types';
import { cleanStr, errorJson, json, parseJsonBody, requireAuth } from '../_lib';

const ALLOWED_STATUSES = new Set(['Waiting', 'In Consultation', 'Completed', 'Cancelled']);

export const onRequestPatch: PagesFunction<{ id: string }> = async ({ request, env, params }) => {
  const auth = await requireAuth(request, env, ['Admin', 'Doctor', 'Receptionist', 'Nurse']);
  if ('response' in auth) return auth.response;

  const body = await parseJsonBody(request);
  if (!body) return errorJson('Invalid JSON payload.', 400);

  const status = cleanStr(body.status, 30);
  if (!ALLOWED_STATUSES.has(status)) {
    return errorJson('Invalid appointment status.', 400);
  }

  const id = cleanStr(params.id, 80);
  const { clinicId } = auth.session;

  const res = await env.DB.prepare(
    'UPDATE appointments SET status = ? WHERE id = ? AND clinic_id = ?'
  )
    .bind(status, id, clinicId)
    .run();

  if (!res.meta.changes) return errorJson('Appointment not found.', 404);
  return json({ ok: true, status });
};

export const onRequestDelete: PagesFunction<{ id: string }> = async ({ request, env, params }) => {
  const auth = await requireAuth(request, env, ['Admin', 'Receptionist']);
  if ('response' in auth) return auth.response;

  const id = cleanStr(params.id, 80);
  const { clinicId } = auth.session;
  const res = await env.DB.prepare('DELETE FROM appointments WHERE id = ? AND clinic_id = ?')
    .bind(id, clinicId)
    .run();

  if (!res.meta.changes) return errorJson('Appointment not found.', 404);
  return json({ ok: true });
};
