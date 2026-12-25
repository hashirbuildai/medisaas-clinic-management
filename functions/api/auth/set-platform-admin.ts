import { errorJson, hashPassword, json } from '../_lib';
import type { Env } from '../_types';

interface SetupEnv extends Env { PLATFORM_SETUP_TOKEN?: string }

// One-time platform-admin credential setup. Disabled unless the
// PLATFORM_SETUP_TOKEN secret is set in the Pages environment;
// remove that secret immediately after use. Only a PBKDF2 hash
// (hashPassword) is stored in D1, never the plaintext password.
export const onRequestPost: PagesFunction<SetupEnv> = async ({ request, env }) => {
  if (!env.PLATFORM_SETUP_TOKEN) return errorJson('Platform setup is disabled', 403);
  let body: any;
  try { body = await request.json(); } catch { return errorJson('Invalid JSON'); }
  const token = String(body?.setupToken || '');
  if (!token || token !== env.PLATFORM_SETUP_TOKEN) return errorJson('Invalid setup token', 403);
  const identifier = String(body?.identifier || '').trim().toLowerCase();
  const password = String(body?.password || '');
  if (identifier.length < 3) return errorJson('Identifier is required');
  if (password.length < 8) return errorJson('Password must be at least 8 characters');
  const isEmail = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(identifier);
  const username = isEmail ? identifier.split('@')[0].replace(/[^a-z0-9._-]/g, '') : identifier;
  const email = isEmail ? identifier : username.replace(/[^a-z0-9._-]/g, '') + '@devwithhash.site';
  if (!username) return errorJson('Invalid identifier');
  const passwordHash = await hashPassword(password);
  const now = new Date().toISOString();
  await env.DB.prepare("UPDATE users SET active = 0 WHERE role = 'platform_admin'").run();
  await env.DB.prepare(
    "INSERT INTO users (id, clinic_id, name, username, email, password_hash, role, active) VALUES ('usr_platform', 'platform', 'Platform Admin', ?, ?, ?, 'platform_admin', 1) ON CONFLICT(id) DO UPDATE SET clinic_id = 'platform', username = excluded.username, email = excluded.email, password_hash = excluded.password_hash, role = 'platform_admin', active = 1"
  ).bind(username, email, passwordHash).run();
  await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind('usr_platform').run();
  return json({ ok: true, username, email });
};
