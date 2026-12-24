import { PagesFunction } from '../_types';
import {
  cleanStr,
  createNotification,
  deleteBinary,
  errorJson,
  json,
  parseJsonBody,
  requireAuth,
} from '../_lib';
import { mapInboxRow } from './index';

const ALLOWED_STATUSES = new Set(['New', 'Replied', 'Partially Booked', 'Booked', 'Done']);

export const onRequestPatch: PagesFunction<{ id: string }> = async ({ request, env, params }) => {
  const auth = await requireAuth(request, env, ['Admin', 'Doctor', 'Receptionist']);
  if ('response' in auth) return auth.response;

  const id = cleanStr(params.id, 80);
  const { clinicId, role, userId, name: actorName, doctorId } = auth.session;

  const row = await env.DB.prepare('SELECT * FROM inbox_messages WHERE id = ? AND clinic_id = ? LIMIT 1')
    .bind(id, clinicId)
    .first<Record<string, unknown>>();

  if (!row) return errorJson('Message not found.', 404);

  const isDoctor = role === 'doctor';
  if (isDoctor) {
    const matchesOwner =
      String(row.sender_user_id) === userId ||
      (doctorId && String(row.doctor_id || '') === doctorId);
    if (!matchesOwner) {
      return errorJson('You can only update your own sent messages.', 403);
    }
    // Doctor marks reply as read
    await env.DB.prepare(
      `UPDATE inbox_messages SET read_by_doctor = 1 WHERE id = ? AND clinic_id = ?`
    )
      .bind(id, clinicId)
      .run();
    const updated = await env.DB.prepare('SELECT * FROM inbox_messages WHERE id = ? AND clinic_id = ?')
      .bind(id, clinicId)
      .first();
    return json({ ok: true, message: updated ? mapInboxRow(updated as never) : null });
  }

  const body = await parseJsonBody(request);
  const markReadOnly = Boolean(body?.markReadOnly);
  const adminReply = typeof body?.adminReply === 'string' ? cleanStr(body.adminReply, 1500) : undefined;
  const requestedStatus = cleanStr(body?.status, 40);

  if (markReadOnly) {
    await env.DB.prepare(
      `UPDATE inbox_messages SET read_by_admin = 1 WHERE id = ? AND clinic_id = ?`
    )
      .bind(id, clinicId)
      .run();
    const updated = await env.DB.prepare('SELECT * FROM inbox_messages WHERE id = ? AND clinic_id = ?')
      .bind(id, clinicId)
      .first();
    return json({ ok: true, message: updated ? mapInboxRow(updated as never) : null });
  }

  const hasNewReply = adminReply !== undefined && adminReply.length > 0;
  let nextStatus = String(row.status || 'New');
  if (requestedStatus && ALLOWED_STATUSES.has(requestedStatus)) {
    nextStatus = requestedStatus;
  } else if (hasNewReply && nextStatus === 'New') {
    nextStatus = 'Replied';
  }

  const finalReply = adminReply !== undefined ? adminReply : String(row.admin_reply || '');
  const repliedBy = hasNewReply ? actorName : row.replied_by ? String(row.replied_by) : null;
  const markDoctorUnread = hasNewReply || nextStatus !== String(row.status || 'New');

  await env.DB.prepare(
    `UPDATE inbox_messages
     SET admin_reply = ?,
         status = ?,
         replied_by = COALESCE(?, replied_by),
         replied_at = CASE WHEN ? != '' THEN datetime('now') ELSE replied_at END,
         read_by_admin = 1,
         read_by_doctor = CASE WHEN ? = 1 THEN 0 ELSE read_by_doctor END,
         updated_at = datetime('now')
     WHERE id = ? AND clinic_id = ?`
  )
    .bind(
      finalReply,
      nextStatus,
      repliedBy,
      hasNewReply ? finalReply : '',
      markDoctorUnread ? 1 : 0,
      id,
      clinicId
    )
    .run();

  if (markDoctorUnread && row.sender_user_id) {
    await createNotification(env, {
      clinicId,
      title: hasNewReply ? 'Admin Replied to Your Message' : `Inbox Status: ${nextStatus}`,
      message: hasNewReply
        ? `${actorName}: "${finalReply.slice(0, 120)}" (${String(row.subject)})`
        : `${actorName} updated "${String(row.subject)}" to ${nextStatus}.`,
      type: 'inbox_reply',
      priority: 'Normal',
      link: '/inbox',
      audienceType: 'specific_user',
      targetUserId: String(row.sender_user_id),
      createdByUserId: userId,
      createdByName: actorName,
    });
  }

  const updated = await env.DB.prepare('SELECT * FROM inbox_messages WHERE id = ? AND clinic_id = ?')
    .bind(id, clinicId)
    .first();

  return json({ ok: true, message: updated ? mapInboxRow(updated as never) : null });
};

export const onRequestDelete: PagesFunction<{ id: string }> = async ({ request, env, params }) => {
  const auth = await requireAuth(request, env, ['Admin', 'Doctor']);
  if ('response' in auth) return auth.response;

  const id = cleanStr(params.id, 80);
  const { clinicId, role, userId } = auth.session;

  const row = await env.DB.prepare(
    'SELECT id, sender_user_id, status, attachment_key FROM inbox_messages WHERE id = ? AND clinic_id = ? LIMIT 1'
  )
    .bind(id, clinicId)
    .first<{ id: string; sender_user_id: string; status: string; attachment_key: string }>();

  if (!row) return errorJson('Message not found.', 404);
  if (role === 'doctor') {
    if (row.sender_user_id !== userId) return errorJson('Not allowed.', 403);
    if (row.status !== 'New') {
      return errorJson('Processed reports cannot be deleted after admin action.', 400);
    }
  }

  if (row.attachment_key && !row.attachment_key.startsWith('demo:')) {
    await deleteBinary(env, row.attachment_key);
  }

  await env.DB.prepare('DELETE FROM inbox_messages WHERE id = ? AND clinic_id = ?')
    .bind(id, clinicId)
    .run();

  return json({ ok: true });
};
