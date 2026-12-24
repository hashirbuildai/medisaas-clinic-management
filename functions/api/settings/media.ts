import { errorJson, json, requireAuth, sanitizeFilename, storeBinary } from '../_lib';
import { PagesFunction } from '../_types';

const ALLOWED_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};
const MAX_BYTES = 5 * 1024 * 1024;

export const onRequestPost: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env, ['platform_admin', 'super_admin', 'admin']);
  if ('response' in auth) return auth.response;

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return errorJson('Expected multipart/form-data upload.', 400);
  }

  const file = form.get('file');
  if (!file || typeof file === 'string') {
    return errorJson('Please attach an image file (JPG, PNG, or WebP).', 400);
  }

  const ext = ALLOWED_TYPES[file.type];
  if (!ext) {
    return errorJson('Only JPG, PNG, and WebP images are allowed.', 400);
  }
  if (file.size <= 0 || file.size > MAX_BYTES) {
    return errorJson('Image must be under 5 MB.', 400);
  }
  if (!env.FILES_KV && !env.FILES) {
    return errorJson('File storage binding (FILES_KV) is not configured.', 503);
  }

  const { clinicId } = auth.session;
  const safeClinicId = clinicId.replace(/[^a-zA-Z0-9_-]/g, '');
  const id = `${Date.now().toString(36)}-${crypto.randomUUID().slice(0, 8)}`;
  const fileName = `${id}.${ext}`;
  const baseKey = `public-media/${safeClinicId}/${fileName}`;
  const buffer = await file.arrayBuffer();

  const stored = await storeBinary(env, baseKey, buffer, file.type, sanitizeFilename(file.name));
  if (!stored) {
    return errorJson('Could not store image file.', 500);
  }

  return json(
    {
      ok: true,
      url: `/api/public/media/${safeClinicId}/${fileName}`,
      contentType: file.type,
      size: file.size,
    },
    201
  );
};
