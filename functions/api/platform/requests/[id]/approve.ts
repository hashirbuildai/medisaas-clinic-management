import { PagesFunction } from '../../../_types';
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
  parseJsonBody,
  requireAuth,
} from '../../../_lib';

export const onRequestPost: PagesFunction<{ id: string }> = async ({ request, env, params }) => {
  const auth = await requireAuth(request, env, ['platform_admin']);
  if ('response' in auth) return auth.response;

  const reqId = cleanStr(params.id, 80);
  const body = await parseJsonBody(request);
  if (!body) return errorJson('Invalid JSON payload.', 400);

  const subReq = await env.DB.prepare('SELECT * FROM subscription_requests WHERE id = ?')
    .bind(reqId)
    .first<{
      id: string;
      clinic_name: string;
      owner_name: string;
      email: string;
      phone: string;
      city: string;
      plan: string;
      billing_cycle: string;
      status: string;
      request_type?: string | null;
      clinic_id?: string | null;
      from_plan?: string | null;
      to_plan?: string | null;
    }>();

  if (!subReq) return errorJson('Subscription request not found.', 404);
  if (subReq.status === 'Approved') return errorJson('Request is already approved.', 409);

  // Branch A: Plan upgrade / downgrade request for an existing clinic
  if (subReq.request_type === 'upgrade' && subReq.clinic_id) {
    const targetPlan = ['Starter', 'Growth', 'Pro'].includes(String(body.plan || subReq.to_plan || subReq.plan))
      ? String(body.plan || subReq.to_plan || subReq.plan)
      : subReq.plan;

    const existingClinic = await env.DB.prepare(
      'SELECT id, name, slug, expires_at, plan, COALESCE(website_enabled, 0) AS website_enabled FROM clinics WHERE id = ? LIMIT 1'
    )
      .bind(subReq.clinic_id)
      .first<{
        id: string;
        name: string;
        slug: string | null;
        expires_at: string | null;
        plan: string;
        website_enabled: number;
      }>();

    if (!existingClinic) {
      return errorJson('Target clinic not found for this upgrade request.', 404);
    }

    const baseDate =
      existingClinic.expires_at && new Date(existingClinic.expires_at).getTime() > Date.now()
        ? existingClinic.expires_at
        : undefined;
    const nextExpiry = isValidIsoDate(body.expiresAt)
      ? String(body.expiresAt).trim()
      : computeExpiryDate('monthly', baseDate);
    const websiteEnabled = Number(existingClinic.website_enabled ?? 0) === 1;

    await env.DB.batch([
      env.DB.prepare(
        `UPDATE clinics SET plan = ?, billing_cycle = 'monthly', expires_at = ?, updated_at = datetime('now') WHERE id = ?`
      ).bind(targetPlan, nextExpiry, existingClinic.id),
      env.DB.prepare(
        `UPDATE settings SET plan = ?, updated_at = datetime('now') WHERE clinic_id = ?`
      ).bind(targetPlan, existingClinic.id),
      env.DB.prepare(
        `UPDATE subscription_requests SET status = 'Approved', reject_reason = '', reviewed_by = ?, reviewed_at = datetime('now') WHERE id = ?`
      ).bind(auth.session.name, reqId),
    ]);

    return json({
      ok: true,
      upgraded: true,
      clinicId: existingClinic.id,
      clinicName: existingClinic.name,
      slug: existingClinic.slug || '',
      plan: targetPlan,
      websiteEnabled,
      expiresAt: nextExpiry,
    });
  }

  // Branch B: New clinic purchase & provisioning
  const clinicName = cleanStr(body.clinicName, 120) || subReq.clinic_name;
  const ownerName = cleanStr(body.ownerName, 100) || subReq.owner_name;
  const email = (cleanStr(body.email, 120) || subReq.email).toLowerCase();
  const phone = cleanStr(body.phone, 40) || subReq.phone;
  const city = cleanStr(body.city, 60) || subReq.city;
  const plan = ['Starter', 'Growth', 'Pro'].includes(String(body.plan)) ? String(body.plan) : subReq.plan;
  const billingCycle = 'monthly';
  const primaryColor = isValidHexColor(body.primaryColor) ? String(body.primaryColor).trim() : '#0F766E';
  const rawLogo = typeof body.logoDataUrl === 'string' ? body.logoDataUrl.trim() : '';
  const guidanceVideoUrl = cleanStr(body.guidanceVideoUrl, 500);
  const customDomain = cleanStr(body.customDomain, 120)
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '');
  const requestedSlug = cleanStr(body.slug, 60) || clinicName;
  const expiresAt = isValidIsoDate(body.expiresAt)
    ? String(body.expiresAt).trim()
    : computeExpiryDate('monthly');

  if (!isValidLogoDataUrl(rawLogo)) {
    return errorJson('Logo must be a valid PNG, JPG, or WebP image under 2 MB.', 400);
  }
  if (!isValidVideoUrl(guidanceVideoUrl)) {
    return errorJson('Guidance video URL must start with http:// or https://.', 400);
  }

  const username = cleanStr(body.username, 60).toLowerCase().replace(/[^a-z0-9._-]/g, '');
  const tempPassword = typeof body.tempPassword === 'string' ? body.tempPassword : '';
  if (!username || username.length < 4) {
    return errorJson('Super Admin username must be at least 4 characters.', 400);
  }
  if (tempPassword.length < 6) {
    return errorJson('Temporary password must be at least 6 characters.', 400);
  }

  const existingUser = await env.DB.prepare(
    'SELECT id FROM users WHERE lower(email) = ? OR lower(username) = ?'
  )
    .bind(email, username)
    .first();

  if (existingUser) {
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
       VALUES (?, ?, ?, ?, ?, ?, '', ?, ?, ?, 'active', ?, ?, ?, 0, ?)`
    ).bind(clinicId, clinicName, slug, ownerName, email, phone, city, plan, billingCycle, primaryColor, rawLogo, customDomain, expiresAt),
    env.DB.prepare(
      `INSERT INTO settings (
         clinic_id, clinic_name, slug, logo_initials, owner_name, email, phone, whatsapp_number, address, city, plan, primary_color, logo_data_url, custom_domain, website_enabled, guidance_video_url, guidance_video_title
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?, ?, ?, ?, 0, ?, ?)`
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
    env.DB.prepare(
      `UPDATE subscription_requests
       SET status = 'Approved', reviewed_by = ?, reviewed_at = datetime('now'), created_clinic_id = ?
       WHERE id = ?`
    ).bind(auth.session.name, clinicId, reqId),
  ]);

  return json({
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
      websiteEnabled: false,
      hasApiKey: false,
      apiKeyPrefix: '',
      allowedOrigins: '',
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
    },
  });
};
