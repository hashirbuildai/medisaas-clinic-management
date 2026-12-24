import { PagesFunction } from '../_types';
import { cleanStr, errorJson, json, makeId, parseJsonBody, requireAuth, todayISO } from '../_lib';

interface BillRow {
  id: string;
  receipt_no: string;
  patient_id: string;
  patient_name: string;
  doctor_id: string;
  doctor_name: string;
  date: string;
  discount: number;
  tax_percent: number;
  tax_amount: number;
  total_amount: number;
  paid_amount: number;
  appointment_id: string | null;
  advance_paid: number;
  status: string;
  payment_method: string;
  notes: string;
}

interface BillItemRow {
  id: string;
  bill_id: string;
  category: string;
  description: string;
  qty: number;
  unit_price: number;
}

const ALLOWED_CATEGORIES = new Set(['Consultation', 'Lab', 'Medicine', 'Procedure']);
const ALLOWED_METHODS = new Set(['Cash', 'JazzCash', 'EasyPaisa', 'Card', 'Bank Transfer']);

export const onRequestGet: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env);
  if ('response' in auth) return auth.response;

  const { clinicId, role, doctorId } = auth.session;
  const isDoctorScoped = role === 'doctor' && Boolean(doctorId);

  const { results: billRows } = isDoctorScoped
    ? await env.DB.prepare(
        `SELECT id, receipt_no, patient_id, patient_name, doctor_id, doctor_name, date,
                discount, tax_percent, tax_amount, total_amount, paid_amount,
                appointment_id, COALESCE(advance_paid, 0) AS advance_paid,
                status, payment_method, notes
         FROM bills WHERE clinic_id = ? AND doctor_id = ? ORDER BY date DESC, rowid DESC`
      )
        .bind(clinicId, doctorId)
        .all<BillRow>()
    : await env.DB.prepare(
        `SELECT id, receipt_no, patient_id, patient_name, doctor_id, doctor_name, date,
                discount, tax_percent, tax_amount, total_amount, paid_amount,
                appointment_id, COALESCE(advance_paid, 0) AS advance_paid,
                status, payment_method, notes
         FROM bills WHERE clinic_id = ? ORDER BY date DESC, rowid DESC`
      )
        .bind(clinicId)
        .all<BillRow>();

  const { results: itemRows } = isDoctorScoped
    ? await env.DB.prepare(
        `SELECT bi.id, bi.bill_id, bi.category, bi.description, bi.qty, bi.unit_price
         FROM bill_items bi
         JOIN bills b ON b.id = bi.bill_id AND b.clinic_id = bi.clinic_id
         WHERE bi.clinic_id = ? AND b.doctor_id = ?`
      )
        .bind(clinicId, doctorId)
        .all<BillItemRow>()
    : await env.DB.prepare(
        `SELECT id, bill_id, category, description, qty, unit_price
         FROM bill_items WHERE clinic_id = ?`
      )
        .bind(clinicId)
        .all<BillItemRow>();

  const itemsByBill = new Map<string, BillItemRow[]>();
  for (const row of itemRows) {
    const arr = itemsByBill.get(row.bill_id) || [];
    arr.push(row);
    itemsByBill.set(row.bill_id, arr);
  }

  const bills = billRows.map((b) => ({
    id: b.id,
    receiptNo: b.receipt_no,
    patientId: b.patient_id,
    patientName: b.patient_name,
    doctorId: b.doctor_id,
    doctorName: b.doctor_name,
    date: b.date,
    discount: Number(b.discount),
    taxPercent: Number(b.tax_percent || 0),
    taxAmount: Number(b.tax_amount || 0),
    totalAmount: Number(b.total_amount),
    paidAmount: Number(b.paid_amount),
    appointmentId: b.appointment_id || undefined,
    advancePaid: Number(b.advance_paid || 0),
    status: b.status,
    paymentMethod: b.payment_method,
    notes: b.notes || '',
    items: (itemsByBill.get(b.id) || []).map((i) => ({
      id: i.id,
      category: i.category,
      description: i.description,
      qty: Number(i.qty),
      unitPrice: Number(i.unit_price),
    })),
  }));

  return json({ bills });
};

