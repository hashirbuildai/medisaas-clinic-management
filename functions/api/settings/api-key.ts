import { PagesFunction } from '../_types';
import {
  cleanStr,
  errorJson,
  generateClinicApiKey,
  json,
  parseJsonBody,
  requireAuth,
  sha256Hex,
} from '../_lib';

export const onRequestPost: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env, ['super_admin', 'admin']);
  if ('response' in auth) return auth.response;

  const { clinicId } = auth.session;
  const { plainKey, prefix } = generateClinicApiKey();
  const hash = await sha256Hex(plainKey);
  const createdAt = new Date().toISOString();

  await env.DB.prepare(
    `UPDATE clinics
     SET api_key_hash = ?, api_key_prefix = ?, api_key_created_at = ?, updated_at = datetime('now')
     WHERE id = ?`
  )
    .bind(hash, prefix, createdAt, clinicId)
    .run();

  // Plain API key is returned strictly ONCE on generation
  return json(
    {
      ok: true,
      apiKey: plainKey,
      apiKeyPrefix: prefix,
      apiKeyCreatedAt: createdAt,
      hasApiKey: true,
    },
    201
  );
};

export const onRequestPatch: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env, ['super_admin', 'admin']);
  if ('response' in auth) return auth.response;

  const body = await parseJsonBody(request);
  if (!body) return errorJson('Invalid JSON payload.', 400);

  const { clinicId } = auth.session;
  const allowedOrigins =
    body.allowedOrigins !== undefined ? cleanStr(String(body.allowedOrigins), 600) : undefined;
  const doctorCanEditFee =
    body.doctorCanEditFee !== undefined ? (body.doctorCanEditFee ? 1 : 0) : undefined;

  const stmts = [];
  if (allowedOrigins !== undefined) {
    stmts.push(
      env.DB.prepare(
        "UPDATE clinics SET allowed_origins = ?, updated_at = datetime('now') WHERE id = ?"
      ).bind(allowedOrigins, clinicId)
    );
  }
  if (doctorCanEditFee !== undefined) {
    stmts.push(
      env.DB.prepare(
        "UPDATE clinics SET doctor_can_edit_fee = ?, updated_at = datetime('now') WHERE id = ?"
      ).bind(doctorCanEditFee, clinicId),
      env.DB.prepare(
        "UPDATE settings SET doctor_can_edit_fee = ?, updated_at = datetime('now') WHERE clinic_id = ?"
      ).bind(doctorCanEditFee, clinicId)
    );
  }

  if (stmts.length === 0) {
    return errorJson('No valid settings provided.', 400);
  }

  await env.DB.batch(stmts);
  return json({
    ok: true,
    ...(allowedOrigins !== undefined ? { allowedOrigins } : {}),
    ...(doctorCanEditFee !== undefined ? { doctorCanEditFee: Boolean(doctorCanEditFee) } : {}),
  });
};

export const onRequestDelete: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env, ['super_admin', 'admin']);
  if ('response' in auth) return auth.response;

  const { clinicId } = auth.session;
  await env.DB.prepare(
    `UPDATE clinics
     SET api_key_hash = NULL, api_key_prefix = NULL, api_key_created_at = NULL, updated_at = datetime('now')
     WHERE id = ?`
  )
    .bind(clinicId)
    .run();

  return json({ ok: true, hasApiKey: false, apiKeyPrefix: '', apiKeyCreatedAt: '' });
};
