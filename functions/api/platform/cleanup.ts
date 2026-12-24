import { PagesFunction } from '../_types';
import {
  DEMO_CLINIC_ID,
  DEMO_CLINIC_SLUG,
  DEMO_PUBLIC_API_KEY_HASH,
  DEMO_PUBLIC_API_KEY_PREFIX,
  deleteBinary,
  errorJson,
  json,
  parseJsonBody,
  requireAuth,
} from '../_lib';
import { getAccurateCounts } from '../setup';

const SEED_USER_IDS = ['usr_super', 'usr_first', 'usr_admin', 'usr_doctor', 'usr_reception'];
const SEED_DOCTOR_IDS = ['doc_1', 'doc_2', 'doc_3', 'doc_4'];
const SEED_SERVICE_IDS = ['srv_1', 'srv_2', 'srv_3', 'srv_4', 'srv_5', 'srv_6', 'srv_7'];
const SEED_STAFF_IDS = ['stf_0', 'stf_1', 'stf_2', 'stf_3', 'stf_4', 'stf_5', 'stf_6', 'stf_7'];
const SEED_PATIENT_IDS = ['pat_1', 'pat_2', 'pat_3', 'pat_4', 'pat_5', 'pat_6'];
const SEED_APPOINTMENT_IDS = [
  'apt_1',
  'apt_2',
  'apt_3',
  'apt_4',
  'apt_5',
  'apt_adv_pending',
  'apt_adv_verified',
];
const SEED_PRESCRIPTION_IDS = ['rx_1', 'rx_2'];
const SEED_BILL_IDS = ['bill_1', 'bill_2', 'bill_3', 'bill_adv_1'];
const SEED_BILL_ITEM_IDS = ['bi_1', 'bi_2', 'bi_3', 'bi_4', 'bi_5', 'bi_6', 'bi_adv_1', 'bi_adv_2'];
const SEED_FILE_IDS = ['file_demo_1', 'file_demo_2', 'file_demo_3'];
const SEED_ORDER_IDS = ['req_demo_1', 'req_demo_2', 'req_demo_3', 'req_demo_4'];
const SEED_INBOX_IDS = ['rpt_demo_1'];
const SEED_NOTIFICATION_IDS = ['notif_demo_1', 'notif_demo_2'];

function inList(ids: string[]): string {
  return ids.map((id) => `'${id.replace(/'/g, "''")}'`).join(',');
}

