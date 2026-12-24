import { PagesFunction } from '../../../_types';
import { cleanStr, errorJson, json, requireAuth } from '../../../_lib';

export const onRequestPost: PagesFunction<{ id: string }> = async ({ request, env, params }) => {
  const auth = await requireAuth(request, env, ['platform_admin']);
  if ('response' in auth) return auth.response;

  const reqId = cleanStr(params.id, 80);
  const existing = await env.DB.prepare('SELECT id FROM subscription_requests WHERE id = ?')
    .bind(reqId)
    .first();

  if (!existing) return errorJson('Subscription request not found.', 404);

  await env.DB.prepare(
    `UPDATE subscription_requests
     SET status = 'Rejected', reviewed_by = ?, reviewed_at = datetime('now')
     WHERE id = ?`
  )
    .bind(auth.session.name, reqId)
    .run();

  return json({ ok: true });
};
