import { PagesFunction } from '../_types';
import {
  cleanStr,
  ensureUniqueClinicSlug,
  errorJson,
  isSafeHttpUrl,
  isValidHexColor,
  isValidLogoDataUrl,
  isValidPublicImageUrl,
  json,
  makeId,
  parseJsonArray,
  parseJsonBody,
  parseJsonObjectArray,
  requireAuth,
} from '../_lib';

export const onRequestGet: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env);
  if ('response' in auth) return auth.response;

  const { clinicId } = auth.session;
  const row = await env.DB.prepare(
    `SELECT clinic_name, slug, logo_initials, owner_name, email, phone, whatsapp_number, address, city, plan, primary_color,
            open_time, close_time, working_days, default_consultation_fee, follow_up_fee,
            emergency_fee, tax_percent, receipt_footer, registration_no, logo_data_url,
            tagline, about, maps_url, cover_image_url, gallery_json, faqs_json, reviews_json,
            website_enabled, custom_domain, guidance_video_url, guidance_video_title, guidance_video_file_key,
            COALESCE(advance_threshold, 5000) AS advance_threshold,
            COALESCE(advance_percent, 5) AS advance_percent,
            COALESCE(advance_payment_details, '') AS advance_payment_details
     FROM settings WHERE clinic_id = ?`
  )
    .bind(clinicId)
    .first<Record<string, unknown>>();

  if (!row) return errorJson('Settings not found.', 404);

  const clinicRow = await env.DB.prepare(
    `SELECT slug, plan, custom_domain, website_enabled, expires_at,
            api_key_prefix, api_key_created_at, allowed_origins,
            COALESCE(doctor_can_edit_fee, 1) AS doctor_can_edit_fee
     FROM clinics WHERE id = ? LIMIT 1`
  )
    .bind(clinicId)
    .first<{
      slug: string | null;
      plan: string;
      custom_domain: string;
      website_enabled: number;
      expires_at: string | null;
      api_key_prefix: string | null;
      api_key_created_at: string | null;
      allowed_origins: string | null;
      doctor_can_edit_fee: number;
    }>();

  const { results: serviceRows } = await env.DB.prepare(
    `SELECT id, name, description, price_pkr AS pricePkr, duration_min AS durationMin, active, sort_order AS sortOrder
     FROM services WHERE clinic_id = ? ORDER BY sort_order ASC, name ASC`
  )
    .bind(clinicId)
    .all<Record<string, unknown>>();

  return json({
    settings: {
      clinicName: String(row.clinic_name || ''),
      slug: String(clinicRow?.slug || row.slug || ''),
      logoInitials: String(row.logo_initials || 'MS'),
      logoDataUrl: String(row.logo_data_url || ''),
      primaryColor: String(row.primary_color || '#0F766E'),
      ownerName: String(row.owner_name || ''),
      email: String(row.email || ''),
      phone: String(row.phone || ''),
      whatsappNumber: String(row.whatsapp_number || ''),
      address: String(row.address || ''),
      city: String(row.city || ''),
      plan: String(clinicRow?.plan || row.plan || 'Growth'),
      openTime: String(row.open_time || '09:00'),
      closeTime: String(row.close_time || '21:00'),
      workingDays: parseJsonArray(row.working_days),
      defaultConsultationFee: Number(row.default_consultation_fee || 2000),
      followUpFee: Number(row.follow_up_fee || 1000),
      emergencyFee: Number(row.emergency_fee || 3500),
      taxPercent: Number(row.tax_percent || 0),
      receiptFooter: String(row.receipt_footer || ''),
      registrationNo: String(row.registration_no || ''),
      tagline: String(row.tagline || ''),
      about: String(row.about || ''),
      mapsUrl: String(row.maps_url || ''),
      coverImageUrl: String(row.cover_image_url || ''),
      gallery: parseJsonObjectArray<{ id: string; url: string; caption?: string }>(row.gallery_json),
      faqs: parseJsonObjectArray<{ q: string; a: string }>(row.faqs_json),
      reviews: parseJsonObjectArray<{ author: string; rating: number; text: string; isDemo?: boolean }>(
        row.reviews_json
      ),
      websiteEnabled: Boolean(Number(clinicRow?.website_enabled ?? row.website_enabled ?? 0)),
      customDomain: String(clinicRow?.custom_domain ?? row.custom_domain ?? ''),
      expiresAt: clinicRow?.expires_at || undefined,
      hasApiKey: Boolean(clinicRow?.api_key_prefix),
      apiKeyPrefix: String(clinicRow?.api_key_prefix || ''),
      apiKeyCreatedAt: String(clinicRow?.api_key_created_at || ''),
      allowedOrigins: String(clinicRow?.allowed_origins || ''),
      doctorCanEditFee: Boolean(Number(clinicRow?.doctor_can_edit_fee ?? 1)),
      services: (serviceRows || []).map((s) => ({
        id: String(s.id),
        name: String(s.name),
        description: String(s.description || ''),
        pricePkr: Number(s.pricePkr || 0),
        durationMin: Number(s.durationMin || 20),
        active: Boolean(Number(s.active ?? 1)),
      })),
      guidanceVideoUrl: String(row.guidance_video_url || ''),
      guidanceVideoTitle: String(row.guidance_video_title || 'Getting Started with MediSaaS'),
      guidanceVideoHasFile: Boolean(row.guidance_video_file_key),
      advanceThreshold: Math.max(0, Number(row.advance_threshold ?? 5000)),
      advancePercent: Math.max(1, Math.min(50, Number(row.advance_percent ?? 5))),
      advancePaymentDetails: String(row.advance_payment_details || ''),
    },
  });
};

