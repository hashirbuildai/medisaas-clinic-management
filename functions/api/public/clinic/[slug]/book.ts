import {
  checkPublicRateLimit,
  cleanStr,
  isProPlan,
  isValidIsoDate,
  isValidPhone,
  makeId,
  normalizePhoneDigits,
  parseJsonBody,
  publicJson,
  publicOptions,
  todayISO,
  validatePublicApiAccess,
} from '../../../_lib';
import { PagesFunction } from '../../../_types';

export const onRequestOptions: PagesFunction = async ({ request }) => publicOptions(request);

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

    const body = await parseJsonBody(request);
    if (!body) return publicJson({ error: 'Invalid JSON request.' }, request, 400);

    const patientName = cleanStr(body.patientName, 100);
    const rawPhone = cleanStr(body.phone, 30);
    const doctorId = cleanStr(body.doctorId, 80);
    const date = isValidIsoDate(body.date) ? String(body.date).trim() : todayISO();
    const rawTime = cleanStr(body.time, 10);
    const timeMatch = rawTime.match(/^(\d{1,2}):(\d{2})$/);
    const time = timeMatch
      ? `${timeMatch[1].padStart(2, '0')}:${timeMatch[2]}`
      : '';
    const reason = cleanStr(body.reason, 220) || 'Online clinic consultation';
    const consent = Boolean(body.consent);
    const source = body.source === 'website' ? 'website' : 'website_ai';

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

    if (!isProPlan(clinic.plan) || !Number(clinic.website_enabled ?? 1)) {
      return publicJson(
        { error: 'Online AI booking is available on the Pro plan only.', upgradeRequired: true },
        request,
        403
      );
    }

    const doctor = await env.DB.prepare(
      `SELECT id, name, fee, room, max_tokens_per_day
       FROM doctors WHERE id = ? AND clinic_id = ? AND COALESCE(show_on_website, 1) = 1 LIMIT 1`
    )
      .bind(doctorId, clinic.id)
      .first<{ id: string; name: string; fee: number; room: string; max_tokens_per_day: number }>();

    if (!doctor) return publicJson({ error: 'Selected doctor not found.' }, request, 404);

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

    statements.push(
      env.DB.prepare(
        `INSERT INTO appointments (
           id, clinic_id, patient_id, patient_name, doctor_id, doctor_name, date, time, reason, token_number, status, source, created_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Waiting', ?, ?)`
      ).bind(
        aptId,
        clinic.id,
        patientId,
        storedPatientName,
        doctor.id,
        doctor.name,
        date,
        time,
        reason,
        tokenNumber,
        source,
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
          feePkr: Number(doctor.fee || 0),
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
