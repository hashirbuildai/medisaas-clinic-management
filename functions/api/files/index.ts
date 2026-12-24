import { PagesFunction } from '../_types';
import { cleanStr, errorJson, json, makeId, requireAuth, todayISO } from '../_lib';

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);
const ALLOWED_CATEGORIES = new Set([
  'Prescription',
  'Lab Report',
  'X-Ray-Scan',
  'CNIC-ID',
  'Other',
]);

function sanitizeFilename(raw: string): string {
  const base = raw.replace(/[/\\]/g, '').replace(/[^a-zA-Z0-9._-]/g, '_');
  const trimmed = base.replace(/^_+/, '').slice(0, 120);
  return trimmed || 'document';
}

export const onRequestGet: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env);
  if ('response' in auth) return auth.response;

  const { clinicId, role, doctorId } = auth.session;
  const isDoctorScoped = role === 'doctor' && Boolean(doctorId);
  const url = new URL(request.url);
  const patientId = cleanStr(url.searchParams.get('patient_id'), 80);

  if (isDoctorScoped) {
    if (patientId) {
      const { results } = await env.DB.prepare(
        `SELECT f.id, f.patient_id AS patientId, f.category, f.title, f.file_name AS fileName,
                f.content_type AS contentType, f.size, f.uploaded_by AS uploadedBy, f.created_at AS createdAt
         FROM files f
         WHERE f.clinic_id = ? AND f.patient_id = ?
           AND (
             EXISTS (SELECT 1 FROM appointments a WHERE a.clinic_id = f.clinic_id AND a.patient_id = f.patient_id AND a.doctor_id = ?)
             OR EXISTS (SELECT 1 FROM prescriptions rx WHERE rx.clinic_id = f.clinic_id AND rx.patient_id = f.patient_id AND rx.doctor_id = ?)
           )
         ORDER BY f.created_at DESC, f.rowid DESC`
      )
        .bind(clinicId, patientId, doctorId, doctorId)
        .all();
      return json({ files: results });
    }

    const { results } = await env.DB.prepare(
      `SELECT f.id, f.patient_id AS patientId, f.category, f.title, f.file_name AS fileName,
              f.content_type AS contentType, f.size, f.uploaded_by AS uploadedBy, f.created_at AS createdAt
       FROM files f
       WHERE f.clinic_id = ?
         AND (
           EXISTS (SELECT 1 FROM appointments a WHERE a.clinic_id = f.clinic_id AND a.patient_id = f.patient_id AND a.doctor_id = ?)
           OR EXISTS (SELECT 1 FROM prescriptions rx WHERE rx.clinic_id = f.clinic_id AND rx.patient_id = f.patient_id AND rx.doctor_id = ?)
         )
       ORDER BY f.created_at DESC, f.rowid DESC`
    )
      .bind(clinicId, doctorId, doctorId)
      .all();
    return json({ files: results });
  }

  if (patientId) {
    const { results } = await env.DB.prepare(
      `SELECT id, patient_id AS patientId, category, title, file_name AS fileName,
              content_type AS contentType, size, uploaded_by AS uploadedBy, created_at AS createdAt
       FROM files WHERE clinic_id = ? AND patient_id = ?
       ORDER BY created_at DESC, rowid DESC`
    )
      .bind(clinicId, patientId)
      .all();
    return json({ files: results });
  }

  const { results } = await env.DB.prepare(
    `SELECT id, patient_id AS patientId, category, title, file_name AS fileName,
            content_type AS contentType, size, uploaded_by AS uploadedBy, created_at AS createdAt
     FROM files WHERE clinic_id = ?
     ORDER BY created_at DESC, rowid DESC`
  )
    .bind(clinicId)
    .all();

  return json({ files: results });
};

export const onRequestPost: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env, ['Admin', 'Doctor', 'Receptionist', 'Nurse']);
  if ('response' in auth) return auth.response;

  if (!env.FILES_KV && !env.FILES) {
    return errorJson('File storage binding (FILES_KV) is not configured on this deployment.', 503);
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return errorJson('Expected multipart/form-data upload.', 400);
  }

  const uploaded = form.get('file');
  if (!uploaded || typeof uploaded === 'string') {
    return errorJson('Please choose a file to upload.', 400);
  }

  const file = uploaded as File;
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    return errorJson('Only PDF, JPG, PNG, and WebP files are allowed.', 400);
  }
  if (file.size <= 0 || file.size > MAX_FILE_BYTES) {
    return errorJson('File size must be between 1 byte and 10 MB.', 400);
  }

  const patientId = cleanStr(form.get('patientId') || form.get('patient_id'), 80);
  const categoryRaw = cleanStr(form.get('category'), 40);
  const category = ALLOWED_CATEGORIES.has(categoryRaw) ? categoryRaw : 'Other';
  const title = cleanStr(form.get('title'), 160) || sanitizeFilename(file.name);
  const createdAt = cleanStr(form.get('date'), 20) || todayISO();

  if (!patientId) {
    return errorJson('patientId is required.', 400);
  }

  const { clinicId, name: uploadedBy } = auth.session;
  const patient = await env.DB.prepare('SELECT id FROM patients WHERE id = ? AND clinic_id = ?')
    .bind(patientId, clinicId)
    .first();
  if (!patient) {
    return errorJson('Patient not found.', 404);
  }

  const fileId = makeId('file');
  const uuid = crypto.randomUUID();
  const safeName = sanitizeFilename(file.name);
  const baseKey = `clinics/${clinicId}/patients/${patientId}/${uuid}-${safeName}`;
  const useKv = Boolean(env.FILES_KV);
  const storedKey = useKv ? `kv:${baseKey}` : baseKey;
  let objectWritten = false;

  try {
    const buffer = await file.arrayBuffer();
    if (env.FILES_KV) {
      await env.FILES_KV.put(baseKey, buffer, {
        metadata: {
          contentType: file.type,
          fileName: safeName,
          size: file.size,
        },
      });
      objectWritten = true;
    } else if (env.FILES) {
      await env.FILES.put(baseKey, buffer, {
        httpMetadata: {
          contentType: file.type,
          contentDisposition: `inline; filename="${safeName}"`,
        },
      });
      objectWritten = true;
    }

    await env.DB.prepare(
      `INSERT INTO files (id, clinic_id, patient_id, category, title, file_name, content_type, size, r2_key, uploaded_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(fileId, clinicId, patientId, category, title, safeName, file.type, file.size, storedKey, uploadedBy, createdAt)
      .run();

    return json(
      {
        file: {
          id: fileId,
          patientId,
          category,
          title,
          fileName: safeName,
          contentType: file.type,
          size: file.size,
          uploadedBy,
          createdAt,
        },
      },
      201
    );
  } catch {
    if (objectWritten) {
      try {
        if (useKv && env.FILES_KV) await env.FILES_KV.delete(baseKey);
        else if (env.FILES) await env.FILES.delete(baseKey);
      } catch {
        // Ignore cleanup failure
      }
    }
    return errorJson('Could not save uploaded file. Please try again.', 500);
  }
};
