import { PagesFunction } from '../../../_types';
import { cleanStr, deleteBinary, errorJson, json, requireAuth } from '../../../_lib';

// Permanently delete a subscription/order request regardless of status.
// Only deletes the request record (and its stored payment proof blob if any);
// never deletes any already-provisioned clinic workspace or its data.
export const onRequestDelete: PagesFunction<{ id: string }> = async ({ request, env, params }) => {
  const auth = await requireAuth(request, env, ['platform_admin']);
  if ('response' in auth) return auth.response;

  const reqId = cleanStr(params.id, 80);
  if (!reqId) return errorJson('Request ID is required.', 400);

  const existing = await env.DB.prepare(
    'SELECT id, screenshot_key FROM subscription_requests WHERE id = ?'
  )
    .bind(reqId)
    .first<{ id: string; screenshot_key: string }>();

  if (!existing) return errorJson('Subscription request not found.', 404);

  if (existing.screenshot_key) {
    try {
      await deleteBinary(env, existing.screenshot_key);
    } catch {
      // Ignore missing blob errors so stale DB records can still be removed.
    }
  }

  await env.DB.prepare('DELETE FROM subscription_requests WHERE id = ?').bind(reqId).run();

  return json({ ok: true, id: reqId });
};
