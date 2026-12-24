import { json } from './_lib';
import { PagesFunction } from './_types';

export const onRequestGet: PagesFunction = async ({ env }) => {
  let db = false;
  let kv = false;
  let files_kv = false;

  if (env.DB) {
    try {
      await env.DB.prepare('SELECT 1 AS ok').first();
      db = true;
    } catch {
      db = false;
    }
  }

  if (env.SESSIONS) {
    try {
      await env.SESSIONS.get('__health_check__');
      kv = true;
    } catch {
      kv = false;
    }
  }

  if (env.FILES_KV) {
    try {
      await env.FILES_KV.get('__health_check__');
      files_kv = true;
    } catch {
      files_kv = false;
    }
  }

  return json({
    ok: db && kv && files_kv,
    db,
    kv,
    files_kv,
  });
};
