import { PagesFunction } from '../_types';
import {
  cleanStr,
  errorJson,
  getPlanPriceFromDb,
  json,
  makeId,
  sanitizeFilename,
  storeBinary,
} from '../_lib';

const ALLOWED_PLANS = new Set(['Starter', 'Growth', 'Pro']);
const ALLOWED_METHODS = new Set(['Bank Transfer', 'JazzCash', 'EasyPaisa']);
const ALLOWED_SCREENSHOT_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);
const MAX_SCREENSHOT_BYTES = 10 * 1024 * 1024;

export const onRequestPost: PagesFunction = async ({ request, env }) => {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return errorJson('Expected multipart/form-data submission.', 400);
  }

  const clinicName = cleanStr(form.get('clinicName'), 120);
  const ownerName = cleanStr(form.get('ownerName'), 100);
  const email = cleanStr(form.get('email'), 120).toLowerCase();
  const phone = cleanStr(form.get('phone'), 40);
  const city = cleanStr(form.get('city'), 60);
  const planRaw = cleanStr(form.get('plan'), 20);
  const plan = ALLOWED_PLANS.has(planRaw) ? planRaw : 'Growth';
  const billingCycle = form.get('billingCycle') === 'yearly' ? 'yearly' : 'monthly';
  const methodRaw = cleanStr(form.get('paymentMethod'), 30);
  const paymentMethod = ALLOWED_METHODS.has(methodRaw) ? methodRaw : 'Bank Transfer';
  const transactionId = cleanStr(form.get('transactionId'), 80);
  const notes = cleanStr(form.get('notes'), 600);

  if (!clinicName || !ownerName || !email || !phone || !city || !transactionId) {
    return errorJson('Please complete all required clinic, contact, and transaction fields.', 400);
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return errorJson('Please enter a valid email address.', 400);
  }

  let screenshotKey = '';
  let screenshotName = '';
  let screenshotType = '';

  const uploaded = form.get('screenshot');
  if (uploaded && typeof uploaded !== 'string') {
    const file = uploaded as File;
    if (file.size > 0) {
      if (!ALLOWED_SCREENSHOT_TYPES.has(file.type)) {
        return errorJson('Payment proof must be an image (JPG, PNG, WebP) or PDF.', 400);
      }
      if (file.size > MAX_SCREENSHOT_BYTES) {
        return errorJson('Payment screenshot must be under 10 MB.', 400);
      }
      if (!env.FILES_KV && !env.FILES) {
        return errorJson('File storage binding (FILES_KV) is not configured.', 503);
      }
      const safeName = sanitizeFilename(file.name);
      const baseKey = `platform/subscription-proofs/${crypto.randomUUID()}-${safeName}`;
      const buffer = await file.arrayBuffer();
      const stored = await storeBinary(env, baseKey, buffer, file.type, safeName);
      if (stored) {
        screenshotKey = stored.storedKey;
        screenshotName = safeName;
        screenshotType = file.type;
      }
    }
  }

  const id = makeId('req');
  const randomDigits = Math.floor(1000 + (crypto.getRandomValues(new Uint16Array(1))[0] % 9000));
  const referenceNo = `REQ-${new Date().getFullYear()}-${randomDigits}`;
  const amountPkr = await getPlanPriceFromDb(env, plan, billingCycle);

  await env.DB.prepare(
    `INSERT INTO subscription_requests (
       id, reference_no, clinic_name, owner_name, email, phone, city, plan, billing_cycle,
       amount_pkr, payment_method, transaction_id, screenshot_key, screenshot_name,
       screenshot_type, notes, status
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending')`
  )
    .bind(
      id,
      referenceNo,
      clinicName,
      ownerName,
      email,
      phone,
      city,
      plan,
      billingCycle,
      amountPkr,
      paymentMethod,
      transactionId,
      screenshotKey,
      screenshotName,
      screenshotType,
      notes
    )
    .run();

  return json(
    {
      request: {
        id,
        referenceNo,
        clinicName,
        ownerName,
        email,
        phone,
        city,
        plan,
        billingCycle,
        amountPkr,
        paymentMethod,
        transactionId,
        screenshotName,
        screenshotType,
        hasScreenshot: Boolean(screenshotKey),
        notes,
        status: 'Pending',
        createdAt: new Date().toISOString(),
      },
    },
    201
  );
};
