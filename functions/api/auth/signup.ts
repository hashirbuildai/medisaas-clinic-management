import { PagesFunction } from '../_types';
import {
  buildSessionCookie,
  cleanStr,
  createSession,
  errorJson,
  hashPassword,
  json,
  makeId,
  parseJsonBody,
  todayISO,
} from '../_lib';

const ALLOWED_PLANS = new Set(['Starter', 'Growth', 'Pro']);

export const onRequestPost: PagesFunction = async ({ request, env }) => {
  const body = await parseJsonBody(request);
  if (!body) return errorJson('Invalid JSON payload.', 400);

  const clinicName = cleanStr(body.clinicName, 120);
  const ownerName = cleanStr(body.ownerName, 100);
  const email = cleanStr(body.email, 120).toLowerCase();
  const phone = cleanStr(body.phone, 40);
  const city = cleanStr(body.city, 60) || 'Lahore';
  const password = typeof body.password === 'string' ? body.password : '';
  const plan = ALLOWED_PLANS.has(String(body.plan)) ? String(body.plan) : 'Growth';

  if (!clinicName || !ownerName || !email || !phone) {
    return errorJson('Clinic name, owner name, email, and phone are required.', 400);
  }
  if (!email.includes('@')) {
    return errorJson('Please enter a valid email address.', 400);
  }
  if (password.length < 6) {
    return errorJson('Password must be at least 6 characters.', 400);
  }

  try {
    const existing = await env.DB.prepare('SELECT id FROM users WHERE email = ?')
      .bind(email)
      .first();
    if (existing) {
      return errorJson('An account with this email already exists.', 409);
    }

    const clinicId = makeId('clinic');
    const userId = makeId('usr');
    const staffId = makeId('stf');
    const passwordHash = await hashPassword(password);
    const initials = clinicName
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || '')
      .join('') || 'MS';

    await env.DB.batch([
      env.DB.prepare(
        'INSERT INTO clinics (id, name, owner_name, email, phone, address, city, plan, website_enabled) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)'
      ).bind(clinicId, clinicName, ownerName, email, phone, '', city, plan),
      env.DB.prepare(
        'INSERT INTO users (id, clinic_id, name, email, password_hash, role, doctor_id, active) VALUES (?, ?, ?, ?, ?, ?, NULL, 1)'
      ).bind(userId, clinicId, ownerName, email, passwordHash, 'Admin'),
      env.DB.prepare(
        `INSERT INTO settings (
          clinic_id, clinic_name, logo_initials, owner_name, email, phone, address, city, plan,
          open_time, close_time, working_days, default_consultation_fee, follow_up_fee,
          emergency_fee, tax_percent, receipt_footer, registration_no, website_enabled
        ) VALUES (?, ?, ?, ?, ?, ?, '', ?, ?, '09:00', '21:00', '["Mon","Tue","Wed","Thu","Fri","Sat"]', 2000, 1000, 3500, 0, ?, '', 0)`
      ).bind(
        clinicId,
        clinicName,
        initials,
        ownerName,
        email,
        phone,
        city,
        plan,
        `Thank you for visiting ${clinicName}. Please bring this receipt on your next follow-up visit.`
      ),
      env.DB.prepare(
        'INSERT INTO staff (id, clinic_id, name, email, phone, role, shift, joined_date, active, doctor_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, NULL)'
      ).bind(staffId, clinicId, ownerName, email, phone, 'Admin', '09:00 AM – 06:00 PM', todayISO()),
    ]);

    const sessionData = {
      userId,
      clinicId,
      name: ownerName,
      email,
      role: 'Admin' as const,
      doctorId: null,
      createdAt: new Date().toISOString(),
    };
    const token = await createSession(env, sessionData);

    return json(
      {
        user: {
          id: userId,
          name: ownerName,
          email,
          role: 'Admin',
          doctorId: undefined,
        },
        clinicId,
      },
      201,
      { 'Set-Cookie': buildSessionCookie(token, request) }
    );
  } catch {
    return errorJson('Could not create clinic account.', 500);
  }
};
