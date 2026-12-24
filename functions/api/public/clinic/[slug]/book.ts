import {
  checkPublicRateLimit,
  cleanStr,
  computeAdvanceAmount,
  DEFAULT_ADVANCE_PERCENT,
  DEFAULT_ADVANCE_THRESHOLD,
  isProPlan,
  isValidIsoDate,
  isValidPhone,
  makeId,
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
const MAX_SCREENSHOT_BYTES = 10 * 1024 * 1024; // 10 MB

interface ParsedFilePayload {
  buffer: ArrayBuffer;
  fileName: string;
  contentType: string;
  size: number;
}

function generateNextMrn(existingMrns: string[]): string {
  let maxNum = 2400;
  const used = new Set<string>();
  for (const raw of existingMrns) {
    const clean = String(raw || '').trim().toUpperCase();
    if (!clean) continue;
    used.add(clean);
    const match = clean.match(/(\d+)$/);
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  let candidate = `MR-${maxNum + 1}`;
  while (used.has(candidate)) {
    maxNum += 1;
    candidate = `MR-${maxNum + 1}`;
  }
  return candidate;
}

function parseDataUrlFile(raw: unknown, fallbackName = 'payment-proof.png'): ParsedFilePayload | null {
  if (typeof raw !== 'string') return null;
  const match = raw.trim().match(/^data:(image\/(?:png|jpeg|jpg|webp)|application\/pdf);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;
  const mime = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
  const binStr = atob(match[2]);
  if (binStr.length > MAX_SCREENSHOT_BYTES) return null;
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) {
    bytes[i] = binStr.charCodeAt(i);
  }
  return {
    buffer: bytes.buffer,
    fileName: sanitizeFilename(fallbackName),
    contentType: mime,
    size: bytes.byteLength,
  };
}

function parseServiceIds(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map((v) => cleanStr(v, 80)).filter(Boolean).slice(0, 12);
  }
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map((v) => cleanStr(v, 80)).filter(Boolean).slice(0, 12);
      }
    } catch {
      return raw
        .split(',')
        .map((s) => cleanStr(s, 80))
        .filter(Boolean)
        .slice(0, 12);
    }
  }
  return [];
}

