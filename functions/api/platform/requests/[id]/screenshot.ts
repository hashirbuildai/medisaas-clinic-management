import { PagesFunction } from '../../../_types';
import { cleanStr, errorJson, readBinary, requireAuth, safeHeaderFilename } from '../../../_lib';

export const onRequestGet: PagesFunction<{ id: string }> = async ({ request, env, params }) => {
  const auth = await requireAuth(request, env, ['platform_admin']);
  if ('response' in auth) return auth.response;

  const id = cleanStr(params.id, 80);
  const row = await env.DB.prepare(
    'SELECT screenshot_key, screenshot_name, screenshot_type FROM subscription_requests WHERE id = ?'
  )
    .bind(id)
    .first<{ screenshot_key: string; screenshot_name: string; screenshot_type: string }>();

  if (!row || !row.screenshot_key) {
    return errorJson('Payment screenshot not found.', 404);
  }

  const binary = await readBinary(env, row.screenshot_key);
  if (!binary) {
    return errorJson('Stored screenshot could not be loaded.', 404);
  }

  const url = new URL(request.url);
  const isDownload = url.searchParams.get('download') === '1';
  const safeName = safeHeaderFilename(row.screenshot_name || 'payment-proof');
  return new Response(binary.body, {
    status: 200,
    headers: {
      'Content-Type': row.screenshot_type || 'application/octet-stream',
      'Content-Disposition': `${isDownload ? 'attachment' : 'inline'}; filename="${safeName}"`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    },
  });
};
