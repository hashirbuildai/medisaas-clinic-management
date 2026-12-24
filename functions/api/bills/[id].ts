import { PagesFunction } from '../_types';
import { cleanStr, errorJson, json, makeId, parseJsonBody, requireAuth } from '../_lib';

const ALLOWED_CATEGORIES = new Set(['Consultation', 'Lab', 'Medicine', 'Procedure']);
const ALLOWED_METHODS = new Set(['Cash', 'JazzCash', 'EasyPaisa', 'Card', 'Bank Transfer']);

interface BillRow {
  id: string;
  clinic_id: string;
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
  booking_token?: number | null;
  booking_date?: string | null;
  booking_time?: string | null;
  booking_reason?: string | null;
}

interface BillItemRow {
  id: string;
  bill_id: string;
  category: string;
  description: string;
  qty: number;
  unit_price: number;
}

export const onRequestPatch: PagesFunction<{ id: string }> = async ({ request, env, params }) => {
  const auth = await requireAuth(request, env, ['Admin', 'Doctor', 'Receptionist']);
  if ('response' in auth) return auth.response;

  const body = await parseJsonBody<{
    amountReceived?: number;
    additionalItems?: Array<{
      category?: string;
      description?: string;
      qty?: number;
      unitPrice?: number;
    }>;
    discount?: number;
    paymentMethod?: string;
    notes?: string;
  }>(request);

  const id = cleanStr(params.id, 80);
  const { clinicId } = auth.session;

  const bill = await env.DB.prepare(
    `SELECT b.*,
            a.token_number AS booking_token,
            a.date AS booking_date,
            a.time AS booking_time,
            a.reason AS booking_reason
     FROM bills b
     LEFT JOIN appointments a ON a.id = b.appointment_id AND a.clinic_id = b.clinic_id
     WHERE b.id = ? AND b.clinic_id = ? LIMIT 1`
  )
    .bind(id, clinicId)
    .first<BillRow>();

  if (!bill) return errorJson('Bill not found.', 404);

  // 1. Process any extra items added during balance payment
  const extraItems = Array.isArray(body?.additionalItems) ? body!.additionalItems : [];
  const cleanExtra = extraItems
    .filter((i): i is Record<string, unknown> => Boolean(i && typeof i === 'object'))
    .map((i) => ({
      id: makeId('bi'),
      category: ALLOWED_CATEGORIES.has(String(i.category)) ? String(i.category) : 'Lab',
      description: cleanStr(i.description, 160),
      qty: Math.max(1, Math.round(Number(i.qty) || 1)),
      unitPrice: Math.max(0, Number(i.unitPrice) || 0),
    }))
    .filter((i) => i.description.length > 0);

  if (cleanExtra.length > 0) {
    const itemInserts = cleanExtra.map((it) =>
      env.DB.prepare(
        `INSERT INTO bill_items (id, clinic_id, bill_id, category, description, qty, unit_price)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).bind(it.id, clinicId, id, it.category, it.description, it.qty, it.unitPrice)
    );
    await env.DB.batch(itemInserts);
  }

  // 2. Fetch full bill line items
  const { results: itemRows } = await env.DB.prepare(
    'SELECT id, bill_id, category, description, qty, unit_price FROM bill_items WHERE bill_id = ? AND clinic_id = ?'
  )
    .bind(id, clinicId)
    .all<BillItemRow>();

  const items = itemRows.map((it) => ({
    id: it.id,
    category: it.category as 'Consultation' | 'Lab' | 'Medicine' | 'Procedure',
    description: it.description,
    qty: Number(it.qty || 1),
    unitPrice: Number(it.unit_price || 0),
  }));

  const subtotal = items.reduce((s, it) => s + it.qty * it.unitPrice, 0);
  const discount =
    body?.discount !== undefined ? Math.max(0, Number(body.discount) || 0) : Number(bill.discount || 0);
  const taxPercent = Number(bill.tax_percent || 0);
  const afterDiscount = Math.max(0, subtotal - discount);
  const taxAmount = Math.round((afterDiscount * taxPercent) / 100);
  const totalAmount = afterDiscount + taxAmount;

  const currentPaid = Number(bill.paid_amount || 0);
  const paidAmount =
    body?.amountReceived !== undefined
      ? Math.min(totalAmount, currentPaid + Math.max(0, Number(body.amountReceived) || 0))
      : totalAmount; // default full settlement

  const status = paidAmount >= totalAmount ? 'Paid' : paidAmount > 0 ? 'Partial' : 'Pending';
  const paymentMethod =
    body && ALLOWED_METHODS.has(String(body.paymentMethod))
      ? String(body.paymentMethod)
      : bill.payment_method;
  const notes =
    body && typeof body.notes === 'string' ? cleanStr(body.notes, 300) : bill.notes || '';

  const statements = [
    env.DB.prepare(
      `UPDATE bills
       SET discount = ?,
           tax_amount = ?,
           total_amount = ?,
           paid_amount = ?,
           status = ?,
           payment_method = ?,
           notes = ?
       WHERE id = ? AND clinic_id = ?`
    ).bind(discount, taxAmount, totalAmount, paidAmount, status, paymentMethod, notes, id, clinicId),
  ];

  const billingStatus = status === 'Paid' ? 'paid' : paidAmount > 0 ? 'partial' : 'unpaid';
  if (bill.appointment_id) {
    statements.push(
      env.DB.prepare(
        `UPDATE appointments
         SET billing_status = ?,
             paid_total = ?,
             bill_total = ?,
             updated_at = datetime('now')
         WHERE id = ? AND clinic_id = ?`
      ).bind(billingStatus, paidAmount, totalAmount, bill.appointment_id, clinicId)
    );
  }

  await env.DB.batch(statements);

  const updatedBill = {
    id: bill.id,
    receiptNo: bill.receipt_no,
    patientId: bill.patient_id,
    patientName: bill.patient_name,
    doctorId: bill.doctor_id,
    doctorName: bill.doctor_name,
    date: bill.date,
    items,
    discount,
    taxPercent,
    taxAmount,
    totalAmount,
    paidAmount,
    appointmentId: bill.appointment_id || undefined,
    advancePaid: Number(bill.advance_paid || 0),
    bookingToken: bill.booking_token ? Number(bill.booking_token) : undefined,
    bookingDate: bill.booking_date || undefined,
    bookingTime: bill.booking_time || undefined,
    bookingReason: bill.booking_reason || undefined,
    status: status as 'Paid' | 'Partial' | 'Pending',
    paymentMethod: paymentMethod as 'Cash' | 'JazzCash' | 'EasyPaisa' | 'Card' | 'Bank Transfer',
    notes,
  };

  return json({
    ok: true,
    status,
    paidAmount,
    paymentMethod,
    bill: updatedBill,
    appointmentBillingStatus: bill.appointment_id ? billingStatus : undefined,
    appointmentPaidTotal: bill.appointment_id ? paidAmount : undefined,
  });
};

export const onRequestDelete: PagesFunction<{ id: string }> = async ({ request, env, params }) => {
  const auth = await requireAuth(request, env, ['Admin']);
  if ('response' in auth) return auth.response;

  const id = cleanStr(params.id, 80);
  const { clinicId } = auth.session;
  const res = await env.DB.prepare('DELETE FROM bills WHERE id = ? AND clinic_id = ?')
    .bind(id, clinicId)
    .run();

  if (!res.meta.changes) return errorJson('Bill not found.', 404);
  return json({ ok: true });
};
