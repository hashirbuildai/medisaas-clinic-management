import { PagesFunction } from '../_types';
import { cleanStr, errorJson, json, makeId, parseJsonBody, parseJsonObjectArray, requireAuth, todayISO } from '../_lib';

interface AptServiceItem {
  id: string;
  name: string;
  pricePkr: number;
}

function mapAppointmentRow(r: Record<string, unknown>) {
  return {
    id: String(r.id),
    patientId: String(r.patientId),
    patientName: String(r.patientName),
    patientMrn: String(r.patientMrn || ''),
    patientPhone: String(r.patientPhone || ''),
    doctorId: String(r.doctorId),
    doctorName: String(r.doctorName),
    date: String(r.date),
    time: String(r.time),
    reason: String(r.reason),
    tokenNumber: Number(r.tokenNumber || 0),
    status: String(r.status || 'Waiting'),
    source: String(r.source || 'desk'),
    services: parseJsonObjectArray<AptServiceItem>(r.servicesJson),
    billTotal: Number(r.billTotal || 0),
    advanceRequired: Boolean(Number(r.advanceRequired || 0)),
    advanceAmount: Number(r.advanceAmount || 0),
    paymentStatus: String(r.paymentStatus || 'none'),
    advancePaymentMethod: String(r.advancePaymentMethod || ''),
    transactionId: String(r.transactionId || ''),
    hasAdvanceScreenshot: Boolean(r.advanceScreenshotKey),
    advanceScreenshotName: String(r.advanceScreenshotName || ''),
    advanceScreenshotType: String(r.advanceScreenshotType || ''),
    advanceVerifiedBy: r.advanceVerifiedBy ? String(r.advanceVerifiedBy) : undefined,
    advanceVerifiedAt: r.advanceVerifiedAt ? String(r.advanceVerifiedAt) : undefined,
    advanceRejectReason: String(r.advanceRejectReason || ''),
    billingStatus: String(r.billingStatus || 'unpaid'),
    paidTotal: Number(r.paidTotal || 0),
    reportId: r.reportId ? String(r.reportId) : undefined,
    createdAt: String(r.createdAt || ''),
  };
}

export const onRequestGet: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env);
  if ('response' in auth) return auth.response;

  const { clinicId, role, doctorId } = auth.session;
  const isDoctorScoped = role === 'doctor' && Boolean(doctorId);

  const selectCols = `a.id, a.patient_id AS patientId, a.patient_name AS patientName,
                COALESCE(p.mrn, '') AS patientMrn, COALESCE(p.phone, '') AS patientPhone,
                a.doctor_id AS doctorId, a.doctor_name AS doctorName,
                a.date, a.time, a.reason, a.token_number AS tokenNumber, a.status,
                COALESCE(a.source, 'desk') AS source,
                COALESCE(a.services_json, '[]') AS servicesJson,
                COALESCE(a.bill_total, 0) AS billTotal,
                COALESCE(a.advance_required, 0) AS advanceRequired,
                COALESCE(a.advance_amount, 0) AS advanceAmount,
                COALESCE(a.payment_status, 'none') AS paymentStatus,
                COALESCE(a.advance_payment_method, '') AS advancePaymentMethod,
                COALESCE(a.transaction_id, '') AS transactionId,
                COALESCE(a.advance_screenshot_key, '') AS advanceScreenshotKey,
                COALESCE(a.advance_screenshot_name, '') AS advanceScreenshotName,
                COALESCE(a.advance_screenshot_type, '') AS advanceScreenshotType,
                a.advance_verified_by AS advanceVerifiedBy,
                a.advance_verified_at AS advanceVerifiedAt,
                COALESCE(a.advance_reject_reason, '') AS advanceRejectReason,
                COALESCE(a.billing_status, 'unpaid') AS billingStatus,
                COALESCE(a.paid_total, 0) AS paidTotal,
                a.report_id AS reportId,
                a.created_at AS createdAt`;

  const { results } = isDoctorScoped
    ? await env.DB.prepare(
        `SELECT ${selectCols}
         FROM appointments a
         LEFT JOIN patients p ON p.id = a.patient_id AND p.clinic_id = a.clinic_id
         WHERE a.clinic_id = ? AND a.doctor_id = ?
         ORDER BY a.date DESC, a.token_number ASC`
      )
        .bind(clinicId, doctorId)
        .all<Record<string, unknown>>()
    : await env.DB.prepare(
        `SELECT ${selectCols}
         FROM appointments a
         LEFT JOIN patients p ON p.id = a.patient_id AND p.clinic_id = a.clinic_id
         WHERE a.clinic_id = ?
         ORDER BY a.date DESC, a.token_number ASC`
      )
        .bind(clinicId)
        .all<Record<string, unknown>>();

  return json({
    appointments: (results || []).map(mapAppointmentRow),
    serverDate: todayISO(),
  });
};

