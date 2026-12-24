import { PagesFunction } from '../_types';
import { cleanStr, errorJson, isNotificationVisibleToSession, json, parseJsonBody, requireAuth } from '../_lib';

export const onRequestPost: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env);
  if ('response' in auth) return auth.response;

  const { session } = auth;
  if (session.role === 'platform_admin' || !session.clinicId) {
    return json({ ok: true });
  }

  const body = await parseJsonBody<{ id?: string; all?: boolean }>(request);
  if (!body) return errorJson('Invalid JSON payload.', 400);

  if (body.all) {
    const { results } = await env.DB.prepare(
      `SELECT id, audience_type, target_user_id, target_role
       FROM notifications WHERE clinic_id = ?`
    )
      .bind(session.clinicId)
      .all<{
        id: string;
        audience_type: string;
        target_user_id: string | null;
        target_role: string | null;
      }>();

    const visibleIds = (results || [])
      .filter((r) => isNotificationVisibleToSession(r, session))
      .map((r) => r.id);

    if (visibleIds.length > 0) {
      await env.DB.batch(
        visibleIds.map((notifId) =>
          env.DB.prepare(
            `INSERT OR IGNORE INTO notification_reads (notification_id, user_id, clinic_id, read_at)
             VALUES (?, ?, ?, datetime('now'))`
          ).bind(notifId, session.userId, session.clinicId)
        )
      );
    }
    return json({ ok: true, marked: visibleIds.length });
  }

  const id = cleanStr(body.id, 80);
  if (!id) return errorJson('Notification id is required.', 400);

  await env.DB.prepare(
    `INSERT OR IGNORE INTO notification_reads (notification_id, user_id, clinic_id, read_at)
     VALUES (?, ?, ?, datetime('now'))`
  )
    .bind(id, session.userId, session.clinicId)
    .run();

  return json({ ok: true });
};
