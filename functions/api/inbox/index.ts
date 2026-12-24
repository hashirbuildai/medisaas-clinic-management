import { PagesFunction } from '../_types';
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
  sanitizeFilename,
  storeBinary,
} from '../_lib';

const ALLOWED_TYPES = new Set([
  'Treatment Schedule Report',
  'Patient Note',
  'Leave Request',
  'Stock/Equipment Request',
  'General Message',
]);
const ALLOWED_PRIORITIES = new Set(['Low', 'Normal', 'High', 'Urgent']);
const ALLOWED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'application/pdf',
]);
const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

export interface VisitItemInput {
  id: string;
  date: string;
  time: string;
  reason: string;
  feeEstimate: number;
  notes: string;
  bookedAppointmentId?: string;
  bookedToken?: number;
  skipped?: boolean;
}

interface InboxRow {
  id: string;
  clinic_id: string;
  sender_user_id: string;
  sender_name: string;
  sender_role: string;
  doctor_id: string | null;
  doctor_name: string;
  message_type: string;
  patient_id: string | null;
  patient_name: string;
  patient_mrn: string;
  subject: string;
  message: string;
  priority: string;
  status: string;
  diagnosis: string;
  treatment_plan: string;
  visits_json: string;
  booked_appointment_ids_json: string;
  attachment_key: string;
  attachment_name: string;
  attachment_type: string;
  admin_reply: string;
  replied_by: string | null;
  replied_at: string | null;
  read_by_admin: number;
  read_by_doctor: number;
  created_at: string;
  updated_at: string;
}