export const onRequestPut: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env, ['platform_admin', 'super_admin', 'admin']);
  if ('response' in auth) return auth.response;

  const body = await parseJsonBody(request);
  if (!body) return errorJson('Invalid JSON payload.', 400);

  const { clinicId } = auth.session;
  const currentClinic = await env.DB.prepare(
    'SELECT plan, slug, COALESCE(website_enabled, 0) AS website_enabled, COALESCE(allowed_origins, \'\') AS allowed_origins, COALESCE(custom_domain, \'\') AS custom_domain FROM clinics WHERE id = ? LIMIT 1'
  )
    .bind(clinicId)
    .first<{
      plan: string;
      slug: string | null;
      website_enabled: number;
      allowed_origins: string;
      custom_domain: string;
    }>();

  const isPlatformAdminUser = auth.session.role === 'platform_admin';
  const clinicName = cleanStr(body.clinicName, 120);
  const logoInitials = (cleanStr(body.logoInitials, 3) || 'MS').toUpperCase();
  const ownerName = cleanStr(body.ownerName, 100);
  const email = cleanStr(body.email, 120);
  const phone = cleanStr(body.phone, 40);
  const whatsappNumber = cleanStr(body.whatsappNumber, 30);
  const address = cleanStr(body.address, 240);
  const city = cleanStr(body.city, 60);
  // Prevent non-platform admins from self-upgrading plan tier
  const plan =
    isPlatformAdminUser && ['Starter', 'Growth', 'Pro'].includes(String(body.plan))
      ? String(body.plan)
      : currentClinic?.plan || 'Growth';
  const primaryColor = isValidHexColor(body.primaryColor) ? String(body.primaryColor).trim() : '#0F766E';
  const openTime = cleanStr(body.openTime, 10) || '09:00';
  const closeTime = cleanStr(body.closeTime, 10) || '21:00';
  const workingDays = parseJsonArray(body.workingDays);
  const defaultFee = Math.max(0, Number(body.defaultConsultationFee) || 2000);
  const followUpFee = Math.max(0, Number(body.followUpFee) || 1000);
  const emergencyFee = Math.max(0, Number(body.emergencyFee) || 3500);
  const taxPercent = Math.max(0, Math.min(50, Number(body.taxPercent) || 0));
  const receiptFooter = cleanStr(body.receiptFooter, 350);
  const registrationNo = cleanStr(body.registrationNo, 60);
  const tagline = cleanStr(body.tagline, 180);
  const about = cleanStr(body.about, 1200);
  const mapsUrl = cleanStr(body.mapsUrl, 500);
  const coverImageUrl = typeof body.coverImageUrl === 'string' ? body.coverImageUrl.trim() : '';
  const customDomain = isPlatformAdminUser
    ? cleanStr(body.customDomain, 120)
        .toLowerCase()
        .replace(/^https?:\/\//, '')
        .replace(/\/.*$/, '')
    : currentClinic?.custom_domain || '';
  const websiteEnabled = isPlatformAdminUser
    ? body.websiteEnabled === undefined
      ? Number(currentClinic?.website_enabled ?? 0)
      : body.websiteEnabled
        ? 1
        : 0
    : Number(currentClinic?.website_enabled ?? 0);
  const allowedOrigins =
    isPlatformAdminUser && body.allowedOrigins !== undefined
      ? cleanStr(String(body.allowedOrigins), 600)
      : undefined;
  const doctorCanEditFee =
    body.doctorCanEditFee !== undefined ? (body.doctorCanEditFee ? 1 : 0) : undefined;
  const guidanceVideoUrl = cleanStr(body.guidanceVideoUrl, 500);
  const guidanceVideoTitle = cleanStr(body.guidanceVideoTitle, 160) || 'Getting Started with MediSaaS';
  const advanceThreshold =
    body.advanceThreshold !== undefined
      ? Math.max(0, Math.round(Number(body.advanceThreshold) || 0))
      : undefined;
  const advancePercent =
    body.advancePercent !== undefined
      ? Math.max(1, Math.min(50, Number(body.advancePercent) || 5))
      : undefined;
  const advancePaymentDetails =
    body.advancePaymentDetails !== undefined ? cleanStr(String(body.advancePaymentDetails), 800) : undefined;
  const rawLogo = typeof body.logoDataUrl === 'string' ? body.logoDataUrl.trim() : '';

  if (!isValidLogoDataUrl(rawLogo)) {
    return errorJson('Logo must be a valid PNG, JPG, or WebP image under 2 MB.', 400);
  }
  if (!isValidPublicImageUrl(coverImageUrl)) {
    return errorJson('Cover image must be a valid image URL or PNG/JPG/WebP upload.', 400);
  }
  if (mapsUrl && !isSafeHttpUrl(mapsUrl)) {
    return errorJson('Maps link must start with https:// or http://.', 400);
  }
  if (!clinicName) return errorJson('Clinic name is required.', 400);

  const desiredSlug = isPlatformAdminUser
    ? cleanStr(body.slug, 60) || currentClinic?.slug || clinicName
    : currentClinic?.slug || clinicName;
  const slug = await ensureUniqueClinicSlug(env, desiredSlug, clinicId);

  const gallery = Array.isArray(body.gallery)
    ? body.gallery
        .slice(0, 12)
        .map((g: Record<string, unknown>, idx: number) => ({
          id: cleanStr(g?.id, 40) || `gal_${idx + 1}`,
          url: typeof g?.url === 'string' ? g.url.trim() : '',
          caption: cleanStr(g?.caption, 120),
        }))
        .filter((g) => g.url && isValidPublicImageUrl(g.url))
    : [];

  const faqs = Array.isArray(body.faqs)
    ? body.faqs
        .slice(0, 12)
        .map((f: Record<string, unknown>) => ({
          q: cleanStr(f?.q, 200),
          a: cleanStr(f?.a, 500),
        }))
        .filter((f) => f.q && f.a)
    : undefined;

  const reviews = Array.isArray(body.reviews)
    ? body.reviews
        .slice(0, 12)
        .map((r: Record<string, unknown>) => ({
          author: cleanStr(r?.author, 80),
          rating: Math.max(1, Math.min(5, Math.round(Number(r?.rating) || 5))),
          text: cleanStr(r?.text, 350),
          isDemo: Boolean(r?.isDemo),
        }))
        .filter((r) => r.author && r.text)
    : undefined;

  const stmts = [
    env.DB.prepare(
      `UPDATE settings
       SET clinic_name = ?, slug = ?, logo_initials = ?, logo_data_url = ?, primary_color = ?,
           owner_name = ?, email = ?, phone = ?, whatsapp_number = ?, address = ?, city = ?, plan = ?,
           open_time = ?, close_time = ?, working_days = ?, default_consultation_fee = ?, follow_up_fee = ?,
           emergency_fee = ?, tax_percent = ?, receipt_footer = ?, registration_no = ?,
           tagline = ?, about = ?, maps_url = ?, cover_image_url = ?, gallery_json = ?,
           faqs_json = COALESCE(?, faqs_json), reviews_json = COALESCE(?, reviews_json),
           website_enabled = ?, custom_domain = ?,
           doctor_can_edit_fee = COALESCE(?, doctor_can_edit_fee),
           guidance_video_url = ?, guidance_video_title = ?,
           advance_threshold = COALESCE(?, advance_threshold),
           advance_percent = COALESCE(?, advance_percent),
           advance_payment_details = COALESCE(?, advance_payment_details),
           updated_at = datetime('now')
       WHERE clinic_id = ?`
    ).bind(
      clinicName,
      slug,
      logoInitials,
      rawLogo,
      primaryColor,
      ownerName,
      email,
      phone,
      whatsappNumber,
      address,
      city,
      plan,
      openTime,
      closeTime,
      JSON.stringify(workingDays),
      defaultFee,
      followUpFee,
      emergencyFee,
      taxPercent,
      receiptFooter,
      registrationNo,
      tagline,
      about,
      mapsUrl,
      coverImageUrl,
      JSON.stringify(gallery),
      faqs !== undefined ? JSON.stringify(faqs) : null,
      reviews !== undefined ? JSON.stringify(reviews) : null,
      websiteEnabled,
      customDomain,
      doctorCanEditFee !== undefined ? doctorCanEditFee : null,
      guidanceVideoUrl,
      guidanceVideoTitle,
      advanceThreshold !== undefined ? advanceThreshold : null,
      advancePercent !== undefined ? advancePercent : null,
      advancePaymentDetails !== undefined ? advancePaymentDetails : null,
      clinicId
    ),
    env.DB.prepare(
      `UPDATE clinics
       SET name = ?, slug = ?, owner_name = ?, city = ?, address = ?, phone = ?, plan = ?,
           primary_color = ?, logo_data_url = ?, custom_domain = ?, website_enabled = ?,
           allowed_origins = COALESCE(?, allowed_origins),
           doctor_can_edit_fee = COALESCE(?, doctor_can_edit_fee),
           updated_at = datetime('now')
       WHERE id = ?`
    ).bind(
      clinicName,
      slug,
      ownerName,
      city,
      address,
      phone,
      plan,
      primaryColor,
      rawLogo,
      customDomain,
      websiteEnabled,
      allowedOrigins !== undefined ? allowedOrigins : null,
      doctorCanEditFee !== undefined ? doctorCanEditFee : null,
      clinicId
    ),
  ];

  // Sync clinic services list if provided
  if (Array.isArray(body.services)) {
    stmts.push(env.DB.prepare('DELETE FROM services WHERE clinic_id = ?').bind(clinicId));
    body.services.slice(0, 30).forEach((raw: Record<string, unknown>, idx: number) => {
      const name = cleanStr(raw?.name, 100);
      if (!name) return;
      const id = cleanStr(raw?.id, 60) || makeId('srv');
      const description = cleanStr(raw?.description, 260);
      const pricePkr = Math.max(0, Math.round(Number(raw?.pricePkr) || 0));
      const durationMin = Math.max(5, Math.min(180, Math.round(Number(raw?.durationMin) || 20)));
      const active = raw?.active === undefined ? 1 : raw?.active ? 1 : 0;
      stmts.push(
        env.DB.prepare(
          `INSERT INTO services (id, clinic_id, name, description, price_pkr, duration_min, active, sort_order)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        ).bind(id, clinicId, name, description, pricePkr, durationMin, active, idx + 1)
      );
    });
  }

  await env.DB.batch(stmts);
  return json({ ok: true, slug });
};
