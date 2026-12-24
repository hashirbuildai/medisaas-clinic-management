import { PagesFunction } from '../../_types';
import {
  buildDemoAdvanceSvg,
  cleanStr,
  errorJson,
  readBinary,
  requireAuth,
  safeHeaderFilename,
} from '../../_lib';

export const onRequestGet: PagesFunction<{ id: string }> = async ({ request, env, params }) => {
  const auth = await requireAuth(request, env, ['Admin', 'Doctor', 'Receptionist']);
  if ('response' in auth) return auth.response;

  const id = cleanStr(params.id, 80);
  const { clinicId, role, doctorId } = auth.session;
  const isDoctorScoped = role === 'doctor' && Boolean(doctorId);

  const apt = isDoctorScoped
    ? await env.DB.prepare(
        `SELECT id, patient_name, date, advance_amount, advance_payment_method, transaction_id,
                advance_screenshot_key, advance_screenshot_name, advance_screenshot_type
         FROM appointments WHERE id = ? AND clinic_id = ? AND doctor_id = ? LIMIT 1`
      )
        .bind(id, clinicId, doctorId)
        .first<Record<string, unknown>>()
    : await env.DB.prepare(
        `SELECT id, patient_name, date, advance_amount, advance_payment_method, transaction_id,
                advance_screenshot_key, advance_screenshot_name, advance_screenshot_type
         FROM appointments WHERE id = ? AND clinic_id = ? LIMIT 1`
      )
        .bind(id, clinicId)
        .first<Record<string, unknown>>();

  if (!apt) return errorJson('Appointment not found.', 404);

  const key = String(apt.advance_screenshot_key || '');
  if (!key) return errorJson('No payment screenshot uploaded for this appointment.', 404);

  const url = new URL(request.url);
  const dispositionType = url.searchParams.get('download') === '1' ? 'attachment' : 'inline';
  const fileName = safeHeaderFilename(String(apt.advance_screenshot_name || 'advance-proof.png'));

  if (key.startsWith('demo:')) {
    const svg = buildDemoAdvanceSvg({
      method: String(apt.advance_payment_method || 'Bank Transfer'),
      amount: Number(apt.advance_amount || 0),
      txnId: String(apt.transaction_id || 'DEMO-TXN'),
      patientName: String(apt.patient_name || 'Patient'),
      date: String(apt.date || ''),
    });
    return new Response(svg, {
      status: 200,
      headers: {
        'Content-Type': 'image/svg+xml; charset=utf-8',
        'Content-Disposition': `${dispositionType}; filename="${fileName.replace(/\.[^.]+$/, '')}.svg"`,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, no-store',
      },
    });
  }

  const stored = await readBinary(env, key);
  if (!stored) return errorJson('Screenshot file not found in storage.', 404);

  return new Response(stored.body, {
    status: 200,
    headers: {
      'Content-Type': String(apt.advance_screenshot_type || 'application/octet-stream'),
      'Content-Disposition': `${dispositionType}; filename="${fileName}"`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    },
  });
};
