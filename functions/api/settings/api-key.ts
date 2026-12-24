import { PagesFunction } from '../_types';
import {
  cleanStr,
  errorJson,
  json,
  parseJsonBody,
  requireAuth,
} from '../_lib';

export const onRequestPost: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env, ['platform_admin', 'super_admin', 'admin']);
  if ('response' in auth) return auth.response;

  return errorJson(
    'Ask MediSaaS platform admin to generate your API key from Platform Admin → Clinics → Website API.',
    403
  );
};

export const onRequestPatch: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env, ['super_admin', 'admin']);
  if ('response' in auth) return auth.response;

  const body = await parseJsonBody(request);
  if (!body) return errorJson('Invalid JSON payload.', 400);

  const { clinicId } = auth.session;
  const doctorCanEditFee =
    body.doctorCanEditFee !== undefined ? (body.doctorCanEditFee ? 1 : 0) : undefined;

  if (doctorCanEditFee === undefined) {
    return errorJson(
      'Allowed domain and API key settings are managed by MediSaaS Platform Admin.',
      403
    );
  }

  await env.DB.batch([
    env.DB.prepare(
      "UPDATE clinics SET doctor_can_edit_fee = ?, updated_at = datetime('now') WHERE id = ?"
    ).bind(doctorCanEditFee, clinicId),
    env.DB.prepare(
      "UPDATE settings SET doctor_can_edit_fee = ?, updated_at = datetime('now') WHERE clinic_id = ?"
    ).bind(doctorCanEditFee, clinicId),
  ]);

  return json({
    ok: true,
    doctorCanEditFee: Boolean(doctorCanEditFee),
  });
};

export const onRequestDelete: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env, ['platform_admin', 'super_admin', 'admin']);
  if ('response' in auth) return auth.response;

  return errorJson(
    'Ask MediSaaS platform admin to revoke or regenerate your API key.',
    403
  );
};

