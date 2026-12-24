import { PagesFunction } from '../_types';
import {
  cleanStr,
  createNotification,
  errorJson,
  isNotificationVisibleToSession,
  json,
  NotificationAudience,
  parseJsonBody,
  requireAuth,
} from '../_lib';

interface NotificationRow {
  id: string;
  clinic_id: string;
  title: string;
  message: string;
  type: string;
  priority: string;
  link: string;
  audience_type: string;
  target_user_id: string | null;
  target_role: string | null;
  created_by_user_id: string | null;
  created_by_name: string;
  created_at: string;
  read_at: string | null;
}

const ALLOWED_AUDIENCES = new Set<NotificationAudience>([
  'all_staff',
  'admins',
  'front_desk',
  'doctors',
  'receptionists',
  'specific_user',
]);

export const onRequestGet: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env);
  if ('response' in auth) return auth.response;

  const { session } = auth;
  if (session.role === 'platform_admin' || !session.clinicId) {
    return json({ notifications: [], unreadCount: 0 });
  }

  const isAdmin = session.role === 'super_admin' || session.role === 'admin';
  const [{ results }, userRows] = await Promise.all([
    env.DB.prepare(
      `SELECT n.*, r.read_at
       FROM notifications n
       LEFT JOIN notification_reads r
         ON r.notification_id = n.id AND r.user_id = ?
       WHERE n.clinic_id = ?
       ORDER BY n.created_at DESC, n.rowid DESC
       LIMIT 60`
    )
      .bind(session.userId, session.clinicId)
      .all<NotificationRow>(),
    isAdmin
      ? env.DB.prepare(
          `SELECT id, name, role FROM users WHERE clinic_id = ? AND COALESCE(active, 1) = 1 ORDER BY name ASC`
        )
          .bind(session.clinicId)
          .all<{ id: string; name: string; role: string }>()
      : Promise.resolve({ results: [] as Array<{ id: string; name: string; role: string }> }),
  ]);

  const visible = (results || []).filter((row) => isNotificationVisibleToSession(row, session));
  const notifications = visible.slice(0, 40).map((n) => ({
    id: n.id,
    title: n.title,
    message: n.message,
    type: n.type,
    priority: n.priority as 'Normal' | 'High' | 'Urgent',
    link: n.link || '',
    audienceType: n.audience_type as NotificationAudience,
    targetUserId: n.target_user_id || undefined,
    createdByName: n.created_by_name || 'System',
    createdAt: n.created_at,
    isRead: Boolean(n.read_at),
  }));

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return json({
    notifications,
    unreadCount,
    recipients: (userRows.results || []).map((u) => ({
      id: u.id,
      name: u.name,
      role: u.role,
    })),
  });
};

export const onRequestPost: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env, ['Admin']);
  if ('response' in auth) return auth.response;

  const { clinicId, userId, name } = auth.session;
  const body = await parseJsonBody<{
    title?: string;
    message?: string;
    audienceType?: NotificationAudience;
    targetUserId?: string;
    priority?: 'Normal' | 'High' | 'Urgent';
    link?: string;
  }>(request);

  if (!body) return errorJson('Invalid JSON payload.', 400);

  const title = cleanStr(body.title, 140);
  const message = cleanStr(body.message, 500);
  const audienceType = ALLOWED_AUDIENCES.has(body.audienceType as NotificationAudience)
    ? (body.audienceType as NotificationAudience)
    : 'all_staff';
  const targetUserId = cleanStr(body.targetUserId, 80) || null;
  const priority =
    body.priority === 'Urgent' || body.priority === 'High' ? body.priority : 'Normal';
  const link = cleanStr(body.link, 200);

  if (!title || title.length < 2) {
    return errorJson('Notification title is required.', 400);
  }
  if (!message || message.length < 2) {
    return errorJson('Notification message is required.', 400);
  }
  if (audienceType === 'specific_user') {
    if (!targetUserId) {
      return errorJson('Please select a staff member for Specific User notifications.', 400);
    }
    const targetUser = await env.DB.prepare('SELECT id FROM users WHERE id = ? AND clinic_id = ? LIMIT 1')
      .bind(targetUserId, clinicId)
      .first();
    if (!targetUser) {
      return errorJson('Selected staff user not found in this clinic.', 404);
    }
  }

  const id = await createNotification(env, {
    clinicId,
    title,
    message,
    type: 'broadcast',
    priority,
    link,
    audienceType,
    targetUserId: audienceType === 'specific_user' ? targetUserId : null,
    createdByUserId: userId,
    createdByName: name,
  });

  if (!id) return errorJson('Failed to send notification.', 500);

  return json(
    {
      ok: true,
      notification: {
        id,
        title,
        message,
        type: 'broadcast',
        priority,
        link,
        audienceType,
        targetUserId: audienceType === 'specific_user' ? targetUserId || undefined : undefined,
        createdByName: name,
        createdAt: new Date().toISOString(),
        isRead: false,
      },
    },
    201
  );
};
