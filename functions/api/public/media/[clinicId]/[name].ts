import { publicCorsHeaders, readBinary } from '../../../_lib';
import { PagesFunction } from '../../../_types';

const EXT_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

export const onRequestGet: PagesFunction<{ clinicId: string; name: string }> = async ({
  request,
  env,
  params,
}) => {
  const clinicId = String(params.clinicId || '');
  const name = String(params.name || '');

  if (!/^[a-zA-Z0-9_-]+$/.test(clinicId) || !/^[a-zA-Z0-9._-]+$/.test(name) || name.includes('..')) {
    return new Response('Invalid media path', { status: 400 });
  }

  const ext = (name.split('.').pop() || '').toLowerCase();
  const contentType = EXT_MIME[ext];
  if (!contentType) {
    return new Response('Unsupported media type', { status: 400 });
  }

  const baseKey = `public-media/${clinicId}/${name}`;
  const obj = (await readBinary(env, `kv:${baseKey}`)) || (await readBinary(env, baseKey));
  if (!obj) {
    return new Response('Not found', { status: 404 });
  }

  return new Response(obj.body, {
    status: 200,
    headers: {
      'Content-Type': contentType,
      'Cache-Control': 'public, max-age=86400',
      'X-Content-Type-Options': 'nosniff',
      ...publicCorsHeaders(request),
    },
  });
};
