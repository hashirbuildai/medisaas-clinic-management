import { PagesFunction } from '../_types';
import { errorJson, readBinary, requireAuth, safeHeaderFilename } from '../_lib';

export const onRequestGet: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env);
  if ('response' in auth) return auth.response;

  let row = await env.DB.prepare(
    `SELECT guidance_video_file_key AS fileKey, guidance_video_file_name AS fileName,
            guidance_video_file_type AS fileType
     FROM settings WHERE clinic_id = ?`
  )
    .bind(auth.session.clinicId)
    .first<{ fileKey: string; fileName: string; fileType: string }>();

  if (!row?.fileKey) {
    row = await env.DB.prepare(
      `SELECT guidance_video_file_key AS fileKey, guidance_video_file_name AS fileName,
              guidance_video_file_type AS fileType
       FROM settings WHERE clinic_id = 'platform'`
    ).first<{ fileKey: string; fileName: string; fileType: string }>();
  }

  if (!row?.fileKey) {
    return errorJson('No uploaded guidance video found.', 404);
  }

  const binary = await readBinary(env, row.fileKey);
  if (!binary) {
    return errorJson('Guidance video file not found in storage.', 404);
  }

  const safeName = safeHeaderFilename(row.fileName || 'guidance.mp4');
  return new Response(binary.body, {
    status: 200,
    headers: {
      'Content-Type': row.fileType || 'video/mp4',
      'Content-Disposition': `inline; filename="${safeName}"`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, max-age=3600',
    },
  });
};
