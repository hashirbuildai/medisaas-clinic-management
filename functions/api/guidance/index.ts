import { PagesFunction } from '../_types';
import {
  cleanStr,
  deleteBinary,
  errorJson,
  json,
  parseJsonBody,
  requireAuth,
  sanitizeFilename,
  storeBinary,
} from '../_lib';

const ALLOWED_VIDEO_TYPES = new Set(['video/mp4', 'video/webm']);
const MAX_VIDEO_BYTES = 18 * 1024 * 1024; // under KV 25 MB limit

function isValidHttpsUrl(raw: string): boolean {
  if (!raw) return true;
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

export const onRequestGet: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env);
  if ('response' in auth) return auth.response;

  const { clinicId } = auth.session;
  const row = await env.DB.prepare(
    `SELECT guidance_video_url AS url, guidance_video_title AS title,
            guidance_video_file_key AS fileKey, guidance_video_file_name AS fileName,
            guidance_video_file_type AS fileType
     FROM settings WHERE clinic_id = ?`
  )
    .bind(clinicId)
    .first<{
      url: string;
      title: string;
      fileKey: string;
      fileName: string;
      fileType: string;
    }>();

  let effective = row;
  if (!effective || (!effective.url && !effective.fileKey)) {
    const fallback = await env.DB.prepare(
      `SELECT guidance_video_url AS url, guidance_video_title AS title,
              guidance_video_file_key AS fileKey, guidance_video_file_name AS fileName,
              guidance_video_file_type AS fileType
       FROM settings WHERE clinic_id = 'platform'`
    ).first<{
      url: string;
      title: string;
      fileKey: string;
      fileName: string;
      fileType: string;
    }>();
    if (fallback && (fallback.url || fallback.fileKey)) {
      effective = fallback;
    }
  }

  return json({
    guidance: {
      url: effective?.url || '',
      title: effective?.title || 'Getting Started with MediSaaS',
      hasUploadedFile: Boolean(effective?.fileKey),
      fileName: effective?.fileName || '',
      fileType: effective?.fileType || '',
    },
  });
};

export const onRequestPut: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env, ['platform_admin', 'super_admin', 'admin']);
  if ('response' in auth) return auth.response;

  const body = await parseJsonBody(request);
  if (!body) return errorJson('Invalid JSON payload.', 400);

  const url = cleanStr(body.url, 500);
  const title = cleanStr(body.title, 160) || 'Getting Started with MediSaaS';
  const clearFile = Boolean(body.clearFile);

  if (!isValidHttpsUrl(url)) {
    return errorJson('Please enter a valid video URL (YouTube, Vimeo, or HTTPS link).', 400);
  }

  const targetClinicId =
    auth.session.role === 'platform_admin' && body.clinicId
      ? cleanStr(body.clinicId, 80)
      : auth.session.clinicId;

  if (clearFile) {
    const prev = await env.DB.prepare(
      'SELECT guidance_video_file_key FROM settings WHERE clinic_id = ?'
    )
      .bind(targetClinicId)
      .first<{ guidance_video_file_key: string }>();
    if (prev?.guidance_video_file_key) {
      await deleteBinary(env, prev.guidance_video_file_key);
    }
    await env.DB.prepare(
      `UPDATE settings
       SET guidance_video_url = ?, guidance_video_title = ?,
           guidance_video_file_key = '', guidance_video_file_name = '', guidance_video_file_type = '',
           updated_at = datetime('now')
       WHERE clinic_id = ?`
    )
      .bind(url, title, targetClinicId)
      .run();
  } else {
    await env.DB.prepare(
      `UPDATE settings
       SET guidance_video_url = ?, guidance_video_title = ?, updated_at = datetime('now')
       WHERE clinic_id = ?`
    )
      .bind(url, title, targetClinicId)
      .run();
  }

  return json({ ok: true, guidance: { url, title } });
};

export const onRequestPost: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env, ['platform_admin', 'super_admin', 'admin']);
  if ('response' in auth) return auth.response;

  if (!env.FILES_KV && !env.FILES) {
    return errorJson('File storage binding (FILES_KV) is not configured.', 503);
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return errorJson('Expected multipart/form-data upload.', 400);
  }

  const uploaded = form.get('video');
  if (!uploaded || typeof uploaded === 'string') {
    return errorJson('Please select an MP4 or WebM video file.', 400);
  }
  const file = uploaded as File;
  if (!ALLOWED_VIDEO_TYPES.has(file.type)) {
    return errorJson('Only MP4 and WebM video files are supported.', 400);
  }
  if (file.size <= 0 || file.size > MAX_VIDEO_BYTES) {
    return errorJson('Video file must be under 18 MB.', 400);
  }

  const title = cleanStr(form.get('title'), 160) || 'Getting Started with MediSaaS';
  const targetClinicId = auth.session.clinicId;
  const safeName = sanitizeFilename(file.name);
  const baseKey = `clinics/${targetClinicId}/guidance/${crypto.randomUUID()}-${safeName}`;

  const buffer = await file.arrayBuffer();
  const stored = await storeBinary(env, baseKey, buffer, file.type, safeName);
  if (!stored) {
    return errorJson('Could not store guidance video.', 500);
  }

  const prev = await env.DB.prepare(
    'SELECT guidance_video_file_key FROM settings WHERE clinic_id = ?'
  )
    .bind(targetClinicId)
    .first<{ guidance_video_file_key: string }>();

  await env.DB.prepare(
    `UPDATE settings
     SET guidance_video_title = ?, guidance_video_file_key = ?,
         guidance_video_file_name = ?, guidance_video_file_type = ?,
         updated_at = datetime('now')
     WHERE clinic_id = ?`
  )
    .bind(title, stored.storedKey, safeName, file.type, targetClinicId)
    .run();

  if (prev?.guidance_video_file_key) {
    await deleteBinary(env, prev.guidance_video_file_key);
  }

  return json(
    {
      ok: true,
      guidance: {
        title,
        hasUploadedFile: true,
        fileName: safeName,
        fileType: file.type,
      },
    },
    201
  );
};
