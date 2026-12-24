import {
  cleanStr,
  DEFAULT_ADVANCE_PAYMENT_DETAILS,
  DEFAULT_ADVANCE_PERCENT,
  DEFAULT_ADVANCE_THRESHOLD,
  isProPlan,
  parseJsonArray,
  parseJsonObjectArray,
  publicJson,
  publicOptions,
  validatePublicApiAccess,
} from '../../../_lib';
import { PagesFunction } from '../../../_types';

export const onRequestOptions: PagesFunction = async ({ request }) => publicOptions(request);

export const onRequestGet: PagesFunction<{ slug: string }> = async ({ request, env, params }) => {
  const slug = cleanStr(params.slug, 80).toLowerCase();
  if (!slug || !/^[a-z0-9-]+$/.test(slug)) {
    return publicJson({ error: 'Invalid clinic address.' }, request, 400);
  }

  const clinic = await env.DB.prepare(
    `SELECT id, name, slug, city, plan, status, primary_color, logo_data_url,
            custom_domain, website_enabled, phone, address, api_key_hash, allowed_origins
     FROM clinics
     WHERE lower(slug) = ? AND id != 'platform' AND status != 'removed'
     LIMIT 1`
  )
    .bind(slug)
    .first<Record<string, unknown>>();

  if (!clinic) {
    return publicJson({ error: 'Clinic website not found.' }, request, 404);
  }

  const clinicId = String(clinic.id);
  const access = await validatePublicApiAccess(
    request,
    env,
    {
      id: clinicId,
      slug: String(clinic.slug || slug),
      api_key_hash: clinic.api_key_hash ? String(clinic.api_key_hash) : null,
      allowed_origins: clinic.allowed_origins ? String(clinic.allowed_origins) : '',
    },
    `clinic:${slug}`
  );
  if (!access.ok) return access.response;
  const plan = String(clinic.plan || 'Starter');
  const proEnabled = isProPlan(plan);
  const clinicActive = String(clinic.status || 'active').toLowerCase() === 'active';
  const websiteEnabled = Boolean(Number(clinic.website_enabled ?? 0));

  // Strictly public, non-PII response when clinic is not on Pro or website disabled
  if (!proEnabled || !websiteEnabled || !clinicActive) {
    return publicJson(
      {
        clinic: {
          slug: String(clinic.slug || slug),
          name: String(clinic.name || ''),
          city: String(clinic.city || ''),
          primaryColor: String(clinic.primary_color || '#0F766E'),
          logoDataUrl: String(clinic.logo_data_url || ''),
          plan,
          proEnabled,
          websiteEnabled,
          clinicActive,
          upgradeRequired: !proEnabled,
        },
        services: [],
        doctors: [],
        gallery: [],
        faqs: [],
        reviews: [],
      },
      request
    );
  }

  const settings = await env.DB.prepare(
    `SELECT clinic_name, logo_initials, logo_data_url, primary_color, phone, whatsapp_number,
            address, city, open_time, close_time, working_days, tagline, about, maps_url,
            cover_image_url, gallery_json, faqs_json, reviews_json, custom_domain, registration_no,
            COALESCE(advance_threshold, 5000) AS advance_threshold,
            COALESCE(advance_percent, 5) AS advance_percent,
            COALESCE(advance_payment_details, '') AS advance_payment_details
     FROM settings WHERE clinic_id = ? LIMIT 1`
  )
    .bind(clinicId)
    .first<Record<string, unknown>>();

  const { results: serviceRows } = await env.DB.prepare(
    `SELECT id, name, description, price_pkr AS pricePkr, duration_min AS durationMin
     FROM services WHERE clinic_id = ? AND active = 1 ORDER BY sort_order ASC, name ASC`
  )
    .bind(clinicId)
    .all<Record<string, unknown>>();

  const { results: doctorRows } = await env.DB.prepare(
    `SELECT id, name, specialty, qualification, bio, fee, room, days, start_time AS startTime,
            end_time AS endTime, avatar_url AS avatarUrl, available, max_tokens_per_day AS maxTokensPerDay
     FROM doctors
     WHERE clinic_id = ? AND COALESCE(show_on_website, 1) = 1
     ORDER BY available DESC, name ASC`
  )
    .bind(clinicId)
    .all<Record<string, unknown>>();

  const phone = String(settings?.phone || clinic.phone || '');
  const whatsappRaw = String(settings?.whatsapp_number || phone).replace(/\D/g, '');
  const whatsappNumber = whatsappRaw.startsWith('0') ? `92${whatsappRaw.slice(1)}` : whatsappRaw;

  return publicJson(
    {
      clinic: {
        slug: String(clinic.slug || slug),
        name: String(settings?.clinic_name || clinic.name || ''),
        logoInitials: String(settings?.logo_initials || 'MS'),
        logoDataUrl: String(settings?.logo_data_url || clinic.logo_data_url || ''),
        primaryColor: String(settings?.primary_color || clinic.primary_color || '#0F766E'),
        tagline: String(settings?.tagline || ''),
        about: String(settings?.about || ''),
        city: String(settings?.city || clinic.city || ''),
        address: String(settings?.address || clinic.address || ''),
        phone,
        whatsappNumber,
        mapsUrl: String(settings?.maps_url || ''),
        coverImageUrl: String(settings?.cover_image_url || ''),
        openTime: String(settings?.open_time || '09:00'),
        closeTime: String(settings?.close_time || '21:00'),
        workingDays: parseJsonArray(settings?.working_days),
        registrationNo: String(settings?.registration_no || ''),
        customDomain: String(settings?.custom_domain || clinic.custom_domain || ''),
        plan,
        proEnabled: true,
        websiteEnabled: true,
        clinicActive: true,
        upgradeRequired: false,
        advanceConfig: {
          threshold: Number(settings?.advance_threshold ?? DEFAULT_ADVANCE_THRESHOLD),
          percent: Number(settings?.advance_percent ?? DEFAULT_ADVANCE_PERCENT),
          paymentDetails:
            String(settings?.advance_payment_details || '').trim() ||
            DEFAULT_ADVANCE_PAYMENT_DETAILS,
        },
      },
      services: (serviceRows || []).map((s) => ({
        id: String(s.id),
        name: String(s.name),
        description: String(s.description || ''),
        pricePkr: Number(s.pricePkr || 0),
        durationMin: Number(s.durationMin || 20),
      })),
      doctors: (doctorRows || []).map((d) => ({
        id: String(d.id),
        name: String(d.name),
        specialty: String(d.specialty),
        qualification: String(d.qualification || 'MBBS'),
        bio: String(d.bio || ''),
        fee: Number(d.fee || 0),
        room: String(d.room || ''),
        days: parseJsonArray(d.days),
        startTime: String(d.startTime || '09:00'),
        endTime: String(d.endTime || '17:00'),
        avatarUrl: d.avatarUrl ? String(d.avatarUrl) : undefined,
        available: Boolean(Number(d.available)),
        maxTokensPerDay: Number(d.maxTokensPerDay || 25),
      })),
      gallery: parseJsonObjectArray<{ id: string; url: string; caption?: string }>(settings?.gallery_json),
      faqs: parseJsonObjectArray<{ q: string; a: string }>(settings?.faqs_json),
      reviews: parseJsonObjectArray<{ author: string; rating: number; text: string; isDemo?: boolean }>(
        settings?.reviews_json
      ),
    },
    request
  );
};
