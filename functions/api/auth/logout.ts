import { PagesFunction } from '../_types';
import { buildSessionCookie, destroySession, json } from '../_lib';

export const onRequestPost: PagesFunction = async ({ request, env }) => {
  await destroySession(env, request);
  return json({ ok: true }, 200, {
    'Set-Cookie': buildSessionCookie('', request, 0),
  });
};
