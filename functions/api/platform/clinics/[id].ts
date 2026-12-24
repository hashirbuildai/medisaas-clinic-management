import { PagesFunction } from '../../_types';
import {
  cleanStr,
  ensureUniqueClinicSlug,
  errorJson,
  generateClinicApiKey,
  hashPassword,
  isValidHexColor,
  isValidIsoDate,
  isValidLogoDataUrl,
  isValidVideoUrl,
  json,
  normalizeClinicStatus,
  parseJsonBody,
  requireAuth,
  sha256Hex,
} from '../../_lib';

export const onRequestPatch: PagesFunction<{ id: string }> = async ({ request, env, params }) => {
  const auth = await requireAuth(request, env, ['platform_admin']);
  if ('response' in auth) return auth.response;

  const clinicId = cleanStr(params.id, 80);
  if (!clinicId || clinicId === 'platform') {
    return errorJson('Cannot modify platform tenant.', 400);
  }

  const body = await parseJsonBody(request);
  if (!body) return errorJson('Invalid JSON payload.', 400);

  const existing = await env.DB.prepare(
    `SELECT id, name, slug, owner_name, email, phone, city, plan, billing_cycle, status,
            primary_color, logo_data_url, custom_domain, COALESCE(website_enabled, 0) AS website_enabled,
            COALESCE(allowed_origins, '') AS allowed_origins, expires_at
     FROM clinics WHERE id = ?`
  )
    .bind(clinicId)
    .first<{
      id: string;
      name: string;
      slug: string | null;
      owner_name: string;
      email: string;
      phone: string;
      city: string;
      plan: string;
      billing_cycle: string;
      status: string;
      primary_color: string;
      logo_data_url: string;
      custom_domain: string;
      website_enabled: number;
      allowed_origins: string;
      expires_at: string | null;
    }>();
  if (!existing) return errorJson('Clinic not found.', 404);

  // Action 1: Reset Super Admin Password
  if (typeof body.resetPassword === 'string' && body.resetPassword.length >= 6) {
    const hash = await hashPassword(body.resetPassword);
    const superUser = await env.DB.prepare(
      "SELECT id, username, email FROM users WHERE clinic_id = ? AND lower(role) = 'super_admin' ORDER BY created_at ASC LIMIT 1"
    )
      .bind(clinicId)
      .first<{ id: string; username: string | null; email: string }>();

    if (!superUser) return errorJson('No Super Admin found for this clinic.', 404);

    await env.DB.prepare(
      'UPDATE users SET password_hash = ?, must_change_password = 1, active = 1 WHERE id = ?'
    )
      .bind(hash, superUser.id)
      .run();

    return json({
      ok: true,
      credentials: {
        username: superUser.username || superUser.email,
        email: superUser.email,
        tempPassword: body.resetPassword,
      },
    });
  }

  // Action 1b: Generate / Regenerate Clinic API Key (Platform Admin only)
  if (body.generateApiKey === true) {
    const { plainKey, prefix } = generateClinicApiKey();
    const keyHash = await sha256Hex(plainKey);
    const createdAt = new Date().toISOString();

    await env.DB.prepare(
      "UPDATE clinics SET api_key_hash = ?, api_key_prefix = ?, api_key_created_at = ?, updated_at = datetime('now') WHERE id = ?"
    )
      .bind(keyHash, prefix, createdAt, clinicId)
      .run();

    return json({
      ok: true,
      apiKey: plainKey,
      hasApiKey: true,
      apiKeyPrefix: prefix,
      apiKeyCreatedAt: createdAt,
    });
  }

  // Action 1c: Revoke Clinic API Key
  if (body.revokeApiKey === true) {
    await env.DB.prepare(
      "UPDATE clinics SET api_key_hash = NULL, api_key_prefix = NULL, api_key_created_at = NULL, updated_at = datetime('now') WHERE id = ?"
    )
      .bind(clinicId)
      .run();
    return json({ ok: true, hasApiKey: false, apiKeyPrefix: '', apiKeyCreatedAt: '' });
  }

  // Action 2: Status transition (active | hold | banned | removed; also maps legacy 'suspended' -> 'hold')
  const allowedStatuses = new Set(['active', 'hold', 'banned', 'removed', 'suspended']);
  if (typeof body.status === 'string' && allowedStatuses.has(body.status)) {
    const nextStatus = normalizeClinicStatus(body.status);
    const statements = [
      nextStatus === 'removed'
        ? env.DB.prepare(
            "UPDATE clinics SET status = 'removed', removed_at = datetime('now'), updated_at = datetime('now') WHERE id = ?"
          ).bind(clinicId)
        : env.DB.prepare(
            "UPDATE clinics SET status = ?, removed_at = NULL, updated_at = datetime('now') WHERE id = ?"
          ).bind(nextStatus, clinicId),
    ];

    if (nextStatus === 'removed') {
      statements.push(env.DB.prepare('UPDATE users SET active = 0 WHERE clinic_id = ?').bind(clinicId));
    } else if (nextStatus === 'active' && existing.status === 'removed') {
      statements.push(env.DB.prepare('UPDATE users SET active = 1 WHERE clinic_id = ?').bind(clinicId));
    }

    await env.DB.batch(statements);
    return json({ ok: true, status: nextStatus });
  }

  // Action 3: Edit clinic metadata, website slug/domain & branding
  const hasEditField =
    body.name !== undefined ||
    body.clinicName !== undefined ||
    body.slug !== undefined ||
    body.customDomain !== undefined ||
    body.allowedOrigins !== undefined ||
    body.websiteEnabled !== undefined ||
    body.ownerName !== undefined ||
    body.email !== undefined ||
    body.phone !== undefined ||
    body.city !== undefined ||
    body.plan !== undefined ||
    body.billingCycle !== undefined ||
    body.expiresAt !== undefined ||
    body.primaryColor !== undefined ||
    body.logoDataUrl !== undefined ||
    body.guidanceVideoUrl !== undefined;

  if (!hasEditField) {
    return errorJson('No valid update action specified.', 400);
  }

  const name = cleanStr(body.name ?? body.clinicName, 120) || existing.name;
  const ownerName = cleanStr(body.ownerName, 100) || existing.owner_name;
  const email = (cleanStr(body.email, 120) || existing.email).toLowerCase();
  const phone = cleanStr(body.phone, 40) || existing.phone;
  const city = cleanStr(body.city, 60) || existing.city;
  const plan = ['Starter', 'Growth', 'Pro'].includes(String(body.plan))
    ? String(body.plan)
    : existing.plan;
  const billingCycle = 'monthly';
  const primaryColor = isValidHexColor(body.primaryColor)
    ? String(body.primaryColor).trim()
    : existing.primary_color;
  const logoDataUrl =
    body.logoDataUrl !== undefined
      ? typeof body.logoDataUrl === 'string'
        ? body.logoDataUrl.trim()
        : ''
      : existing.logo_data_url;
  const expiresAt =
    body.expiresAt !== undefined
      ? isValidIsoDate(body.expiresAt)
        ? String(body.expiresAt).trim()
        : null
      : existing.expires_at;
  const guidanceVideoUrl =
    body.guidanceVideoUrl !== undefined ? cleanStr(body.guidanceVideoUrl, 500) : undefined;
  const customDomain =
    body.customDomain !== undefined
      ? cleanStr(body.customDomain, 120)
          .toLowerCase()
          .replace(/^https?:\/\//, '')
          .replace(/\/.*$/, '')
      : String(existing.custom_domain || '');
  const allowedOrigins =
    body.allowedOrigins !== undefined
      ? cleanStr(body.allowedOrigins, 500)
      : String(existing.allowed_origins || '');
  const websiteEnabled =
    body.websiteEnabled !== undefined
      ? body.websiteEnabled
        ? 1
        : 0
      : Number(existing.website_enabled ?? 0);
  const slug =
    body.slug !== undefined || !existing.slug
      ? await ensureUniqueClinicSlug(env, cleanStr(body.slug, 60) || existing.slug || name, clinicId)
      : existing.slug;

  if (!isValidLogoDataUrl(logoDataUrl)) {
    return errorJson('Logo must be a valid PNG, JPG, or WebP image under 2 MB.', 400);
  }
  if (guidanceVideoUrl !== undefined && !isValidVideoUrl(guidanceVideoUrl)) {
    return errorJson('Guidance video URL must start with http:// or https://.', 400);
  }

  const initials =
    name
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || '')
      .join('') || 'MS';

  const stmts = [
    env.DB.prepare(
      `UPDATE clinics
       SET name = ?, slug = ?, owner_name = ?, email = ?, phone = ?, city = ?, plan = ?,
           billing_cycle = ?, primary_color = ?, logo_data_url = ?, custom_domain = ?,
           allowed_origins = ?, website_enabled = ?, expires_at = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).bind(
      name,
      slug,
      ownerName,
      email,
      phone,
      city,
      plan,
      billingCycle,
      primaryColor,
      logoDataUrl,
      customDomain,
      allowedOrigins,
      websiteEnabled,
      expiresAt,
      clinicId
    ),
    guidanceVideoUrl !== undefined
      ? env.DB.prepare(
          `UPDATE settings
           SET clinic_name = ?, slug = ?, logo_initials = ?, owner_name = ?, email = ?, phone = ?,
               city = ?, plan = ?, primary_color = ?, logo_data_url = ?, custom_domain = ?,
               website_enabled = ?, guidance_video_url = ?, updated_at = datetime('now')
           WHERE clinic_id = ?`
        ).bind(
          name,
          slug,
          initials,
          ownerName,
          email,
          phone,
          city,
          plan,
          primaryColor,
          logoDataUrl,
          customDomain,
          websiteEnabled,
          guidanceVideoUrl,
          clinicId
        )
      : env.DB.prepare(
          `UPDATE settings
           SET clinic_name = ?, slug = ?, logo_initials = ?, owner_name = ?, email = ?, phone = ?,
               city = ?, plan = ?, primary_color = ?, logo_data_url = ?, custom_domain = ?,
               website_enabled = ?, updated_at = datetime('now')
           WHERE clinic_id = ?`
        ).bind(
          name,
          slug,
          initials,
          ownerName,
          email,
          phone,
          city,
          plan,
          primaryColor,
          logoDataUrl,
          customDomain,
          websiteEnabled,
          clinicId
        ),
  ];

  await env.DB.batch(stmts);

  return json({
    ok: true,
    clinic: {
      id: clinicId,
      name,
      slug,
      ownerName,
      email,
      phone,
      city,
      plan,
      billingCycle,
      status: normalizeClinicStatus(existing.status),
      primaryColor,
      logoDataUrl,
      customDomain,
      allowedOrigins,
      websiteEnabled: Boolean(websiteEnabled),
      expiresAt,
      guidanceVideoUrl,
    },
  });
};

export const onRequestDelete: PagesFunction<{ id: string }> = async ({ request, env, params }) => {
  const auth = await requireAuth(request, env, ['platform_admin']);
  if ('response' in auth) return auth.response;

  const clinicId = cleanStr(params.id, 80);
  if (!clinicId || clinicId === 'platform') {
    return errorJson('Cannot remove platform tenant.', 400);
  }

  const existing = await env.DB.prepare('SELECT id FROM clinics WHERE id = ?')
    .bind(clinicId)
    .first<{ id: string }>();
  if (!existing) return errorJson('Clinic not found.', 404);

  // Soft-delete tenant in D1 so audit history and orders stay intact while access is fully blocked
  await env.DB.batch([
    env.DB.prepare(
      "UPDATE clinics SET status = 'removed', removed_at = datetime('now'), updated_at = datetime('now') WHERE id = ?"
    ).bind(clinicId),
    env.DB.prepare('UPDATE users SET active = 0 WHERE clinic_id = ?').bind(clinicId),
  ]);

  return json({ ok: true, status: 'removed' });
};
