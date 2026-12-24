import { PagesFunction } from '../_types';
import { cleanStr, errorJson, json, makeId, parseJsonBody, requireAuth, todayISO } from '../_lib';

interface RxRow {
  id: string;
  patient_id: string;
  doctor_id: string;
  doctor_name: string;
  date: string;
  diagnosis: string;
  notes: string;
  items_json: string;
}

export const onRequestGet: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env);
  if ('response' in auth) return auth.response;

  const { clinicId, role, doctorId } = auth.session;
  const isDoctorScoped = role === 'doctor' && Boolean(doctorId);

  const { results } = isDoctorScoped
    ? await env.DB.prepare(
        `SELECT id, patient_id, doctor_id, doctor_name, date, diagnosis, notes, items_json
         FROM prescriptions WHERE clinic_id = ? AND doctor_id = ? ORDER BY date DESC, rowid DESC`
      )
        .bind(clinicId, doctorId)
        .all<RxRow>()
    : await env.DB.prepare(
        `SELECT id, patient_id, doctor_id, doctor_name, date, diagnosis, notes, items_json
         FROM prescriptions WHERE clinic_id = ? ORDER BY date DESC, rowid DESC`
      )
        .bind(clinicId)
        .all<RxRow>();

  const prescriptions = results.map((r) => {
    let items: unknown[] = [];
    try {
      const parsed = JSON.parse(r.items_json);
      items = Array.isArray(parsed) ? parsed : [];
    } catch {
      items = [];
    }
    return {
      id: r.id,
      patientId: r.patient_id,
      doctorId: r.doctor_id,
      doctorName: r.doctor_name,
      date: r.date,
      diagnosis: r.diagnosis,
      notes: r.notes || '',
      items,
    };
  });

  return json({ prescriptions });
};

export const onRequestPost: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env, ['Admin', 'Doctor']);
  if ('response' in auth) return auth.response;

  const body = await parseJsonBody(request);
  if (!body) return errorJson('Invalid JSON payload.', 400);

  const patientId = cleanStr(body.patientId, 80);
  const requestedDoctorId = cleanStr(body.doctorId, 80);
  const doctorId =
    auth.session.role === 'doctor' && auth.session.doctorId
      ? auth.session.doctorId
      : requestedDoctorId;
  const diagnosis = cleanStr(body.diagnosis, 200);
  const notes = cleanStr(body.notes, 500);
  const date = cleanStr(body.date, 20) || todayISO();
  const rawItems = Array.isArray(body.items) ? body.items : [];

  const items = rawItems
    .filter((i): i is Record<string, unknown> => Boolean(i && typeof i === 'object'))
    .map((i) => ({
      medicine: cleanStr(i.medicine, 120),
      dosage: cleanStr(i.dosage, 40),
      duration: cleanStr(i.duration, 40),
      instructions: cleanStr(i.instructions, 120),
    }))
    .filter((i) => i.medicine.length > 0);

  if (!patientId || !doctorId || !diagnosis || items.length === 0) {
    return errorJson('Patient, doctor, diagnosis, and at least one medicine are required.', 400);
  }

  const { clinicId } = auth.session;
  const patient = await env.DB.prepare('SELECT id FROM patients WHERE id = ? AND clinic_id = ?')
    .bind(patientId, clinicId)
    .first();
  if (!patient) return errorJson('Patient not found.', 404);

  const doctor = await env.DB.prepare('SELECT id, name FROM doctors WHERE id = ? AND clinic_id = ?')
    .bind(doctorId, clinicId)
    .first<{ id: string; name: string }>();
  if (!doctor) return errorJson('Doctor not found.', 404);

  const id = makeId('rx');
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO prescriptions (id, clinic_id, patient_id, doctor_id, doctor_name, date, diagnosis, notes, items_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(id, clinicId, patientId, doctor.id, doctor.name, date, diagnosis, notes, JSON.stringify(items)),
    env.DB.prepare('UPDATE patients SET last_visit = ? WHERE id = ? AND clinic_id = ?').bind(
      date,
      patientId,
      clinicId
    ),
  ]);

  return json(
    {
      prescription: {
        id,
        patientId,
        doctorId: doctor.id,
        doctorName: doctor.name,
        date,
        diagnosis,
        notes,
        items,
      },
    },
    201
  );
};