export const onRequestPost: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env, ['Admin', 'Doctor', 'Receptionist']);
  if ('response' in auth) return auth.response;

  const body = await parseJsonBody(request);
  if (!body) return errorJson('Invalid JSON payload.', 400);

  const patientId = cleanStr(body.patientId, 80);
  const requestedDoctorId = cleanStr(body.doctorId, 80);
  const doctorId =
    auth.session.role === 'doctor' && auth.session.doctorId
      ? auth.session.doctorId
      : requestedDoctorId;
  const rawDate = cleanStr(body.date, 20);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : todayISO();
  const rawTime = cleanStr(body.time, 10);
  const tm = rawTime.match(/^(\d{1,2}):(\d{2})$/);
  const time = tm ? `${tm[1].padStart(2, '0')}:${tm[2]}` : '10:00';
  const reason = cleanStr(body.reason, 250);
  const source = body.source === 'website_ai' || body.source === 'website' ? body.source : 'desk';

  if (!patientId || !doctorId || !reason) {
    return errorJson('Patient, doctor, and reason are required.', 400);
  }

  const { clinicId } = auth.session;
  const patient = await env.DB.prepare('SELECT id, name, mrn, phone FROM patients WHERE id = ? AND clinic_id = ?')
    .bind(patientId, clinicId)
    .first<{ id: string; name: string; mrn: string; phone: string }>();
  if (!patient) return errorJson('Patient not found.', 404);

  const doctor = await env.DB.prepare('SELECT id, name, fee FROM doctors WHERE id = ? AND clinic_id = ?')
    .bind(doctorId, clinicId)
    .first<{ id: string; name: string; fee: number }>();
  if (!doctor) return errorJson('Doctor not found.', 404);

  const maxRow = await env.DB.prepare(
    'SELECT COALESCE(MAX(token_number), 0) AS maxToken FROM appointments WHERE clinic_id = ? AND doctor_id = ? AND date = ?'
  )
    .bind(clinicId, doctorId, date)
    .first<{ maxToken: number }>();

  const tokenNumber = Number(maxRow?.maxToken || 0) + 1;
  const id = makeId('apt');
  const today = todayISO();
  const billTotal = Math.max(0, Number(doctor.fee || 0));

  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO appointments (id, clinic_id, patient_id, patient_name, doctor_id, doctor_name, date, time, reason, token_number, status, source, bill_total, payment_status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Waiting', ?, ?, 'none', ?)`
    ).bind(id, clinicId, patient.id, patient.name, doctor.id, doctor.name, date, time, reason, tokenNumber, source, billTotal, today),
    env.DB.prepare('UPDATE patients SET last_visit = ? WHERE id = ? AND clinic_id = ?').bind(
      date,
      patient.id,
      clinicId
    ),
  ]);

  return json(
    {
      appointment: {
        id,
        patientId: patient.id,
        patientName: patient.name,
        patientMrn: patient.mrn,
        patientPhone: patient.phone,
        doctorId: doctor.id,
        doctorName: doctor.name,
        date,
        time,
        reason,
        tokenNumber,
        status: 'Waiting',
        source,
        services: [],
        billTotal,
        advanceRequired: false,
        advanceAmount: 0,
        paymentStatus: 'none',
        billingStatus: 'unpaid',
        paidTotal: 0,
        createdAt: today,
      },
    },
    201
  );
};
