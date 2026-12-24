import { PagesFunction } from '../../_types';
import {
  cleanStr,
  createNotification,
  errorJson,
  isValidIsoDate,
  json,
  makeId,
  parseJsonBody,
  parseJsonObjectArray,
  requireAuth,
  todayISO,
} from '../../_lib';
import { mapInboxRow, VisitItemInput } from '../index';

interface BookVisitSelection {
  id?: string;
  visitId?: string;
  date?: string;
  time?: string;
  reason?: string;
  feeEstimate?: number;
  book?: boolean;
  skip?: boolean;
}

function normalizeTime(raw: unknown, fallback = '10:00'): string {
  const s = cleanStr(raw, 10);
  const m = s.match(/^(\d{1,2}):(\d{2})$/);
  return m ? `${m[1].padStart(2, '0')}:${m[2]}` : fallback;
}

export const onRequestPost: PagesFunction<{ id: string }> = async ({ request, env, params }) => {
  const auth = await requireAuth(request, env, ['Admin', 'Receptionist']);
  if ('response' in auth) return auth.response;

  const id = cleanStr(params.id, 80);
  const { clinicId, userId, name: actorName } = auth.session;
  const body = await parseJsonBody<{ visits?: BookVisitSelection[] }>(request);
  if (!body || !Array.isArray(body.visits)) {
    return errorJson('Please select visits to schedule.', 400);
  }

  const msg = await env.DB.prepare('SELECT * FROM inbox_messages WHERE id = ? AND clinic_id = ? LIMIT 1')
    .bind(id, clinicId)
    .first<Record<string, unknown>>();

  if (!msg) return errorJson('Report not found.', 404);
  if (!msg.patient_id) {
    return errorJson('This report is not linked to a patient record.', 400);
  }

  const patient = await env.DB.prepare(
    'SELECT id, name, mrn, phone FROM patients WHERE id = ? AND clinic_id = ? LIMIT 1'
  )
    .bind(String(msg.patient_id), clinicId)
    .first<{ id: string; name: string; mrn: string; phone: string }>();

  if (!patient) return errorJson('Linked patient not found.', 404);

  const doctor = msg.doctor_id
    ? await env.DB.prepare('SELECT id, name, fee FROM doctors WHERE id = ? AND clinic_id = ? LIMIT 1')
        .bind(String(msg.doctor_id), clinicId)
        .first<{ id: string; name: string; fee: number }>()
    : null;

  if (!doctor) {
    return errorJson('Sending doctor profile could not be resolved for booking.', 400);
  }

  const existingVisits = parseJsonObjectArray<VisitItemInput>(msg.visits_json);
  if (existingVisits.length === 0) {
    return errorJson('This message has no treatment schedule visits to book.', 400);
  }

  let bookedIds: string[] = [];
  try {
    const parsed = JSON.parse(String(msg.booked_appointment_ids_json || '[]'));
    if (Array.isArray(parsed)) bookedIds = parsed.filter((x): x is string => typeof x === 'string');
  } catch {
    bookedIds = [];
  }

  const selectionMap = new Map<string, BookVisitSelection>();
  for (const item of body.visits) {
    const key = cleanStr(item.id || item.visitId, 60);
    if (key) selectionMap.set(key, item);
  }

  // Track max token per date in this doctor's queue so multi-visit batch increments cleanly
  const tokenCursorByDate = new Map<string, number>();
  const today = todayISO();
  const statements = [];
  const createdAppointments: Array<Record<string, unknown>> = [];
  const updatedVisits: VisitItemInput[] = [];
  let maxBookedDate = '';

  for (const visit of existingVisits) {
    if (visit.bookedAppointmentId) {
      updatedVisits.push(visit);
      continue;
    }

    const sel = selectionMap.get(visit.id);
    if (!sel) {
      updatedVisits.push(visit);
      continue;
    }

    const finalDate = sel.date && isValidIsoDate(sel.date) ? sel.date.trim() : visit.date;
    const finalTime = sel.time ? normalizeTime(sel.time, visit.time) : visit.time;
    const finalReason = cleanStr(sel.reason, 220) || visit.reason;
    const finalFee =
      sel.feeEstimate !== undefined ? Math.max(0, Math.round(Number(sel.feeEstimate) || 0)) : Math.max(0, Number(visit.feeEstimate || doctor.fee));

    if (sel.skip || sel.book === false) {
      updatedVisits.push({
        ...visit,
        date: finalDate,
        time: finalTime,
        reason: finalReason,
        feeEstimate: finalFee,
        skipped: true,
      });
      continue;
    }

    if (!isValidIsoDate(finalDate)) {
      return errorJson(`Invalid date for visit "${finalReason}".`, 400);
    }

    let nextToken = tokenCursorByDate.get(finalDate);
    if (nextToken === undefined) {
      const maxRow = await env.DB.prepare(
        `SELECT COALESCE(MAX(token_number), 0) AS maxToken FROM appointments WHERE clinic_id = ? AND doctor_id = ? AND date = ?`
      )
        .bind(clinicId, doctor.id, finalDate)
        .first<{ maxToken: number }>();
      nextToken = Number(maxRow?.maxToken || 0) + 1;
    } else {
      nextToken += 1;
    }
    tokenCursorByDate.set(finalDate, nextToken);

    const aptId = makeId('apt');
    const billTotal = finalFee > 0 ? finalFee : Math.max(0, Number(doctor.fee || 0));

    statements.push(
      env.DB.prepare(
        `INSERT INTO appointments (
           id, clinic_id, patient_id, patient_name, doctor_id, doctor_name,
           date, time, reason, token_number, status, source, bill_total,
           payment_status, billing_status, paid_total, report_id, created_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Waiting', 'doctor_report', ?, 'none', 'unpaid', 0, ?, ?)`
      ).bind(
        aptId,
        clinicId,
        patient.id,
        patient.name,
        doctor.id,
        doctor.name,
        finalDate,
        finalTime,
        finalReason,
        nextToken,
        billTotal,
        id,
        today
      )
    );

    if (!maxBookedDate || finalDate > maxBookedDate) maxBookedDate = finalDate;
    bookedIds.push(aptId);

    const createdObj = {
      id: aptId,
      patientId: patient.id,
      patientName: patient.name,
      patientMrn: patient.mrn,
      patientPhone: patient.phone,
      doctorId: doctor.id,
      doctorName: doctor.name,
      date: finalDate,
      time: finalTime,
      reason: finalReason,
      tokenNumber: nextToken,
      status: 'Waiting',
      source: 'doctor_report',
      services: [],
      billTotal,
      advanceRequired: false,
      advanceAmount: 0,
      paymentStatus: 'none',
      billingStatus: 'unpaid',
      paidTotal: 0,
      reportId: id,
      createdAt: today,
    };
    createdAppointments.push(createdObj);

    updatedVisits.push({
      ...visit,
      date: finalDate,
      time: finalTime,
      reason: finalReason,
      feeEstimate: billTotal,
      skipped: false,
      bookedAppointmentId: aptId,
      bookedToken: nextToken,
    });
  }

  const allResolvedOrBooked = updatedVisits.every((v) => Boolean(v.bookedAppointmentId));
  const anyBooked = updatedVisits.some((v) => Boolean(v.bookedAppointmentId));
  const nextStatus = allResolvedOrBooked
    ? 'Booked'
    : anyBooked
      ? 'Partially Booked'
      : String(msg.status || 'New');

  if (maxBookedDate) {
    statements.push(
      env.DB.prepare('UPDATE patients SET last_visit = ? WHERE id = ? AND clinic_id = ?').bind(
        today,
        patient.id,
        clinicId
      )
    );
  }

  statements.push(
    env.DB.prepare(
      `UPDATE inbox_messages
       SET visits_json = ?,
           booked_appointment_ids_json = ?,
           status = ?,
           read_by_admin = 1,
           read_by_doctor = CASE WHEN ? > 0 THEN 0 ELSE read_by_doctor END,
           updated_at = datetime('now')
       WHERE id = ? AND clinic_id = ?`
    ).bind(
      JSON.stringify(updatedVisits),
      JSON.stringify(bookedIds),
      nextStatus,
      createdAppointments.length,
      id,
      clinicId
    )
  );

  await env.DB.batch(statements);

  if (createdAppointments.length > 0 && msg.sender_user_id) {
    await createNotification(env, {
      clinicId,
      title: `Appointments Booked from Schedule Report`,
      message: `${actorName} booked ${createdAppointments.length} follow-up visit(s) for ${patient.name} (${patient.mrn}).`,
      type: 'visits_booked',
      priority: 'Normal',
      link: '/inbox',
      audienceType: 'specific_user',
      targetUserId: String(msg.sender_user_id),
      createdByUserId: userId,
      createdByName: actorName,
    });
  }

  const updatedMsg = await env.DB.prepare('SELECT * FROM inbox_messages WHERE id = ? AND clinic_id = ?')
    .bind(id, clinicId)
    .first();

  return json({
    ok: true,
    createdCount: createdAppointments.length,
    createdAppointments,
    message: updatedMsg ? mapInboxRow(updatedMsg as never) : null,
  });
};
