import { PagesFunction } from '../../_types';
import {
  cleanStr,
  computeExpiryDate,
  ensureUniqueClinicSlug,
  errorJson,
  hashPassword,
  isValidHexColor,
  isValidIsoDate,
  isValidLogoDataUrl,
  isValidVideoUrl,
  json,
  makeId,
  normalizeClinicStatus,
  parseJsonBody,
  requireAuth,
} from '../../_lib';

export const onRequestGet: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env, ['platform_admin']);
  if ('response' in auth) return auth.response;

  const { results } = await env.DB.prepare(
    `SELECT c.id, c.name, c.slug, c.owner_name AS ownerName, c.email, c.phone, c.city, c.plan,
            c.billing_cycle AS billingCycle, c.status, c.primary_color AS primaryColor,
            c.logo_data_url AS logoDataUrl, c.custom_domain AS customDomain,
            COALESCE(c.website_enabled, 1) AS websiteEnabled, c.expires_at AS expiresAt,
            c.api_key_prefix AS apiKeyPrefix, c.api_key_created_at AS apiKeyCreatedAt,
            c.allowed_origins AS allowedOrigins,
            c.removed_at AS removedAt, c.created_at AS createdAt,
            (SELECT s.guidance_video_url FROM settings s WHERE s.clinic_id = c.id LIMIT 1) AS guidanceVideoUrl,
            (SELECT u.username FROM users u WHERE u.clinic_id = c.id AND lower(u.role) = 'super_admin' ORDER BY u.created_at ASC LIMIT 1) AS superAdminUsername,
            (SELECT u.email FROM users u WHERE u.clinic_id = c.id AND lower(u.role) = 'super_admin' ORDER BY u.created_at ASC LIMIT 1) AS superAdminEmail,
            (SELECT COUNT(*) FROM users u WHERE u.clinic_id = c.id) AS usersCount,
            (SELECT COUNT(*) FROM patients p WHERE p.clinic_id = c.id) AS patientsCount
     FROM clinics c
     WHERE c.id != 'platform'
     ORDER BY CASE WHEN c.status = 'removed' THEN 1 ELSE 0 END, c.created_at DESC`
  ).all<Record<string, unknown>>();

  const clinics = results.map((row) => ({
    ...row,
    slug: String(row.slug || ''),
    customDomain: String(row.customDomain || ''),
    websiteEnabled: Boolean(Number(row.websiteEnabled ?? 1)),
    hasApiKey: Boolean(row.apiKeyPrefix),
    apiKeyPrefix: String(row.apiKeyPrefix || ''),
    apiKeyCreatedAt: String(row.apiKeyCreatedAt || ''),
    allowedOrigins: String(row.allowedOrigins || ''),
    status: normalizeClinicStatus(String(row.status || 'active')),
    usersCount: Number(row.usersCount || 0),
    patientsCount: Number(row.patientsCount || 0),
  }));

  return json({ clinics });
};

