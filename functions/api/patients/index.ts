import { PagesFunction } from '../_types';
import { cleanStr, errorJson, json, makeId, parseJsonBody, requireAuth, todayISO } from '../_lib';

export const onRequestGet: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env);
  if ('response' in auth) return auth.response;

  const { clinicId, role, doctorId } = auth.session;
  const isDoctorScoped = role === 'doctor' && Boolean(doctorId);

  const { results } = isDoctorScoped
    ? await env.DB.prepare(
        `SELECT p.id, p.mrn, p.name, p.age, p.gender, p.phone, p.cnic, p.blood_group AS bloodGroup, p.city, p.allergies,
                p.chronic_conditions AS chronicConditions, p.created_at AS createdAt, p.last_visit AS lastVisit
         FROM patients p
         WHERE p.clinic_id = ?
           AND (
             EXISTS (SELECT 1 FROM appointments a WHERE a.clinic_id = p.clinic_id AND a.patient_id = p.id AND a.doctor_id = ?)
             OR EXISTS (SELECT 1 FROM prescriptions rx WHERE rx.clinic_id = p.clinic_id AND rx.patient_id = p.id AND rx.doctor_id = ?)
           )
         ORDER BY p.created_at DESC, p.rowid DESC`
      )
        .bind(clinicId, doctorId, doctorId)
        .all()
    : await env.DB.prepare(
        `SELECT id, mrn, name, age, gender, phone, cnic, blood_group AS bloodGroup, city, allergies,
                chronic_conditions AS chronicConditions, created_at AS createdAt, last_visit AS lastVisit
         FROM patients WHERE clinic_id = ? ORDER BY created_at DESC, rowid DESC`
      )
        .bind(clinicId)
        .all();

  return json({ patients: results });
};

export const onRequestPost: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env, ['Admin', 'Doctor', 'Receptionist', 'Nurse']);
  if ('response' in auth) return auth.response;

  const body = await parseJsonBody(request);
  if (!body) return errorJson('Invalid JSON payload.', 400);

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

  const { clinicId } = auth.session;
  const countRow = await env.DB.prepare('SELECT COUNT(*) AS cnt FROM patients WHERE clinic_id = ?')
    .bind(clinicId)
    .first<{ cnt: number }>();
  const mrn = `MR-${2401 + Number(countRow?.cnt || 0)}`;
  const id = makeId('pat');
  const today = todayISO();

  await env.DB.prepare(
    `INSERT INTO patients (id, clinic_id, mrn, name, age, gender, phone, cnic, blood_group, city, allergies, chronic_conditions, created_at, last_visit)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(id, clinicId, mrn, name, age, gender, phone, cnic, bloodGroup, city, allergies, chronicConditions, today, today)
    .run();

  return json(
    {
      patient: {
        id,
        mrn,
        name,
        age,
        gender,
        phone,
        cnic,
        bloodGroup,
        city,
        allergies,
        chronicConditions,
        createdAt: today,
        lastVisit: today,
      },
    },
    201
  );
};
