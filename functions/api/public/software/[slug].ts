import { PagesFunction } from '../../_types';
import { cleanStr, normalizeClinicStatus, publicJson, publicOptions } from '../../_lib';

export const onRequestOptions: PagesFunction = async ({ request }) => publicOptions(request);

export const onRequestGet: PagesFunction<{ slug: string }> = async ({ request, env, params }) => {
  const slug = cleanStr(params.slug, 80).toLowerCase();
  if (!slug || !/^[a-z0-9-]+$/.test(slug)) {
    return publicJson({ error: 'Invalid clinic software link.' }, request, 400);
  }

  const clinic = await env.DB.prepare(
    `SELECT c.id, c.slug, c.name, c.city, c.primary_color, c.logo_data_url, c.status,
            (SELECT s.logo_initials FROM settings s WHERE s.clinic_id = c.id LIMIT 1) AS logo_initials
     FROM clinics c
     WHERE lower(c.slug) = ? AND c.id != 'platform'
     LIMIT 1`
  )
    .bind(slug)
    .first<{
      id: string;
      slug: string;
      name: string;
      city: string;
      primary_color: string;
      logo_data_url: string;
      logo_initials: string | null;
      status: string;
    }>();

  if (!clinic) {
    return publicJson({ error: 'Clinic software portal not found.' }, request, 404);
  }

  const initials =
    clinic.logo_initials ||
    clinic.name
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || '')
      .join('') ||
    'MS';

  return publicJson(
    {
      clinic: {
        slug: clinic.slug,
        name: clinic.name,
        city: clinic.city,
        primaryColor: clinic.primary_color || '#0F766E',
        logoDataUrl: clinic.logo_data_url || '',
        logoInitials: initials,
        status: normalizeClinicStatus(clinic.status),
      },
    },
    request
  );
};