export function mapInboxRow(r: InboxRow) {
  let bookedIds: string[] = [];
  try {
    const parsed = JSON.parse(r.booked_appointment_ids_json || '[]');
    if (Array.isArray(parsed)) bookedIds = parsed.filter((x): x is string => typeof x === 'string');
  } catch {
    bookedIds = [];
  }
  return {
    id: r.id,
    clinicId: r.clinic_id,
    senderUserId: r.sender_user_id,
    senderName: r.sender_name,
    senderRole: r.sender_role,
    doctorId: r.doctor_id || undefined,
    doctorName: r.doctor_name || r.sender_name,
    messageType: r.message_type,
    patientId: r.patient_id || undefined,
    patientName: r.patient_name || '',
    patientMrn: r.patient_mrn || '',
    subject: r.subject,
    message: r.message,
    priority: r.priority,
    status: r.status,
    diagnosis: r.diagnosis || '',
    treatmentPlan: r.treatment_plan || '',
    visits: parseJsonObjectArray<VisitItemInput>(r.visits_json),
    bookedAppointmentIds: bookedIds,
    hasAttachment: Boolean(r.attachment_key),
    attachmentName: r.attachment_name || '',
    attachmentType: r.attachment_type || '',
    adminReply: r.admin_reply || '',
    repliedBy: r.replied_by || undefined,
    repliedAt: r.replied_at || undefined,
    readByAdmin: Boolean(Number(r.read_by_admin)),
    readByDoctor: Boolean(Number(r.read_by_doctor)),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function normalizeTime(raw: unknown): string {
  const s = cleanStr(raw, 10);
  const m = s.match(/^(\d{1,2}):(\d{2})$/);
  return m ? `${m[1].padStart(2, '0')}:${m[2]}` : '10:00';
}

export const onRequestGet: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env, ['Admin', 'Doctor', 'Receptionist']);
  if ('response' in auth) return auth.response;

  const { clinicId, role, doctorId, userId } = auth.session;
  const isDoctor = role === 'doctor';
  const url = new URL(request.url);
  const search = cleanStr(url.searchParams.get('search'), 100).toLowerCase();
  const typeFilter = cleanStr(url.searchParams.get('type'), 60);
  const statusFilter = cleanStr(url.searchParams.get('status'), 40);
  const doctorFilter = cleanStr(url.searchParams.get('doctorId'), 80);
  const patientFilter = cleanStr(url.searchParams.get('patientId'), 80);

  const where = ['clinic_id = ?'];
  const binds: unknown[] = [clinicId];

  if (isDoctor) {
    if (doctorId) {
      where.push('(doctor_id = ? OR sender_user_id = ?)');
      binds.push(doctorId, userId);
    } else {
      where.push('sender_user_id = ?');
      binds.push(userId);
    }
  } else if (doctorFilter) {
    where.push('doctor_id = ?');
    binds.push(doctorFilter);
  }

  if (typeFilter && ALLOWED_TYPES.has(typeFilter)) {
    where.push('message_type = ?');
    binds.push(typeFilter);
  }
  if (statusFilter) {
    where.push('status = ?');
    binds.push(statusFilter);
  }
  if (patientFilter) {
    where.push('patient_id = ?');
    binds.push(patientFilter);
  }

  const sql = `
    SELECT * FROM inbox_messages
    WHERE ${where.join(' AND ')}
    ORDER BY created_at DESC, rowid DESC
  `;

  const [{ results }, unreadRow] = await Promise.all([
    env.DB.prepare(sql).bind(...binds).all<InboxRow>(),
    isDoctor
      ? env.DB.prepare(
          `SELECT COUNT(*) AS c FROM inbox_messages
           WHERE clinic_id = ?
             AND (${doctorId ? 'doctor_id = ? OR ' : ''}sender_user_id = ?)
             AND COALESCE(read_by_doctor, 1) = 0
             AND (admin_reply != '' OR status IN ('Booked', 'Partially Booked', 'Done', 'Replied'))`
        )
          .bind(...(doctorId ? [clinicId, doctorId, userId] : [clinicId, userId]))
          .first<{ c: number }>()
      : env.DB.prepare(
          `SELECT COUNT(*) AS c FROM inbox_messages
           WHERE clinic_id = ? AND COALESCE(read_by_admin, 0) = 0`
        )
          .bind(clinicId)
          .first<{ c: number }>(),
  ]);

  let messages = (results || []).map(mapInboxRow);
  if (search) {
    messages = messages.filter(
      (m) =>
        m.subject.toLowerCase().includes(search) ||
        m.message.toLowerCase().includes(search) ||
        m.patientName.toLowerCase().includes(search) ||
        m.patientMrn.toLowerCase().includes(search) ||
        m.doctorName.toLowerCase().includes(search) ||
        m.diagnosis.toLowerCase().includes(search)
    );
  }

  return json({
    messages,
    unreadCount: Number(unreadRow?.c || 0),
  });
};

