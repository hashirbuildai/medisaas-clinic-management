import { PagesFunction } from '../_types';
import { json, requireAuth, updateSession } from '../_lib';

export const onRequestPost: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env);
  if ('response' in auth) return auth.response;

  await env.DB.prepare('UPDATE users SET guidance_seen = 1 WHERE id = ?')
    .bind(auth.session.userId)
    .run();

  await updateSession(env, request, { guidanceSeen: true });
  return json({ ok: true, guidanceSeen: true });
};
