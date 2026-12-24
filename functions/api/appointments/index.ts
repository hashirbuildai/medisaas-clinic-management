import { PagesFunction } from '../_types';
import { cleanStr, errorJson, json, makeId, parseJsonBody, requireAuth, todayISO } from '../_lib';

export const onRequestGet: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env);
  if ('response' in auth) return auth.response;

  const { clinicId, role, doctorId } = auth.session;
  const isDoctorScoped = role === 'doctor' && Boolean(doctorId);

  const { results } = isDoctorScoped
    ? await env.DB.prepare(
        `SELECT id, patient_id AS patientId, patient_name AS patientName,
                doctor_id AS doctorId, doctor_name AS doctorName,
                date, time, reason, token_number AS tokenNumber, status,
                COALESCE(source, 'desk') AS source, created_at AS createdAt
         FROM appointments WHERE clinic_id = ? AND doctor_id = ? ORDER BY date DESC, token_number ASC`
      )
        .bind(clinicId, doctorId)
        .all()
    : await env.DB.prepare(
        `SELECT id, patient_id AS patientId, patient_name AS patientName,
                doctor_id AS doctorId, doctor_name AS doctorName,
                date, time, reason, token_number AS tokenNumber, status,
                COALESCE(source, 'desk') AS source, created_at AS createdAt
         FROM appointments WHERE clinic_id = ? ORDER BY date DESC, token_number ASC`
      )
        .bind(clinicId)
        .all();

  return json({ appointments: results, serverDate: todayISO() });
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
  const patient = await env.DB.prepare('SELECT id, name FROM patients WHERE id = ? AND clinic_id = ?')
    .bind(patientId, clinicId)
    .first<{ id: string; name: string }>();
  if (!patient) return errorJson('Patient not found.', 404);

  const doctor = await env.DB.prepare('SELECT id, name FROM doctors WHERE id = ? AND clinic_id = ?')
    .bind(doctorId, clinicId)
    .first<{ id: string; name: string }>();
  if (!doctor) return errorJson('Doctor not found.', 404);

  const maxRow = await env.DB.prepare(
    'SELECT COALESCE(MAX(token_number), 0) AS maxToken FROM appointments WHERE clinic_id = ? AND doctor_id = ? AND date = ?'
  )
    .bind(clinicId, doctorId, date)
    .first<{ maxToken: number }>();

  const tokenNumber = Number(maxRow?.maxToken || 0) + 1;
  const id = makeId('apt');
  const today = todayISO();

  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO appointments (id, clinic_id, patient_id, patient_name, doctor_id, doctor_name, date, time, reason, token_number, status, source, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Waiting', ?, ?)`
    ).bind(id, clinicId, patient.id, patient.name, doctor.id, doctor.name, date, time, reason, tokenNumber, source, today),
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
        doctorId: doctor.id,
        doctorName: doctor.name,
        date,
        time,
        reason,
        tokenNumber,
        status: 'Waiting',
        source,
        createdAt: today,
      },
    },
    201
  );
};