export const onRequestPost: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env, ['Doctor', 'Admin']);
  if ('response' in auth) return auth.response;

  const { clinicId, userId, name: userName, role, doctorId: sessionDoctorId } = auth.session;
  const contentType = (request.headers.get('Content-Type') || '').toLowerCase();

  let messageType = 'General Message';
  let patientId = '';
  let subject = '';
  let message = '';
  let priority = 'Normal';
  let diagnosis = '';
  let treatmentPlan = '';
  let requestedDoctorId = '';
  let rawVisits: unknown[] = [];
  let attachmentFile: { buffer: ArrayBuffer; fileName: string; contentType: string } | null = null;

  if (contentType.includes('multipart/form-data')) {
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return errorJson('Invalid form data payload.', 400);
    }
    messageType = cleanStr(form.get('messageType'), 60) || 'General Message';
    patientId = cleanStr(form.get('patientId'), 80);
    subject = cleanStr(form.get('subject'), 160);
    message = cleanStr(form.get('message'), 2000);
    priority = cleanStr(form.get('priority'), 20) || 'Normal';
    diagnosis = cleanStr(form.get('diagnosis'), 300);
    treatmentPlan = cleanStr(form.get('treatmentPlan'), 1000);
    requestedDoctorId = cleanStr(form.get('doctorId'), 80);

    const visitsField = form.get('visits');
    if (typeof visitsField === 'string' && visitsField.trim()) {
      try {
        const parsed = JSON.parse(visitsField);
        if (Array.isArray(parsed)) rawVisits = parsed;
      } catch {
        return errorJson('Invalid visits list format.', 400);
      }
    }

    const fileEntry = form.get('attachment');
    if (fileEntry && typeof fileEntry !== 'string') {
      const file = fileEntry as File;
      if (file.size > 0) {
        const mime = (file.type || '').toLowerCase();
        if (!ALLOWED_MIME_TYPES.has(mime)) {
          return errorJson('Attachment must be PNG, JPG, WebP, or PDF.', 400);
        }
        if (file.size > MAX_ATTACHMENT_BYTES) {
          return errorJson('Attachment must be 10 MB or less.', 400);
        }
        if (!env.FILES_KV && !env.FILES) {
          return errorJson('File storage binding (FILES_KV) is not configured.', 503);
        }
        attachmentFile = {
          buffer: await file.arrayBuffer(),
          fileName: sanitizeFilename(file.name || 'attachment'),
          contentType: mime === 'image/jpg' ? 'image/jpeg' : mime,
        };
      }
    }
  } else {
    const body = await parseJsonBody(request);
    if (!body) return errorJson('Invalid JSON payload.', 400);
    messageType = cleanStr(body.messageType, 60) || 'General Message';
    patientId = cleanStr(body.patientId, 80);
    subject = cleanStr(body.subject, 160);
    message = cleanStr(body.message, 2000);
    priority = cleanStr(body.priority, 20) || 'Normal';
    diagnosis = cleanStr(body.diagnosis, 300);
    treatmentPlan = cleanStr(body.treatmentPlan, 1000);
    requestedDoctorId = cleanStr(body.doctorId, 80);
    if (Array.isArray(body.visits)) rawVisits = body.visits;
  }

  if (!ALLOWED_TYPES.has(messageType)) {
    return errorJson('Invalid message type.', 400);
  }
  if (!ALLOWED_PRIORITIES.has(priority)) {
    priority = 'Normal';
  }
  if (!subject || subject.length < 3) {
    return errorJson('Please enter a subject (at least 3 characters).', 400);
  }
  if (!message || message.length < 3) {
    return errorJson('Please enter message details.', 400);
  }

  const effectiveDoctorId = role === 'doctor' ? sessionDoctorId || null : requestedDoctorId || null;
  let doctorName = userName;
  if (effectiveDoctorId) {
    const doc = await env.DB.prepare('SELECT id, name FROM doctors WHERE id = ? AND clinic_id = ? LIMIT 1')
      .bind(effectiveDoctorId, clinicId)
      .first<{ id: string; name: string }>();
    if (doc) doctorName = doc.name;
  }

  let patientName = '';
  let patientMrn = '';
  if (patientId) {
    const patient = await env.DB.prepare('SELECT id, name, mrn FROM patients WHERE id = ? AND clinic_id = ? LIMIT 1')
      .bind(patientId, clinicId)
      .first<{ id: string; name: string; mrn: string }>();
    if (!patient) return errorJson('Selected patient was not found in this clinic.', 404);

    if (role === 'doctor' && sessionDoctorId) {
      const owns = await env.DB.prepare(
        `SELECT 1 AS ok FROM patients p
         WHERE p.clinic_id = ? AND p.id = ?
           AND (
             EXISTS (SELECT 1 FROM appointments a WHERE a.clinic_id = p.clinic_id AND a.patient_id = p.id AND a.doctor_id = ?)
             OR EXISTS (SELECT 1 FROM prescriptions rx WHERE rx.clinic_id = p.clinic_id AND rx.patient_id = p.id AND rx.doctor_id = ?)
           ) LIMIT 1`
      )
        .bind(clinicId, patientId, sessionDoctorId, sessionDoctorId)
        .first();
      if (!owns) {
        return errorJson('You can only link your own patients in messages sent to Admin.', 403);
      }
    }

    patientName = patient.name;
    patientMrn = patient.mrn;
  }

  const visits: VisitItemInput[] = [];
  if (messageType === 'Treatment Schedule Report') {
    if (!patientId) {
      return errorJson('Please select a patient for a Treatment Schedule Report.', 400);
    }
    if (rawVisits.length === 0 || rawVisits.length > 10) {
      return errorJson('Treatment Schedule Reports must include 1 to 10 scheduled next visits.', 400);
    }
    for (let idx = 0; idx < rawVisits.length; idx++) {
      const v = rawVisits[idx] as Record<string, unknown>;
      if (!v || typeof v !== 'object') continue;
      if (!isValidIsoDate(v.date)) {
        return errorJson(`Visit #${idx + 1} must have a valid YYYY-MM-DD date.`, 400);
      }
      const vReason = cleanStr(v.reason, 200);
      if (!vReason) {
        return errorJson(`Visit #${idx + 1} requires a reason or procedure.`, 400);
      }
      visits.push({
        id: cleanStr(v.id, 40) || `v${idx + 1}_${makeId('v').slice(-4)}`,
        date: String(v.date).trim(),
        time: normalizeTime(v.time),
        reason: vReason,
        feeEstimate: Math.max(0, Math.round(Number(v.feeEstimate) || 0)),
        notes: cleanStr(v.notes, 200),
        skipped: false,
      });
    }
    if (visits.length === 0) {
      return errorJson('Please include at least one valid follow-up visit.', 400);
    }
  }

  const msgId = makeId('rpt');
  let attachmentKey = '';
  let attachmentName = '';
  let attachmentType = '';

  if (attachmentFile) {
    const baseKey = `clinics/${clinicId}/inbox/${msgId}/${attachmentFile.fileName}`;
    const stored = await storeBinary(
      env,
      baseKey,
      attachmentFile.buffer,
      attachmentFile.contentType,
      attachmentFile.fileName
    );
    if (!stored) {
      return errorJson('Unable to store attachment right now.', 503);
    }
    attachmentKey = stored.storedKey;
    attachmentName = attachmentFile.fileName;
    attachmentType = attachmentFile.contentType;
  }

  await env.DB.prepare(
    `INSERT INTO inbox_messages (
       id, clinic_id, sender_user_id, sender_name, sender_role, doctor_id, doctor_name,
       message_type, patient_id, patient_name, patient_mrn, subject, message, priority, status,
       diagnosis, treatment_plan, visits_json, booked_appointment_ids_json,
       attachment_key, attachment_name, attachment_type, read_by_admin, read_by_doctor,
       created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'New', ?, ?, ?, '[]', ?, ?, ?, 0, 1, datetime('now'), datetime('now'))`
  )
    .bind(
      msgId,
      clinicId,
      userId,
      userName,
      role,
      effectiveDoctorId,
      doctorName,
      messageType,
      patientId || null,
      patientName,
      patientMrn,
      subject,
      message,
      priority,
      diagnosis,
      treatmentPlan,
      JSON.stringify(visits),
      attachmentKey,
      attachmentName,
      attachmentType
    )
    .run();

  const notifPriority = priority === 'Urgent' ? 'Urgent' : priority === 'High' ? 'High' : 'Normal';
  const notifTitle =
    messageType === 'Treatment Schedule Report'
      ? `New Treatment Schedule Report`
      : `New Doctor ${messageType}`;
  const notifBody =
    messageType === 'Treatment Schedule Report'
      ? `${doctorName} submitted ${visits.length} scheduled visits for ${patientName} (${patientMrn}).`
      : `${doctorName}: ${subject}`;

  await createNotification(env, {
    clinicId,
    title: notifTitle,
    message: notifBody,
    type: messageType === 'Treatment Schedule Report' ? 'doctor_report' : 'inbox_message',
    priority: notifPriority,
    link: '/inbox',
    audienceType: 'front_desk',
    createdByUserId: userId,
    createdByName: doctorName,
  });

  const saved = await env.DB.prepare('SELECT * FROM inbox_messages WHERE id = ? AND clinic_id = ?')
    .bind(msgId, clinicId)
    .first<InboxRow>();

  return json({ ok: true, message: saved ? mapInboxRow(saved) : null }, 201);
};