export const onRequestPost: PagesFunction<{ slug: string }> = async ({ request, env, params }) => {
  try {
    const slug = cleanStr(params.slug, 80).toLowerCase();
    if (!slug) return publicJson({ error: 'Clinic slug is required.' }, request, 400);

    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    const allowed = await checkPublicRateLimit(env, `book:${slug}:${ip}`, 12, 300);
    if (!allowed) {
      return publicJson(
        { error: 'Too many booking attempts. Please wait a few minutes and try again.' },
        request,
        429
      );
    }

    const contentTypeHeader = (request.headers.get('Content-Type') || '').toLowerCase();
    let patientName = '';
    let rawPhone = '';
    let doctorId = '';
    let date = todayISO();
    let rawTime = '';
    let reason = '';
    let consent = false;
    let source: 'website' | 'website_ai' = 'website_ai';
    let serviceIds: string[] = [];
    let paymentMethod = '';
    let transactionId = '';
    let uploadedProof: ParsedFilePayload | null = null;
    let proofTooLargeOrInvalid = false;

    if (contentTypeHeader.includes('multipart/form-data')) {
      const formData = await request.formData();
      patientName = cleanStr(formData.get('patientName'), 100);
      rawPhone = cleanStr(formData.get('phone'), 30);
      doctorId = cleanStr(formData.get('doctorId'), 80);
      const rawDate = formData.get('date');
      date = isValidIsoDate(rawDate) ? String(rawDate).trim() : todayISO();
      rawTime = cleanStr(formData.get('time'), 10);
      reason = cleanStr(formData.get('reason'), 220) || 'Online clinic consultation';
      const consentVal = String(formData.get('consent') || '').toLowerCase();
      consent = consentVal === 'true' || consentVal === '1' || consentVal === 'on';
      source = formData.get('source') === 'website' ? 'website' : 'website_ai';
      serviceIds = parseServiceIds(formData.get('serviceIds'));
      paymentMethod = cleanStr(formData.get('paymentMethod'), 40);
      transactionId = cleanStr(formData.get('transactionId'), 80);

      const fileEntry = formData.get('screenshot');
      if (fileEntry && typeof fileEntry === 'object' && 'arrayBuffer' in fileEntry) {
        const mime = String((fileEntry as File).type || '').toLowerCase();
        const fSize = Number((fileEntry as File).size || 0);
        if (!ALLOWED_MIME_TYPES.has(mime) || fSize <= 0 || fSize > MAX_SCREENSHOT_BYTES) {
          proofTooLargeOrInvalid = true;
        } else {
          const buf = await (fileEntry as File).arrayBuffer();
          uploadedProof = {
            buffer: buf,
            fileName: sanitizeFilename((fileEntry as File).name || 'payment-proof.png'),
            contentType: mime === 'image/jpg' ? 'image/jpeg' : mime,
            size: buf.byteLength,
          };
        }
      } else if (typeof formData.get('screenshotDataUrl') === 'string') {
        uploadedProof = parseDataUrlFile(formData.get('screenshotDataUrl'), cleanStr(formData.get('screenshotName'), 120) || 'payment-proof.png');
      }
    } else {
      let body: Record<string, unknown> | null = null;
      try {
        body = (await request.json()) as Record<string, unknown>;
      } catch {
        body = null;
      }
      if (!body) return publicJson({ error: 'Invalid request payload.' }, request, 400);

      patientName = cleanStr(body.patientName, 100);
      rawPhone = cleanStr(body.phone, 30);
      doctorId = cleanStr(body.doctorId, 80);
      date = isValidIsoDate(body.date) ? String(body.date).trim() : todayISO();
      rawTime = cleanStr(body.time, 10);
      reason = cleanStr(body.reason, 220) || 'Online clinic consultation';
      consent = Boolean(body.consent);
      source = body.source === 'website' ? 'website' : 'website_ai';
      serviceIds = parseServiceIds(body.serviceIds);
      paymentMethod = cleanStr(body.paymentMethod, 40);
      transactionId = cleanStr(body.transactionId, 80);
      if (body.screenshotDataUrl) {
        uploadedProof = parseDataUrlFile(
          body.screenshotDataUrl,
          cleanStr(body.screenshotName, 120) || 'payment-proof.png'
        );
        if (!uploadedProof) proofTooLargeOrInvalid = true;
      }
    }

    const timeMatch = rawTime.match(/^(\d{1,2}):(\d{2})$/);
    const time = timeMatch ? `${timeMatch[1].padStart(2, '0')}:${timeMatch[2]}` : '';

    if (!consent) {
      return publicJson({ error: 'Please accept the booking privacy consent to continue.' }, request, 400);
    }
    if (!patientName || patientName.length < 2) {
      return publicJson({ error: 'Please enter the patient full name.' }, request, 400);
    }
    if (!isValidPhone(rawPhone)) {
      return publicJson(
        { error: 'Please enter a valid Pakistani phone number (e.g. 0300-1234567).' },
        request,
        400
      );
    }
    if (!doctorId || !time) {
      return publicJson({ error: 'Please select a valid doctor and time slot.' }, request, 400);
    }
    if (date < todayISO()) {
      return publicJson({ error: 'Please choose today or a future date.' }, request, 400);
    }
    if (proofTooLargeOrInvalid) {
      return publicJson(
        { error: 'Payment proof must be PNG, JPG, WebP, or PDF and under 10 MB.' },
        request,
        400
      );
    }

    const clinic = await env.DB.prepare(
      `SELECT id, name, slug, city, plan, status, website_enabled, api_key_hash, allowed_origins
       FROM clinics WHERE lower(slug) = ? AND id != 'platform' AND status = 'active' LIMIT 1`
    )
      .bind(slug)
      .first<{
        id: string;
        name: string;
        slug: string;
        city: string;
        plan: string;
        status: string;
        website_enabled: number;
        api_key_hash: string | null;
        allowed_origins: string | null;
      }>();

    if (!clinic) return publicJson({ error: 'Clinic not found.' }, request, 404);

    const access = await validatePublicApiAccess(request, env, clinic, `book:${slug}`);
    if (!access.ok) return access.response;

    if (!isProPlan(clinic.plan) || !Number(clinic.website_enabled ?? 0)) {
      return publicJson(
        { error: 'Online booking is available on the Pro plan with External Website Connect enabled.', upgradeRequired: true },
        request,
        403
      );
    }

    const [doctor, settingsRow, clinicServicesRes] = await Promise.all([
      env.DB.prepare(
        `SELECT id, name, fee, room, max_tokens_per_day
         FROM doctors WHERE id = ? AND clinic_id = ? AND COALESCE(show_on_website, 1) = 1 LIMIT 1`
      )
        .bind(doctorId, clinic.id)
        .first<{ id: string; name: string; fee: number; room: string; max_tokens_per_day: number }>(),
      env.DB.prepare(
        `SELECT COALESCE(advance_threshold, 5000) AS advance_threshold,
                COALESCE(advance_percent, 5) AS advance_percent
         FROM settings WHERE clinic_id = ? LIMIT 1`
      )
        .bind(clinic.id)
        .first<{ advance_threshold: number; advance_percent: number }>(),
      env.DB.prepare(
        `SELECT id, name, price_pkr AS pricePkr FROM services WHERE clinic_id = ? AND active = 1`
      )
        .bind(clinic.id)
        .all<{ id: string; name: string; pricePkr: number }>(),
    ]);

    if (!doctor) return publicJson({ error: 'Selected doctor not found.' }, request, 404);

    // Server-authoritative bill total from doctor fee + selected clinic services
    const activeServiceMap = new Map(
      (clinicServicesRes.results || []).map((s) => [
        String(s.id),
        { id: String(s.id), name: String(s.name), pricePkr: Number(s.pricePkr || 0) },
      ])
    );
    const uniqueSelectedIds = Array.from(new Set(serviceIds)).filter((id) => activeServiceMap.has(id));
    const selectedServices = uniqueSelectedIds.map((id) => activeServiceMap.get(id)!);
    const servicesSum = selectedServices.reduce((sum, s) => sum + s.pricePkr, 0);
    const doctorFee = Math.max(0, Number(doctor.fee || 0));
    const billTotal = doctorFee + servicesSum;

    const threshold = Number(settingsRow?.advance_threshold ?? DEFAULT_ADVANCE_THRESHOLD);
    const percent = Number(settingsRow?.advance_percent ?? DEFAULT_ADVANCE_PERCENT);
    const advanceAmount = computeAdvanceAmount(billTotal, threshold, percent);
    const advanceRequired = advanceAmount > 0;

    if (advanceRequired) {
      if (!ALLOWED_METHODS.has(paymentMethod)) {
        return publicJson(
          { error: 'Please choose Bank Transfer, JazzCash, or EasyPaisa for advance payment.' },
          request,
          400
        );
      }
      if (!transactionId || transactionId.length < 4) {
        return publicJson(
          { error: 'Please enter a valid transaction ID for your 5% advance transfer.' },
          request,
          400
        );
      }
      if (!uploadedProof) {
        return publicJson(
          {
            error: `Bookings above Rs ${threshold.toLocaleString('en-PK')} require uploading your ${percent}% advance payment screenshot (Rs ${advanceAmount.toLocaleString('en-PK')}).`,
          },
          request,
          400
        );
      }
    }

    // Prevent double-booking the same doctor/date/time slot
    const existingSlot = await env.DB.prepare(
      `SELECT id FROM appointments
       WHERE clinic_id = ? AND doctor_id = ? AND date = ? AND time = ? AND status != 'Cancelled'
       LIMIT 1`
    )
      .bind(clinic.id, doctor.id, date, time)
      .first<{ id: string }>();

    if (existingSlot) {
      return publicJson(
        { error: 'This time slot was just booked by someone else. Please pick another time slot.' },
        request,
        409
      );
    }

    const normalizedPhone = normalizePhoneDigits(rawPhone);
    const formattedPhone =
      normalizedPhone.length === 11
        ? `${normalizedPhone.slice(0, 4)}-${normalizedPhone.slice(4)}`
        : rawPhone;

    // Match existing patient strictly by normalized phone digits inside this clinic only
    const { results: clinicPatients } = await env.DB.prepare(
      'SELECT id, mrn, name, phone FROM patients WHERE clinic_id = ?'
    )
      .bind(clinic.id)
      .all<{ id: string; mrn: string; name: string; phone: string }>();

    const matchedPatient = (clinicPatients || []).find(
      (p) => normalizePhoneDigits(p.phone) === normalizedPhone
    );

    const today = todayISO();
    let patientId = matchedPatient?.id || '';
    const storedPatientName = matchedPatient ? matchedPatient.name : patientName;
    const statements = [];

    if (!matchedPatient) {
      patientId = makeId('pat');
      const mrn = generateNextMrn((clinicPatients || []).map((p) => p.mrn));
      statements.push(
        env.DB.prepare(
          `INSERT INTO patients (
             id, clinic_id, mrn, name, age, gender, phone, cnic, blood_group, city, allergies, chronic_conditions, created_at, last_visit
           ) VALUES (?, ?, ?, ?, 0, 'Other', ?, '', 'Unknown', ?, 'None', 'None', ?, ?)`
        ).bind(
          patientId,
          clinic.id,
          mrn,
          patientName,
          formattedPhone,
          clinic.city || 'Lahore',
          today,
          date
        )
      );
    } else {
      statements.push(
        env.DB.prepare('UPDATE patients SET last_visit = ? WHERE id = ? AND clinic_id = ?').bind(
          date,
          patientId,
          clinic.id
        )
      );
    }

    const maxRow = await env.DB.prepare(
      'SELECT COALESCE(MAX(token_number), 0) AS maxToken, COUNT(*) AS cnt FROM appointments WHERE clinic_id = ? AND doctor_id = ? AND date = ?'
    )
      .bind(clinic.id, doctor.id, date)
      .first<{ maxToken: number; cnt: number }>();

    const maxTokens = Math.max(1, Number(doctor.max_tokens_per_day || 25));
    if (Number(maxRow?.cnt || 0) >= maxTokens) {
      return publicJson(
        { error: 'All tokens for this doctor on the selected date are booked.' },
        request,
        409
      );
    }

    const tokenNumber = Number(maxRow?.maxToken || 0) + 1;
    const aptId = makeId('apt');

    let screenshotKey = '';
    let screenshotName = '';
    let screenshotType = '';

    if (advanceRequired && uploadedProof) {
      const storageKey = `clinics/${clinic.id}/appointments/${aptId}/${uploadedProof.fileName}`;
      const stored = await storeBinary(
        env,
        storageKey,
        uploadedProof.buffer,
        uploadedProof.contentType,
        uploadedProof.fileName
      );
      if (!stored) {
        return publicJson(
          { error: 'File storage is not configured on this server. Contact the clinic desk.' },
          request,
          503
        );
      }
      screenshotKey = stored.storedKey;
      screenshotName = uploadedProof.fileName;
      screenshotType = uploadedProof.contentType;
    }

    const paymentStatus = advanceRequired ? 'advance_pending_verification' : 'none';
    const finalReason =
      selectedServices.length > 0 && reason === 'Online clinic consultation'
        ? selectedServices.map((s) => s.name).join(', ').slice(0, 220)
        : reason;

    statements.push(
      env.DB.prepare(
        `INSERT INTO appointments (
           id, clinic_id, patient_id, patient_name, doctor_id, doctor_name, date, time, reason, token_number, status, source,
           services_json, bill_total, advance_required, advance_amount, payment_status, advance_payment_method,
           transaction_id, advance_screenshot_key, advance_screenshot_name, advance_screenshot_type, created_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Waiting', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        aptId,
        clinic.id,
        patientId,
        storedPatientName,
        doctor.id,
        doctor.name,
        date,
        time,
        finalReason,
        tokenNumber,
        source,
        JSON.stringify(selectedServices),
        billTotal,
        advanceRequired ? 1 : 0,
        advanceAmount,
        paymentStatus,
        advanceRequired ? paymentMethod : '',
        advanceRequired ? transactionId : '',
        screenshotKey,
        screenshotName,
        screenshotType,
        today
      )
    );

    await env.DB.batch(statements);

    return publicJson(
      {
        ok: true,
        booking: {
          id: aptId,
          patientId,
          patientName: storedPatientName,
          tokenNumber,
          clinicName: clinic.name,
          clinicSlug: clinic.slug,
          doctorId: doctor.id,
          doctorName: doctor.name,
          room: doctor.room,
          feePkr: doctorFee,
          services: selectedServices,
          billTotal,
          advanceRequired,
          advanceAmount,
          remainingDue: Math.max(0, billTotal - advanceAmount),
          paymentStatus,
          paymentMethod: advanceRequired ? paymentMethod : '',
          transactionId: advanceRequired ? transactionId : '',
          date,
          time,
          status: 'Waiting',
          source,
          statusLink: `#/clinic/${clinic.slug}/token?phone=${encodeURIComponent(normalizedPhone)}&token=${tokenNumber}`,
        },
      },
      request,
      201
    );
  } catch (err) {
    console.error('Public booking failed:', err);
    return publicJson(
      { error: 'Unable to save your booking right now. Please try again or call the clinic.' },
      request,
      500
    );
  }
};
