import { PagesFunction } from '../../_types';
import { cleanStr, errorJson, requireAuth } from '../../_lib';

interface FileRow {
  id: string;
  file_name: string;
  content_type: string;
  size: number;
  r2_key: string;
}

function safeHeaderFilename(raw: string): string {
  return raw.replace(/[/\\"'\r\n]/g, '_').slice(0, 120) || 'document';
}

export const onRequestGet: PagesFunction<{ id: string }> = async ({ request, env, params }) => {
  const auth = await requireAuth(request, env);
  if ('response' in auth) return auth.response;

  if (!env.FILES_KV && !env.FILES) {
    return errorJson('File storage binding (FILES_KV) is not configured.', 503);
  }

  const id = cleanStr(params.id, 80);
  const { clinicId } = auth.session;

  const meta = await env.DB.prepare(
    'SELECT id, file_name, content_type, size, r2_key FROM files WHERE id = ? AND clinic_id = ?'
  )
    .bind(id, clinicId)
    .first<FileRow>();

  if (!meta) {
    return errorJson('File not found.', 404);
  }

  const isKvKey = meta.r2_key.startsWith('kv:');
  const storageKey = isKvKey ? meta.r2_key.slice(3) : meta.r2_key;
  const url = new URL(request.url);
  const inline = url.searchParams.get('inline') === '1';
  const safeName = safeHeaderFilename(meta.file_name);

  if (env.FILES_KV && (isKvKey || !env.FILES)) {
    const buffer = await env.FILES_KV.get(storageKey, 'arrayBuffer');
    if (!buffer) {
      return errorJson('Stored file not found in KV storage.', 404);
    }

    return new Response(buffer, {
      status: 200,
      headers: {
        'Content-Type': meta.content_type || 'application/octet-stream',
        'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename="${safeName}"`,
        'Content-Length': String(meta.size || buffer.byteLength),
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, no-store',
      },
    });
  }

  if (env.FILES) {
    const obj = await env.FILES.get(storageKey);
    if (!obj) {
      return errorJson('Stored file object not found in R2.', 404);
    }

    return new Response(obj.body, {
      status: 200,
      headers: {
        'Content-Type': meta.content_type || obj.httpMetadata?.contentType || 'application/octet-stream',
        'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename="${safeName}"`,
        'Content-Length': String(meta.size || obj.size),
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, no-store',
      },
    });
  }

  return errorJson('Stored file backend is not configured on this deployment.', 503);
};
