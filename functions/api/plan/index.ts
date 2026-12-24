import { PagesFunction } from '../_types';
import {
  cleanStr,
  createNotification,
  errorJson,
  getPlanPriceFromDb,
  isProPlan,
  json,
  makeId,
  parseJsonBody,
  requireAuth,
  sanitizeFilename,
  storeBinary,
} from '../_lib';

const MAX_PROOF_BYTES = 10 * 1024 * 1024;
const ALLOWED_PROOF_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp']);
const VALID_PLANS = new Set(['Starter', 'Growth', 'Pro']);
const VALID_METHODS = new Set(['Bank Transfer', 'JazzCash', 'EasyPaisa']);

export const onRequestGet: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env, ['super_admin', 'admin']);
  if ('response' in auth) return auth.response;

  const { clinicId } = auth.session;

  const clinic = await env.DB.prepare(
    `SELECT id, name, slug, city, plan, status, expires_at AS expiresAt,
            COALESCE(website_enabled, 0) AS websiteEnabled, custom_domain AS customDomain
     FROM clinics WHERE id = ? LIMIT 1`
  )
    .bind(clinicId)
    .first<{
      id: string;
      name: string;
      slug: string | null;
      city: string;
      plan: string;
      status: string;
      expiresAt: string | null;
      websiteEnabled: number;
      customDomain: string;
    }>();

  if (!clinic) return errorJson('Clinic not found.', 404);

  const plan = VALID_PLANS.has(clinic.plan) ? clinic.plan : 'Starter';
  const monthlyPkr = await getPlanPriceFromDb(env, plan, 'monthly');

  const { results: requestRows } = await env.DB.prepare(
    `SELECT id, reference_no AS referenceNo, clinic_name AS clinicName,
            plan, amount_pkr AS amountPkr, payment_method AS paymentMethod,
            transaction_id AS transactionId, screenshot_key AS screenshotKey,
            screenshot_name AS screenshotName, notes, status,
            COALESCE(request_type, 'upgrade') AS requestType,
            COALESCE(from_plan, '') AS fromPlan,
            COALESCE(to_plan, plan) AS toPlan,
            COALESCE(reject_reason, '') AS rejectReason,
            reviewed_by AS reviewedBy, reviewed_at AS reviewedAt, created_at AS createdAt
     FROM subscription_requests
     WHERE clinic_id = ? OR created_clinic_id = ?
     ORDER BY created_at DESC`
  )
    .bind(clinicId, clinicId)
    .all<Record<string, unknown>>();

  const requests = (requestRows || []).map((r) => ({
    ...r,
    hasScreenshot: Boolean(r.screenshotKey),
    screenshotKey: undefined,
  }));

  return json({
    plan: {
      clinicId: clinic.id,
      clinicName: clinic.name,
      slug: String(clinic.slug || ''),
      currentPlan: plan,
      monthlyPkr,
      expiresAt: clinic.expiresAt,
      status: clinic.status,
      proEnabled: isProPlan(plan),
      websiteEnabled: Boolean(Number(clinic.websiteEnabled ?? 0)),
      customDomain: String(clinic.customDomain || ''),
    },
    requests,
  });
};

