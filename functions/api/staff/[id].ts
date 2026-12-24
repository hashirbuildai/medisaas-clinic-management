import { PagesFunction } from '../_types';
import { cleanStr, errorJson, json, parseJsonBody, requireAuth } from '../_lib';

export const onRequestPatch: PagesFunction<{ id: string }> = async ({ request, env, params }) => {
  const auth = await requireAuth(request, env, ['Admin']);
  if ('response' in auth) return auth.response;

  const body = await parseJsonBody(request);
  if (!body) return errorJson('Invalid JSON payload.', 400);

  const id = cleanStr(params.id, 80);
  const { clinicId } = auth.session;
  const active = body.active ? 1 : 0;

  const res = await env.DB.prepare(
    'UPDATE staff SET active = ? WHERE id = ? AND clinic_id = ?'
  )
    .bind(active, id, clinicId)
    .run();

  if (!res.meta.changes) return errorJson('Staff member not found.', 404);
  return json({ ok: true, active: Boolean(active) });
};

export const onRequestDelete: PagesFunction<{ id: string }> = async ({ request, env, params }) => {
  const auth = await requireAuth(request, env, ['Admin']);
  if ('response' in auth) return auth.response;

  const id = cleanStr(params.id, 80);
  const { clinicId } = auth.session;
  const res = await env.DB.prepare('DELETE FROM staff WHERE id = ? AND clinic_id = ?')
    .bind(id, clinicId)
    .run();

  if (!res.meta.changes) return errorJson('Staff member not found.', 404);
  return json({ ok: true });
};
