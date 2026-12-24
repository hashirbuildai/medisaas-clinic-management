import { PagesFunction } from '../_types';
import { cleanStr, errorJson, json, makeId, parseJsonBody, requireAuth, todayISO } from '../_lib';

export const onRequestGet: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env);
  if ('response' in auth) return auth.response;

  const { clinicId } = auth.session;
  const { results } = await env.DB.prepare(
    `SELECT id, patient_id AS patientId, date, bp, pulse, temperature, weight, spo2, recorded_by AS recordedBy
     FROM vitals WHERE clinic_id = ? ORDER BY date DESC, rowid DESC`
  )
    .bind(clinicId)
    .all();

  return json({ vitals: results });
};

export const onRequestPost: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env, ['Admin', 'Doctor', 'Nurse']);
  if ('response' in auth) return auth.response;

  const body = await parseJsonBody(request);
  if (!body) return errorJson('Invalid JSON payload.', 400);

  const patientId = cleanStr(body.patientId, 80);
  const bp = cleanStr(body.bp, 20);
  const pulse = Math.max(20, Math.min(250, Number(body.pulse) || 76));
  const temperature = cleanStr(body.temperature, 20) || '98.4°F';
  const weight = cleanStr(body.weight, 20);
  const spo2 = Math.max(50, Math.min(100, Number(body.spo2) || 98));
  const date = cleanStr(body.date, 20) || todayISO();

  if (!patientId || !bp || !weight) {
    return errorJson('Patient, blood pressure, and weight are required.', 400);
  }

  const { clinicId, name } = auth.session;
  const patient = await env.DB.prepare('SELECT id FROM patients WHERE id = ? AND clinic_id = ?')
    .bind(patientId, clinicId)
    .first();
  if (!patient) return errorJson('Patient not found.', 404);

  const id = makeId('vit');
  await env.DB.prepare(
    `INSERT INTO vitals (id, clinic_id, patient_id, date, bp, pulse, temperature, weight, spo2, recorded_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(id, clinicId, patientId, date, bp, pulse, temperature, weight, spo2, name)
    .run();

  return json(
    {
      vital: { id, patientId, date, bp, pulse, temperature, weight, spo2, recordedBy: name },
    },
    201
  );
};