export const onRequestPost: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env, ['platform_admin']);
  if ('response' in auth) return auth.response;

  const body = await parseJsonBody<{ confirmText?: string }>(request);
  const confirmText = String(body?.confirmText || '').trim();
  if (confirmText !== 'CLEAN SHIFA CARE') {
    return errorJson('Type CLEAN SHIFA CARE exactly to confirm demo clinic data cleanup.', 400);
  }

  try {
    // 1. Collect binary keys for non-seed demo files, advance screenshots, inbox attachments, and test orders
    const [extraFilesRes, extraAptShotsRes, extraOrdersRes, extraInboxShotsRes] = await Promise.all([
      env.DB.prepare(
        `SELECT r2_key FROM files WHERE clinic_id = ? AND id NOT IN (${inList(SEED_FILE_IDS)})`
      )
        .bind(DEMO_CLINIC_ID)
        .all<{ r2_key: string }>(),
      env.DB.prepare(
        `SELECT advance_screenshot_key FROM appointments
         WHERE clinic_id = ? AND id NOT IN (${inList(SEED_APPOINTMENT_IDS)})
           AND advance_screenshot_key != ''`
      )
        .bind(DEMO_CLINIC_ID)
        .all<{ advance_screenshot_key: string }>(),
      env.DB.prepare(
        `SELECT screenshot_key FROM subscription_requests
         WHERE id NOT IN (${inList(SEED_ORDER_IDS)})
           AND (clinic_id = ? OR created_clinic_id = ? OR created_clinic_id IS NULL)
           AND screenshot_key != ''`
      )
        .bind(DEMO_CLINIC_ID, DEMO_CLINIC_ID)
        .all<{ screenshot_key: string }>(),
      env.DB.prepare(
        `SELECT attachment_key FROM inbox_messages
         WHERE clinic_id = ? AND id NOT IN (${inList(SEED_INBOX_IDS)})
           AND attachment_key != ''`
      )
        .bind(DEMO_CLINIC_ID)
        .all<{ attachment_key: string }>(),
    ]);

    const keysToDelete: string[] = [];
    for (const r of extraFilesRes.results || []) {
      if (r.r2_key && !r.r2_key.startsWith('demo:')) keysToDelete.push(r.r2_key);
    }
    for (const r of extraAptShotsRes.results || []) {
      if (r.advance_screenshot_key && !r.advance_screenshot_key.startsWith('demo:')) {
        keysToDelete.push(r.advance_screenshot_key);
      }
    }
    for (const r of extraOrdersRes.results || []) {
      if (r.screenshot_key && !r.screenshot_key.startsWith('demo:')) {
        keysToDelete.push(r.screenshot_key);
      }
    }
    for (const r of extraInboxShotsRes.results || []) {
      if (r.attachment_key && !r.attachment_key.startsWith('demo:')) {
        keysToDelete.push(r.attachment_key);
      }
    }

    await Promise.all(keysToDelete.map((k) => deleteBinary(env, k)));

    // 2. Delete non-seed test rows strictly scoped to demo clinic_demo_1 (+ unprovisioned/demo orders)
    const results = await env.DB.batch([
      env.DB.prepare(
        `DELETE FROM bill_items WHERE clinic_id = ? AND id NOT IN (${inList(SEED_BILL_ITEM_IDS)})`
      ).bind(DEMO_CLINIC_ID),
      env.DB.prepare(
        `DELETE FROM bills WHERE clinic_id = ? AND id NOT IN (${inList(SEED_BILL_IDS)})`
      ).bind(DEMO_CLINIC_ID),
      env.DB.prepare(
        `DELETE FROM prescriptions WHERE clinic_id = ? AND id NOT IN (${inList(SEED_PRESCRIPTION_IDS)})`
      ).bind(DEMO_CLINIC_ID),
      env.DB.prepare('DELETE FROM vitals WHERE clinic_id = ?').bind(DEMO_CLINIC_ID),
      env.DB.prepare(
        `DELETE FROM files WHERE clinic_id = ? AND id NOT IN (${inList(SEED_FILE_IDS)})`
      ).bind(DEMO_CLINIC_ID),
      env.DB.prepare('DELETE FROM notification_reads WHERE clinic_id = ?').bind(DEMO_CLINIC_ID),
      env.DB.prepare(
        `DELETE FROM notifications WHERE clinic_id = ? AND id NOT IN (${inList(SEED_NOTIFICATION_IDS)})`
      ).bind(DEMO_CLINIC_ID),
      env.DB.prepare(
        `DELETE FROM inbox_messages WHERE clinic_id = ? AND id NOT IN (${inList(SEED_INBOX_IDS)})`
      ).bind(DEMO_CLINIC_ID),
      env.DB.prepare(
        `DELETE FROM appointments WHERE clinic_id = ? AND id NOT IN (${inList(SEED_APPOINTMENT_IDS)})`
      ).bind(DEMO_CLINIC_ID),
      env.DB.prepare(
        `DELETE FROM patients WHERE clinic_id = ? AND id NOT IN (${inList(SEED_PATIENT_IDS)})`
      ).bind(DEMO_CLINIC_ID),
      env.DB.prepare(
        `DELETE FROM doctors WHERE clinic_id = ? AND id NOT IN (${inList(SEED_DOCTOR_IDS)})`
      ).bind(DEMO_CLINIC_ID),
      env.DB.prepare(
        `DELETE FROM services WHERE clinic_id = ? AND id NOT IN (${inList(SEED_SERVICE_IDS)})`
      ).bind(DEMO_CLINIC_ID),
      env.DB.prepare(
        `DELETE FROM staff WHERE clinic_id = ? AND id NOT IN (${inList(SEED_STAFF_IDS)})`
      ).bind(DEMO_CLINIC_ID),
      env.DB.prepare(
        `DELETE FROM users WHERE clinic_id = ? AND id NOT IN (${inList(SEED_USER_IDS)})`
      ).bind(DEMO_CLINIC_ID),
      env.DB.prepare(
        `DELETE FROM subscription_requests
         WHERE id NOT IN (${inList(SEED_ORDER_IDS)})
           AND (clinic_id = ? OR created_clinic_id = ? OR created_clinic_id IS NULL)`
      ).bind(DEMO_CLINIC_ID, DEMO_CLINIC_ID),
      env.DB.prepare(
        `UPDATE clinics
         SET slug = ?, plan = 'Pro', billing_cycle = 'monthly', status = 'active',
             website_enabled = 1,
             allowed_origins = CASE WHEN allowed_origins = '' THEN 'shifa-care-clinic.pages.dev,shifacare.pk' ELSE allowed_origins END,
             api_key_hash = COALESCE(api_key_hash, ?),
             api_key_prefix = COALESCE(api_key_prefix, ?),
             api_key_created_at = COALESCE(api_key_created_at, '2026-01-01T00:00:00.000Z'),
             updated_at = datetime('now')
         WHERE id = ?`
      ).bind(DEMO_CLINIC_SLUG, DEMO_PUBLIC_API_KEY_HASH, DEMO_PUBLIC_API_KEY_PREFIX, DEMO_CLINIC_ID),
    ]);

    const deleted = {
      billItems: Number(results[0]?.meta?.changes || 0),
      bills: Number(results[1]?.meta?.changes || 0),
      prescriptions: Number(results[2]?.meta?.changes || 0),
      vitals: Number(results[3]?.meta?.changes || 0),
      files: Number(results[4]?.meta?.changes || 0),
      notificationReads: Number(results[5]?.meta?.changes || 0),
      notifications: Number(results[6]?.meta?.changes || 0),
      inboxMessages: Number(results[7]?.meta?.changes || 0),
      appointments: Number(results[8]?.meta?.changes || 0),
      patients: Number(results[9]?.meta?.changes || 0),
      doctors: Number(results[10]?.meta?.changes || 0),
      services: Number(results[11]?.meta?.changes || 0),
      staff: Number(results[12]?.meta?.changes || 0),
      users: Number(results[13]?.meta?.changes || 0),
      orders: Number(results[14]?.meta?.changes || 0),
      blobsRemoved: keysToDelete.length,
    };

    const counts = await getAccurateCounts(env.DB);

    return json({
      ok: true,
      clinicId: DEMO_CLINIC_ID,
      clinicSlug: DEMO_CLINIC_SLUG,
      deleted,
      counts,
    });
  } catch (err) {
    console.error('Demo cleanup error:', err);
    return errorJson('Failed to clean demo clinic data.', 500);
  }
};