export const onRequestPost: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env, ['platform_admin']);
  if ('response' in auth) return auth.response;

  const body = await parseJsonBody(request);
  if (!body) return errorJson('Invalid JSON payload.', 400);

  const clinicName = cleanStr(body.clinicName, 120);
  const ownerName = cleanStr(body.ownerName, 100);
  const email = cleanStr(body.email, 120).toLowerCase();
  const phone = cleanStr(body.phone, 40);
  const city = cleanStr(body.city, 60);
  const plan = ['Starter', 'Growth', 'Pro'].includes(String(body.plan)) ? String(body.plan) : 'Growth';
  const billingCycle = 'monthly';
  const primaryColor = isValidHexColor(body.primaryColor) ? String(body.primaryColor).trim() : '#0F766E';
  const rawLogo = typeof body.logoDataUrl === 'string' ? body.logoDataUrl.trim() : '';
  const username = cleanStr(body.username, 60).toLowerCase().replace(/[^a-z0-9._-]/g, '');
  const tempPassword = typeof body.tempPassword === 'string' ? body.tempPassword : '';
  const guidanceVideoUrl = cleanStr(body.guidanceVideoUrl, 500);
  const customDomain = cleanStr(body.customDomain, 120)
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '');
  const requestedSlug = cleanStr(body.slug, 60) || clinicName;
  const expiresAt = isValidIsoDate(body.expiresAt)
    ? String(body.expiresAt).trim()
    : computeExpiryDate('monthly');

  if (!clinicName || !ownerName || !email || !phone || !city) {
    return errorJson('Clinic name, owner, email, phone, and city are required.', 400);
  }
  if (!username || username.length < 4 || tempPassword.length < 6) {
    return errorJson('Username (4+ chars) and temporary password (6+ chars) are required.', 400);
  }
  if (!isValidLogoDataUrl(rawLogo)) {
    return errorJson('Logo must be a valid PNG, JPG, or WebP image under 2 MB.', 400);
  }
  if (!isValidVideoUrl(guidanceVideoUrl)) {
    return errorJson('Guidance video URL must start with http:// or https://.', 400);
  }

  const existing = await env.DB.prepare(
    'SELECT id FROM users WHERE lower(email) = ? OR lower(username) = ?'
  )
    .bind(email, username)
    .first();

  if (existing) {
    return errorJson('A user with this email or username already exists.', 409);
  }

  const clinicId = makeId('clinic');
  const slug = await ensureUniqueClinicSlug(env, requestedSlug);
  const userId = makeId('usr');
  const staffId = makeId('stf');
  const initials =
    clinicName
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || '')
      .join('') || 'MS';
  const passwordHash = await hashPassword(tempPassword);
  const today = new Date().toISOString().slice(0, 10);

  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO clinics (id, name, slug, owner_name, email, phone, address, city, plan, billing_cycle, status, primary_color, logo_data_url, custom_domain, website_enabled, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, '', ?, ?, ?, 'active', ?, ?, ?, 1, ?)`
    ).bind(
      clinicId,
      clinicName,
      slug,
      ownerName,
      email,
      phone,
      city,
      plan,
      billingCycle,
      primaryColor,
      rawLogo,
      customDomain,
      expiresAt
    ),
    env.DB.prepare(
      `INSERT INTO settings (
         clinic_id, clinic_name, slug, logo_initials, owner_name, email, phone, whatsapp_number, address, city, plan, primary_color, logo_data_url, custom_domain, website_enabled, guidance_video_url, guidance_video_title
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?, ?, ?, ?, 1, ?, ?)`
    ).bind(
      clinicId,
      clinicName,
      slug,
      initials,
      ownerName,
      email,
      phone,
      phone,
      city,
      plan,
      primaryColor,
      rawLogo,
      customDomain,
      guidanceVideoUrl,
      `${clinicName} — Getting Started Guide`
    ),
    env.DB.prepare(
      `INSERT INTO users (id, clinic_id, name, username, email, password_hash, role, must_change_password, guidance_seen, active)
       VALUES (?, ?, ?, ?, ?, ?, 'super_admin', 1, 0, 1)`
    ).bind(userId, clinicId, ownerName, username, email, passwordHash),
    env.DB.prepare(
      `INSERT INTO staff (id, clinic_id, name, email, phone, role, shift, joined_date, active)
       VALUES (?, ?, ?, ?, ?, 'super_admin', '09:00 AM – 06:00 PM', ?, 1)`
    ).bind(staffId, clinicId, ownerName, email, phone, today),
  ]);

  return json(
    {
      ok: true,
      clinic: {
        id: clinicId,
        name: clinicName,
        slug,
        ownerName,
        email,
        phone,
        city,
        plan,
        billingCycle,
        status: 'active',
        primaryColor,
        logoDataUrl: rawLogo,
        customDomain,
        websiteEnabled: true,
        guidanceVideoUrl,
        expiresAt,
        superAdminUsername: username,
        superAdminEmail: email,
        usersCount: 1,
        patientsCount: 0,
        createdAt: today,
      },
      credentials: {
        username,
        email,
        tempPassword,
        slug,
        softwareLoginPath: `#/software/${slug}/login`,
        websitePath: `#/clinic/${slug}`,
        aiBookingPath: `#/clinic/${slug}?book=1`,
      },
    },
    201
  );
};