export const onRequestPost: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env, ['super_admin', 'admin']);
  if ('response' in auth) return auth.response;

  const { clinicId } = auth.session;

  const clinic = await env.DB.prepare(
    `SELECT id, name, owner_name, email, phone, city, plan FROM clinics WHERE id = ? LIMIT 1`
  )
    .bind(clinicId)
    .first<{
      id: string;
      name: string;
      owner_name: string;
      email: string;
      phone: string;
      city: string;
      plan: string;
    }>();

  if (!clinic) return errorJson('Clinic not found.', 404);

  const contentType = request.headers.get('Content-Type') || '';
  let toPlan = '';
  let paymentMethod = 'Bank Transfer';
  let transactionId = '';
  let notes = '';
  let screenshotKey = '';
  let screenshotName = '';
  let screenshotType = '';

  if (contentType.includes('multipart/form-data')) {
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return errorJson('Invalid form data.', 400);
    }

    toPlan = cleanStr(form.get('toPlan') || form.get('plan'), 30);
    paymentMethod = cleanStr(form.get('paymentMethod'), 40) || 'Bank Transfer';
    transactionId = cleanStr(form.get('transactionId'), 120);
    notes = cleanStr(form.get('notes'), 500);

    const fileEntry = form.get('screenshot');
    if (fileEntry && typeof fileEntry !== 'string') {
      const file = fileEntry as File;
      if (file.size > 0) {
        if (!ALLOWED_PROOF_TYPES.has(file.type)) {
          return errorJson('Payment proof must be a JPG, PNG, WebP, or PDF file.', 400);
        }
        if (file.size > MAX_PROOF_BYTES) {
          return errorJson('Payment proof must be under 10 MB.', 400);
        }
        if (!env.FILES_KV && !env.FILES) {
          return errorJson('File storage binding (FILES_KV) is not configured.', 503);
        }
        const safeName = sanitizeFilename(file.name);
        const baseKey = `upgrades/${clinicId}/${crypto.randomUUID()}-${safeName}`;
        const buffer = await file.arrayBuffer();
        const stored = await storeBinary(env, baseKey, buffer, file.type, safeName);
        if (!stored) {
          return errorJson('Unable to store payment screenshot right now.', 503);
        }
        screenshotKey = stored.storedKey;
        screenshotName = safeName;
        screenshotType = file.type;
      }
    }
  } else {
    const body = await parseJsonBody(request);
    if (!body) return errorJson('Invalid JSON payload.', 400);
    toPlan = cleanStr(body.toPlan || body.plan, 30);
    paymentMethod = cleanStr(body.paymentMethod, 40) || 'Bank Transfer';
    transactionId = cleanStr(body.transactionId, 120);
    notes = cleanStr(body.notes, 500);
  }

  if (!VALID_PLANS.has(toPlan)) {
    return errorJson('Please select Starter, Growth, or Pro plan.', 400);
  }
  if (!VALID_METHODS.has(paymentMethod)) {
    paymentMethod = 'Bank Transfer';
  }
  if (!transactionId || transactionId.length < 3) {
    return errorJson('Transaction / reference ID is required.', 400);
  }

  const fromPlan = VALID_PLANS.has(clinic.plan) ? clinic.plan : 'Starter';
  const amountPkr = await getPlanPriceFromDb(env, toPlan, 'monthly');
  const id = makeId('req');
  const referenceNo = `UPG-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`;

  await env.DB.prepare(
    `INSERT INTO subscription_requests (
       id, reference_no, clinic_name, owner_name, email, phone, city, plan, billing_cycle,
       amount_pkr, payment_method, transaction_id, screenshot_key, screenshot_name, screenshot_type,
       notes, status, request_type, clinic_id, from_plan, to_plan, reject_reason
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'monthly', ?, ?, ?, ?, ?, ?, ?, 'Pending', 'upgrade', ?, ?, ?, '')`
  )
    .bind(
      id,
      referenceNo,
      clinic.name,
      clinic.owner_name,
      clinic.email,
      clinic.phone,
      clinic.city,
      toPlan,
      amountPkr,
      paymentMethod,
      transactionId,
      screenshotKey,
      screenshotName,
      screenshotType,
      notes,
      clinicId,
      fromPlan,
      toPlan
    )
    .run();

  await createNotification(env, {
    clinicId,
    title: 'Plan Change Request Submitted',
    message: `Upgrade request ${referenceNo} (${fromPlan} → ${toPlan}, Rs ${amountPkr.toLocaleString('en-PK')}/mo) submitted for MediSaaS review.`,
    type: 'plan_upgrade',
    priority: 'Normal',
    link: '/your-plan',
    audienceType: 'admins',
    createdByUserId: auth.session.userId,
    createdByName: auth.session.name,
  });

  return json(
    {
      ok: true,
      request: {
        id,
        referenceNo,
        clinicId,
        clinicName: clinic.name,
        requestType: 'upgrade',
        fromPlan,
        toPlan,
        plan: toPlan,
        amountPkr,
        paymentMethod,
        transactionId,
        notes,
        hasScreenshot: Boolean(screenshotKey),
        screenshotName,
        status: 'Pending',
        rejectReason: '',
        createdAt: new Date().toISOString(),
      },
    },
    201
  );
};