export const onRequestPost: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env, ['Admin', 'Doctor', 'Receptionist']);
  if ('response' in auth) return auth.response;

  const body = await parseJsonBody(request);
  if (!body) return errorJson('Invalid JSON payload.', 400);

  const patientId = cleanStr(body.patientId, 80);
  const requestedDoctorId = cleanStr(body.doctorId, 80);
  const doctorId =
    auth.session.role === 'doctor' && auth.session.doctorId
      ? auth.session.doctorId
      : requestedDoctorId;
  const date = cleanStr(body.date, 20) || todayISO();
  const discount = Math.max(0, Number(body.discount) || 0);
  const taxPercent = Math.max(0, Math.min(50, Number(body.taxPercent) || 0));
  const rawPaid = Math.max(0, Number(body.paidAmount) || 0);
  const appointmentId = cleanStr(body.appointmentId, 80) || null;
  const advancePaid = Math.max(0, Number(body.advancePaid) || 0);
  const paymentMethod = ALLOWED_METHODS.has(String(body.paymentMethod))
    ? String(body.paymentMethod)
    : 'Cash';
  const notes = cleanStr(body.notes, 300);

  const rawItems = Array.isArray(body.items) ? body.items : [];
  const cleanItems = rawItems
    .filter((i): i is Record<string, unknown> => Boolean(i && typeof i === 'object'))
    .map((i) => ({
      id: makeId('bi'),
      category: ALLOWED_CATEGORIES.has(String(i.category)) ? String(i.category) : 'Consultation',
      description: cleanStr(i.description, 160),
      qty: Math.max(1, Math.round(Number(i.qty) || 1)),
      unitPrice: Math.max(0, Number(i.unitPrice) || 0),
    }))
    .filter((i) => i.description.length > 0);

  if (!patientId || !doctorId || cleanItems.length === 0) {
    return errorJson('Patient, doctor, and at least one bill item are required.', 400);
  }

  const { clinicId } = auth.session;
  const patient = await env.DB.prepare('SELECT id, name FROM patients WHERE id = ? AND clinic_id = ?')
    .bind(patientId, clinicId)
    .first<{ id: string; name: string }>();
  if (!patient) return errorJson('Patient not found.', 404);

  const doctor = await env.DB.prepare('SELECT id, name FROM doctors WHERE id = ? AND clinic_id = ?')
    .bind(doctorId, clinicId)
    .first<{ id: string; name: string }>();
  if (!doctor) return errorJson('Doctor not found.', 404);

  const subtotal = cleanItems.reduce((s, item) => s + item.qty * item.unitPrice, 0);
  const afterDiscount = Math.max(0, subtotal - discount);
  const taxAmount = Math.round((afterDiscount * taxPercent) / 100);
  const totalAmount = afterDiscount + taxAmount;
  const paidAmount = Math.min(totalAmount, rawPaid);
  const status = paidAmount >= totalAmount ? 'Paid' : paidAmount > 0 ? 'Partial' : 'Pending';

  const countRow = await env.DB.prepare('SELECT COUNT(*) AS cnt FROM bills WHERE clinic_id = ?')
    .bind(clinicId)
    .first<{ cnt: number }>();
  const receiptNo = `MS-${new Date().getFullYear()}-${1045 + Number(countRow?.cnt || 0)}`;
  const billId = makeId('bill');

  const statements = [
    env.DB.prepare(
      `INSERT INTO bills (id, clinic_id, receipt_no, patient_id, patient_name, doctor_id, doctor_name, date, discount, tax_percent, tax_amount, total_amount, paid_amount, appointment_id, advance_paid, status, payment_method, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      billId,
      clinicId,
      receiptNo,
      patient.id,
      patient.name,
      doctor.id,
      doctor.name,
      date,
      discount,
      taxPercent,
      taxAmount,
      totalAmount,
      paidAmount,
      appointmentId,
      advancePaid,
      status,
      paymentMethod,
      notes
    ),
    ...cleanItems.map((item) =>
      env.DB.prepare(
        `INSERT INTO bill_items (id, clinic_id, bill_id, category, description, qty, unit_price)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).bind(item.id, clinicId, billId, item.category, item.description, item.qty, item.unitPrice)
    ),
  ];

  await env.DB.batch(statements);

  return json(
    {
      bill: {
        id: billId,
        receiptNo,
        patientId: patient.id,
        patientName: patient.name,
        doctorId: doctor.id,
        doctorName: doctor.name,
        date,
        items: cleanItems,
        discount,
        taxPercent,
        taxAmount,
        totalAmount,
        paidAmount,
        appointmentId: appointmentId || undefined,
        advancePaid,
        status,
        paymentMethod,
        notes,
      },
    },
    201
  );
};
