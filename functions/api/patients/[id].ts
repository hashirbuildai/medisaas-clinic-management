import { PagesFunction } from '../_types';
import { cleanStr, errorJson, json, parseJsonBody, requireAuth } from '../_lib';

export const onRequestGet: PagesFunction<{ id: string }> = async ({ request, env, params }) => {
  const auth = await requireAuth(request, env);
  if ('response' in auth) return auth.response;

  const { clinicId } = auth.session;
  const id = cleanStr(params.id, 80);
  const patient = await env.DB.prepare(
    `SELECT id, mrn, name, age, gender, phone, cnic, blood_group AS bloodGroup, city, allergies,
            chronic_conditions AS chronicConditions, created_at AS createdAt, last_visit AS lastVisit
     FROM patients WHERE id = ? AND clinic_id = ?`
  )
    .bind(id, clinicId)
    .first();

  if (!patient) return errorJson('Patient not found.', 404);
  return json({ patient });
};

export const onRequestPut: PagesFunction<{ id: string }> = async ({ request, env, params }) => {
  const auth = await requireAuth(request, env, ['Admin', 'Doctor', 'Receptionist', 'Nurse']);
  if ('response' in auth) return auth.response;

  const body = await parseJsonBody(request);
  if (!body) return errorJson('Invalid JSON payload.', 400);

  const id = cleanStr(params.id, 80);
  const { clinicId } = auth.session;

  const existing = await env.DB.prepare('SELECT id FROM patients WHERE id = ? AND clinic_id = ?')
    .bind(id, clinicId)
    .first();
  if (!existing) return errorJson('Patient not found.', 404);

  const name = cleanStr(body.name, 120);
  const age = Math.round(Number(body.age));
  const gender = ['Male', 'Female', 'Other'].includes(String(body.gender)) ? String(body.gender) : 'Male';
  const phone = cleanStr(body.phone, 40);
  const cnic = cleanStr(body.cnic, 30);
  const bloodGroup = cleanStr(body.bloodGroup, 10) || 'Unknown';
  const city = cleanStr(body.city, 60) || 'Lahore';
  const allergies = cleanStr(body.allergies, 200) || 'None';
  const chronicConditions = cleanStr(body.chronicConditions, 250) || 'None';

  if (!name || !phone || !Number.isFinite(age) || age < 0 || age > 130) {
    return errorJson('Valid name, age, and phone are required.', 400);
  }

  await env.DB.prepare(
    `UPDATE patients
     SET name = ?, age = ?, gender = ?, phone = ?, cnic = ?, blood_group = ?, city = ?, allergies = ?, chronic_conditions = ?
     WHERE id = ? AND clinic_id = ?`
  )
    .bind(name, age, gender, phone, cnic, bloodGroup, city, allergies, chronicConditions, id, clinicId)
    .run();

  return json({ ok: true });
};

export const onRequestDelete: PagesFunction<{ id: string }> = async ({ request, env, params }) => {
  const auth = await requireAuth(request, env, ['Admin']);
  if ('response' in auth) return auth.response;

  const id = cleanStr(params.id, 80);
  const { clinicId } = auth.session;
  const res = await env.DB.prepare('DELETE FROM patients WHERE id = ? AND clinic_id = ?')
    .bind(id, clinicId)
    .run();

  if (!res.meta.changes) return errorJson('Patient not found.', 404);
  return json({ ok: true });
};
