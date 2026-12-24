import { PagesFunction } from '../_types';
import { cleanStr, errorJson, json, makeId, parseJsonBody, requireAuth, todayISO } from '../_lib';

const ALLOWED_ROLES = new Set(['Admin', 'Doctor', 'Receptionist', 'Nurse']);

export const onRequestGet: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env, ['Admin']);
  if ('response' in auth) return auth.response;

  const { clinicId } = auth.session;
  const { results } = await env.DB.prepare(
    `SELECT id, name, email, phone, role, shift, joined_date AS joinedDate, active, doctor_id AS doctorId
     FROM staff WHERE clinic_id = ? ORDER BY name ASC`
  )
    .bind(clinicId)
    .all<{
      id: string;
      name: string;
      email: string;
      phone: string;
      role: string;
      shift: string;
      joinedDate: string;
      active: number;
      doctorId: string | null;
    }>();

  const staff = results.map((s) => ({
    ...s,
    active: Boolean(s.active),
    doctorId: s.doctorId || undefined,
  }));

  return json({ staff });
};

export const onRequestPost: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env, ['Admin']);
  if ('response' in auth) return auth.response;

  const body = await parseJsonBody(request);
  if (!body) return errorJson('Invalid JSON payload.', 400);

  const name = cleanStr(body.name, 120);
  const email = cleanStr(body.email, 120).toLowerCase();
  const phone = cleanStr(body.phone, 40);
  const role = ALLOWED_ROLES.has(String(body.role)) ? String(body.role) : 'Receptionist';
  const shift = cleanStr(body.shift, 60) || '09:00 AM – 05:00 PM';

  if (!name || !email || !phone) {
    return errorJson('Name, email, and phone are required.', 400);
  }

  const { clinicId } = auth.session;
  const id = makeId('stf');
  const joinedDate = todayISO();

  await env.DB.prepare(
    `INSERT INTO staff (id, clinic_id, name, email, phone, role, shift, joined_date, active, doctor_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, NULL)`
  )
    .bind(id, clinicId, name, email, phone, role, shift, joinedDate)
    .run();

  return json({ member: { id, name, email, phone, role, shift, joinedDate, active: true } }, 201);
};
