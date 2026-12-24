import { PagesFunction } from '../_types';
import { cleanStr, errorJson, json, requireAuth } from '../_lib';

export const onRequestDelete: PagesFunction<{ id: string }> = async ({ request, env, params }) => {
  const auth = await requireAuth(request, env, ['Admin', 'Doctor']);
  if ('response' in auth) return auth.response;

  const id = cleanStr(params.id, 80);
  const { clinicId } = auth.session;

  const meta = await env.DB.prepare(
    'SELECT id, r2_key FROM files WHERE id = ? AND clinic_id = ?'
  )
    .bind(id, clinicId)
    .first<{ id: string; r2_key: string }>();

  if (!meta) {
    return errorJson('File not found.', 404);
  }

  const isKvKey = meta.r2_key.startsWith('kv:');
  const storageKey = isKvKey ? meta.r2_key.slice(3) : meta.r2_key;

  try {
    if (env.FILES_KV && (isKvKey || !env.FILES)) {
      await env.FILES_KV.delete(storageKey);
    } else if (env.FILES) {
      await env.FILES.delete(storageKey);
    }
  } catch {
    // Proceed to remove metadata row even if object was already missing
  }

  await env.DB.prepare('DELETE FROM files WHERE id = ? AND clinic_id = ?')
    .bind(id, clinicId)
    .run();

  return json({ ok: true });
};
