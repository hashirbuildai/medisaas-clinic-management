import {
  checkPublicRateLimit,
  cleanStr,
  deleteBinary,
  isProPlan,
  isValidPhone,
  normalizePhoneDigits,
  publicJson,
  publicOptions,
  sanitizeFilename,
  storeBinary,
  todayISO,
  validatePublicApiAccess,
} from '../../../_lib';
import { PagesFunction } from '../../../_types';

export const onRequestOptions: PagesFunction = async ({ request }) => publicOptions(request);

const ALLOWED_METHODS = new Set(['Bank Transfer', 'JazzCash', 'EasyPaisa']);
const ALLOWED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'application/pdf',
]);
const MAX_SCREENSHOT_BYTES = 10 * 1024 * 1024;

export const onRequestPost: PagesFunction<{ slug: string }> = async ({ request, env, params }) => {
  try {
    const slug = cleanStr(params.slug, 80).toLowerCase();
    if (!slug) return publicJson({ error: 'Clinic slug is required.' }, request, 400);

    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    const allowed = await checkPublicRateLimit(env, `reupload:${slug}:${ip}`, 10, 300);
    if (!allowed) {
      return publicJson({ error: 'Too many upload attempts. Please wait a few minutes.' }, request, 429);
    }

    const contentTypeHeader = (request.headers.get('Content-Type') || '').toLowerCase();
    let rawPhone = '';
    let tokenNum = 0;
    let paymentMethod = '';
    let transactionId = '';
    let buffer: ArrayBuffer | null = null;
    let fileName = 'payment-proof.png';
    let contentType = 'image/png';
    let invalidProof = false;

    if (contentTypeHeader.includes('multipart/form-data')) {
      const formData = await request.formData();
      rawPhone = cleanStr(formData.get('phone'), 30);
      tokenNum = Math.floor(Number(formData.get('token')));
      paymentMethod = cleanStr(formData.get('paymentMethod'), 40);
      transactionId = cleanStr(formData.get('transactionId'), 80);

      const fileEntry = formData.get('screenshot');
      if (fileEntry && typeof fileEntry === 'object' && 'arrayBuffer' in fileEntry) {
        const mime = String((fileEntry as File).type || '').toLowerCase();
        const size = Number((fileEntry as File).size || 0);
        if (!ALLOWED_MIME_TYPES.has(mime) || size <= 0 || size > MAX_SCREENSHOT_BYTES) {
          invalidProof = true;
        } else {
          buffer = await (fileEntry as File).arrayBuffer();
          fileName = sanitizeFilename((fileEntry as File).name || 'payment-proof.png');
          contentType = mime === 'image/jpg' ? 'image/jpeg' : mime;
        }
      }
    } else {
      let body: Record<string, unknown> | null = null;
      try {
        body = (await request.json()) as Record<string, unknown>;
      } catch {
        body = null;
      }
      if (!body) return publicJson({ error: 'Invalid request payload.' }, request, 400);
      rawPhone = cleanStr(body.phone, 30);
      tokenNum = Math.floor(Number(body.token));
      paymentMethod = cleanStr(body.paymentMethod, 40);
      transactionId = cleanStr(body.transactionId, 80);
      const rawData = typeof body.screenshotDataUrl === 'string' ? body.screenshotDataUrl.trim() : '';
      const m = rawData.match(/^data:(image\/(?:png|jpeg|jpg|webp)|application\/pdf);base64,([A-Za-z0-9+/=]+)$/);
      if (m) {
        const bin = atob(m[2]);
        if (bin.length > 0 && bin.length <= MAX_SCREENSHOT_BYTES) {
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          buffer = bytes.buffer;
          contentType = m[1] === 'image/jpg' ? 'image/jpeg' : m[1];
          fileName = sanitizeFilename(cleanStr(body.screenshotName, 120) || 'payment-proof.png');
        } else {
          invalidProof = true;
        }
      }
    }

    if (!isValidPhone(rawPhone) || !Number.isFinite(tokenNum) || tokenNum < 1) {
      return publicJson({ error: 'Valid phone number and token number are required.' }, request, 400);
    }
    if (!ALLOWED_METHODS.has(paymentMethod)) {
      return publicJson({ error: 'Please select Bank Transfer, JazzCash, or EasyPaisa.' }, request, 400);
    }
    if (!transactionId || transactionId.length < 4) {
      return publicJson({ error: 'Please enter a valid transaction ID.' }, request, 400);
    }
    if (invalidProof || !buffer) {
      return publicJson(
        { error: 'Please upload a valid PNG, JPG, WebP, or PDF payment screenshot (max 10 MB).' },
        request,
        400
      );
    }

    const clinic = await env.DB.prepare(
      `SELECT id, name, slug, plan, status, website_enabled, api_key_hash, allowed_origins
       FROM clinics WHERE lower(slug) = ? AND id != 'platform' AND status = 'active' LIMIT 1`
    )
      .bind(slug)
      .first<{
        id: string;
        name: string;
        slug: string;
        plan: string;
        status: string;
        website_enabled: number;
        api_key_hash: string | null;
        allowed_origins: string | null;
      }>();

    if (!clinic) return publicJson({ error: 'Clinic not found.' }, request, 404);

    const access = await validatePublicApiAccess(request, env, clinic, `reupload:${slug}`);
    if (!access.ok) return access.response;

    if (!isProPlan(clinic.plan) || !Number(clinic.website_enabled ?? 0)) {
      return publicJson({ error: 'Pro plan with External Website Connect enabled is required.', upgradeRequired: true }, request, 403);
    }

    const targetPhone = normalizePhoneDigits(rawPhone);
    const today = todayISO();

    const { results } = await env.DB.prepare(
      `SELECT a.id, a.advance_required, a.payment_status, a.advance_screenshot_key, p.phone
       FROM appointments a
       JOIN patients p ON p.id = a.patient_id AND p.clinic_id = a.clinic_id
       WHERE a.clinic_id = ? AND a.token_number = ?
       ORDER BY CASE WHEN a.date = ? THEN 0 ELSE 1 END, a.date DESC
       LIMIT 25`
    )
      .bind(clinic.id, tokenNum, today)
      .all<{
        id: string;
        advance_required: number;
        payment_status: string;
        advance_screenshot_key: string;
        phone: string;
      }>();

    const match = (results || []).find((r) => normalizePhoneDigits(r.phone) === targetPhone);
    if (!match) {
      return publicJson({ error: 'No appointment matched that phone number and token number.' }, request, 404);
    }
    if (!Number(match.advance_required)) {
      return publicJson({ error: 'Advance payment is not required for this appointment.' }, request, 400);
    }
    if (match.payment_status === 'advance_verified') {
      return publicJson({ error: 'Your advance payment has already been verified.' }, request, 400);
    }

    const storageKey = `clinics/${clinic.id}/appointments/${match.id}/${Date.now()}-${fileName}`;
    const stored = await storeBinary(env, storageKey, buffer, contentType, fileName);
    if (!stored) {
      return publicJson({ error: 'File storage is not configured.' }, request, 503);
    }

    if (match.advance_screenshot_key && !match.advance_screenshot_key.startsWith('demo:')) {
      await deleteBinary(env, match.advance_screenshot_key);
    }

    await env.DB.prepare(
      `UPDATE appointments
       SET payment_status = 'advance_pending_verification',
           advance_payment_method = ?,
           transaction_id = ?,
           advance_screenshot_key = ?,
           advance_screenshot_name = ?,
           advance_screenshot_type = ?,
           advance_reject_reason = ''
       WHERE id = ? AND clinic_id = ?`
    )
      .bind(paymentMethod, transactionId, stored.storedKey, fileName, contentType, match.id, clinic.id)
      .run();

    return publicJson(
      {
        ok: true,
        paymentStatus: 'advance_pending_verification',
        paymentMethod,
        transactionId,
      },
      request
    );
  } catch (err) {
    console.error('Reupload advance error:', err);
    return publicJson({ error: 'Unable to update payment proof right now.' }, request, 500);
  }
};
