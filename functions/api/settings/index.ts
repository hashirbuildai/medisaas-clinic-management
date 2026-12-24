import { PagesFunction } from '../_types';
import {
  cleanStr,
  errorJson,
  isValidHexColor,
  isValidLogoDataUrl,
  json,
  parseJsonArray,
  parseJsonBody,
  requireAuth,
} from '../_lib';

interface SettingsRow {
  clinic_name: string;
  logo_initials: string;
  owner_name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  plan: string;
  primary_color: string;
  open_time: string;
  close_time: string;
  working_days: string;
  default_consultation_fee: number;
  follow_up_fee: number;
  emergency_fee: number;
  tax_percent: number;
  receipt_footer: string;
  registration_no: string;
  logo_data_url: string;
  guidance_video_url: string;
  guidance_video_title: string;
  guidance_video_file_key: string;
}

export const onRequestGet: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env);
  if ('response' in auth) return auth.response;

  const { clinicId } = auth.session;
  const row = await env.DB.prepare(
    `SELECT clinic_name, logo_initials, owner_name, email, phone, address, city, plan, primary_color,
            open_time, close_time, working_days, default_consultation_fee, follow_up_fee,
            emergency_fee, tax_percent, receipt_footer, registration_no, logo_data_url,
            guidance_video_url, guidance_video_title, guidance_video_file_key
     FROM settings WHERE clinic_id = ?`
  )
    .bind(clinicId)
    .first<SettingsRow>();

  if (!row) return errorJson('Settings not found.', 404);

  return json({
    settings: {
      clinicName: row.clinic_name,
      logoInitials: row.logo_initials || 'MS',
      logoDataUrl: row.logo_data_url || '',
      primaryColor: row.primary_color || '#0F766E',
      ownerName: row.owner_name,
      email: row.email,
      phone: row.phone,
      address: row.address,
      city: row.city,
      plan: row.plan,
      openTime: row.open_time,
      closeTime: row.close_time,
      workingDays: parseJsonArray(row.working_days),
      defaultConsultationFee: Number(row.default_consultation_fee),
      followUpFee: Number(row.follow_up_fee),
      emergencyFee: Number(row.emergency_fee),
      taxPercent: Number(row.tax_percent || 0),
      receiptFooter: row.receipt_footer,
      registrationNo: row.registration_no,
      guidanceVideoUrl: row.guidance_video_url || '',
      guidanceVideoTitle: row.guidance_video_title || 'Getting Started with MediSaaS',
      guidanceVideoHasFile: Boolean(row.guidance_video_file_key),
    },
  });
};

export const onRequestPut: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env, ['platform_admin', 'super_admin', 'admin']);
  if ('response' in auth) return auth.response;

  const body = await parseJsonBody(request);
  if (!body) return errorJson('Invalid JSON payload.', 400);

  const { clinicId } = auth.session;
  const clinicName = cleanStr(body.clinicName, 120);
  const logoInitials = (cleanStr(body.logoInitials, 3) || 'MS').toUpperCase();
  const ownerName = cleanStr(body.ownerName, 100);
  const email = cleanStr(body.email, 120);
  const phone = cleanStr(body.phone, 40);
  const address = cleanStr(body.address, 200);
  const city = cleanStr(body.city, 60);
  const plan = ['Starter', 'Growth', 'Pro'].includes(String(body.plan)) ? String(body.plan) : 'Growth';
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
  const guidanceVideoUrl = cleanStr(body.guidanceVideoUrl, 500);
  const guidanceVideoTitle = cleanStr(body.guidanceVideoTitle, 160) || 'Getting Started with MediSaaS';
  const rawLogo = typeof body.logoDataUrl === 'string' ? body.logoDataUrl.trim() : '';

  if (!isValidLogoDataUrl(rawLogo)) {
    return errorJson('Logo must be a valid PNG, JPG, or WebP image under 2 MB.', 400);
  }
  if (!clinicName) return errorJson('Clinic name is required.', 400);

  await env.DB.batch([
    env.DB.prepare(
      `UPDATE settings
       SET clinic_name = ?, logo_initials = ?, logo_data_url = ?, primary_color = ?, owner_name = ?, email = ?, phone = ?, address = ?, city = ?, plan = ?,
           open_time = ?, close_time = ?, working_days = ?, default_consultation_fee = ?, follow_up_fee = ?,
           emergency_fee = ?, tax_percent = ?, receipt_footer = ?, registration_no = ?,
           guidance_video_url = ?, guidance_video_title = ?, updated_at = datetime('now')
       WHERE clinic_id = ?`
    ).bind(
      clinicName,
      logoInitials,
      rawLogo,
      primaryColor,
      ownerName,
      email,
      phone,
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
      guidanceVideoUrl,
      guidanceVideoTitle,
      clinicId
    ),
    env.DB.prepare(
      'UPDATE clinics SET name = ?, owner_name = ?, city = ?, plan = ?, primary_color = ?, logo_data_url = ? WHERE id = ?'
    ).bind(clinicName, ownerName, city, plan, primaryColor, rawLogo, clinicId),
  ]);

  return json({ ok: true });
};
