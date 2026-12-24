import { PagesFunction } from '../../_types';
import { cleanStr, errorJson, readBinary, requireAuth, safeHeaderFilename } from '../../_lib';

export const onRequestGet: PagesFunction<{ id: string }> = async ({ request, env, params }) => {
  const auth = await requireAuth(request, env, ['Admin', 'Doctor', 'Receptionist']);
  if ('response' in auth) return auth.response;

  const id = cleanStr(params.id, 80);
  const { clinicId, role, doctorId, userId } = auth.session;

  const row = await env.DB.prepare(
    `SELECT sender_user_id, doctor_id, attachment_key, attachment_name, attachment_type
     FROM inbox_messages WHERE id = ? AND clinic_id = ? LIMIT 1`
  )
    .bind(id, clinicId)
    .first<{
      sender_user_id: string;
      doctor_id: string | null;
      attachment_key: string;
      attachment_name: string;
      attachment_type: string;
    }>();

  if (!row || !row.attachment_key) {
    return errorJson('Attachment not found.', 404);
  }

  if (role === 'doctor') {
    const canView =
      row.sender_user_id === userId || (doctorId && row.doctor_id === doctorId);
    if (!canView) return errorJson('You do not have access to this attachment.', 403);
  }

  const stored = await readBinary(env, row.attachment_key);
  if (!stored) return errorJson('Attachment file could not be loaded from storage.', 404);

  const url = new URL(request.url);
  const isDownload = url.searchParams.get('download') === '1';
  const disposition = isDownload ? 'attachment' : 'inline';

  return new Response(stored.body, {
    status: 200,
    headers: {
      'Content-Type': row.attachment_type || 'application/octet-stream',
      'Content-Disposition': `${disposition}; filename="${safeHeaderFilename(row.attachment_name || 'attachment')}"`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, max-age=300',
    },
  });
};
