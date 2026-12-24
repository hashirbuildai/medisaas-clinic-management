import { PagesFunction } from '../_types';
import { cleanStr, errorJson, json, makeId, parseJsonBody, requireAuth } from '../_lib';

const ALLOWED_CATEGORIES = new Set(['Consultation', 'Lab', 'Medicine', 'Procedure']);
const ALLOWED_METHODS = new Set(['Cash', 'JazzCash', 'EasyPaisa', 'Card', 'Bank Transfer']);

export const onRequestPatch: PagesFunction<{ id: string }> = async ({ request, env, params }) => {
  const auth = await requireAuth(request, env, ['Admin', 'Doctor', 'Receptionist']);
  if ('response' in auth) return auth.response;

  const body = await parseJsonBody(request);
  const id = cleanStr(params.id, 80);
  const { clinicId, role, doctorId } = auth.session;

  const bill = await env.DB.prepare(
    `SELECT id, receipt_no, patient_id, patient_name, doctor_id, doctor_name, date,
            discount, tax_percent, tax_amount, total_amount, paid_amount,
            appointment_id, COALESCE(advance_paid, 0) AS advance_paid,
            status, payment_method, notes
     FROM bills WHERE id = ? AND clinic_id = ? LIMIT 1`
  )
    .bind(id, clinicId)
    .first<{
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
    }>();

  if (!bill) return errorJson('Bill not found.', 404);
  if (role === 'doctor' && doctorId && bill.doctor_id !== doctorId) {
    return errorJson('You can only update bills belonging to your own consultations.', 403);
  }

  const method =
    body && ALLOWED_METHODS.has(String(body.paymentMethod))
      ? String(body.paymentMethod)
      : bill.payment_method;

  const rawAdditional = body && Array.isArray(body.additionalItems) ? body.additionalItems : [];
  const additionalItems = rawAdditional
    .filter((i): i is Record<string, unknown> => Boolean(i && typeof i === 'object'))
    .map((i) => ({
      id: makeId('bi'),
      category: ALLOWED_CATEGORIES.has(String(i.category)) ? String(i.category) : 'Procedure',
      description: cleanStr(i.description, 160),
      qty: Math.max(1, Math.round(Number(i.qty) || 1)),
      unitPrice: Math.max(0, Number(i.unitPrice) || 0),
    }))
    .filter((i) => i.description.length > 0);

  const hasAmountReceived = body && body.amountReceived !== undefined && body.amountReceived !== null;
  const hasNewDiscount = body && body.discount !== undefined && body.discount !== null;
  const hasNotes = body && typeof body.notes === 'string';

  // Fetch existing items to accurately recompute subtotal if additionalItems or discount changed
  const { results: existingItemRows } = await env.DB.prepare(
    `SELECT id, category, description, qty, unit_price FROM bill_items WHERE clinic_id = ? AND bill_id = ?`
  )
    .bind(clinicId, id)
    .all<{ id: string; category: string; description: string; qty: number; unit_price: number }>();

  let totalAmount = Number(bill.total_amount || 0);
  let discount = Number(bill.discount || 0);
  let taxAmount = Number(bill.tax_amount || 0);
  const taxPercent = Number(bill.tax_percent || 0);

  if (additionalItems.length > 0 || hasNewDiscount) {
    const baseSubtotal = (existingItemRows || []).reduce(
      (s, it) => s + Number(it.qty || 1) * Number(it.unit_price || 0),
      0
    );
    const addedSubtotal = additionalItems.reduce((s, it) => s + it.qty * it.unitPrice, 0);
    const combinedSubtotal =
      (baseSubtotal > 0 ? baseSubtotal : totalAmount + discount) + addedSubtotal;
    discount = hasNewDiscount ? Math.max(0, Number(body!.discount) || 0) : discount;
    const afterDiscount = Math.max(0, combinedSubtotal - discount);
    taxAmount = Math.round((afterDiscount * taxPercent) / 100);
    totalAmount = afterDiscount + taxAmount;
  }

  const currentPaid = Math.max(0, Number(bill.paid_amount || 0));
  const nextPaid = hasAmountReceived
    ? Math.min(totalAmount, currentPaid + Math.max(0, Number(body!.amountReceived) || 0))
    : totalAmount;

  const nextStatus = nextPaid >= totalAmount ? 'Paid' : nextPaid > 0 ? 'Partial' : 'Pending';
  const nextNotes = hasNotes ? cleanStr(body!.notes, 300) : bill.notes || '';
  const billingStatus = nextStatus === 'Paid' ? 'paid' : nextPaid > 0 ? 'partial' : 'unpaid';

  const statements = [
    env.DB.prepare(
      `UPDATE bills
       SET discount = ?, tax_amount = ?, total_amount = ?, paid_amount = ?,
           status = ?, payment_method = ?, notes = ?
       WHERE id = ? AND clinic_id = ?`
    ).bind(discount, taxAmount, totalAmount, nextPaid, nextStatus, method, nextNotes, id, clinicId),
    ...additionalItems.map((item) =>
      env.DB.prepare(
        `INSERT INTO bill_items (id, clinic_id, bill_id, category, description, qty, unit_price)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).bind(item.id, clinicId, id, item.category, item.description, item.qty, item.unitPrice)
    ),
  ];

  if (bill.appointment_id) {
    statements.push(
      env.DB.prepare(
        `UPDATE appointments
         SET billing_status = ?, paid_total = ?, bill_total = ?, updated_at = datetime('now')
         WHERE id = ? AND clinic_id = ?`
      ).bind(billingStatus, nextPaid, totalAmount, bill.appointment_id, clinicId)
    );
  }

  await env.DB.batch(statements);

  const allItems = [
    ...(existingItemRows || []).map((i) => ({
      id: i.id,
      category: i.category,
      description: i.description,
      qty: Number(i.qty),
      unitPrice: Number(i.unit_price),
    })),
    ...additionalItems,
  ];

  return json({
    ok: true,
    status: nextStatus,
    paidAmount: nextPaid,
    totalAmount,
    paymentMethod: method,
    appointmentBillingStatus: bill.appointment_id ? billingStatus : undefined,
    bill: {
      id: bill.id,
      receiptNo: bill.receipt_no,
      patientId: bill.patient_id,
      patientName: bill.patient_name,
      doctorId: bill.doctor_id,
      doctorName: bill.doctor_name,
      date: bill.date,
      items: allItems,
      discount,
      taxPercent,
      taxAmount,
      totalAmount,
      paidAmount: nextPaid,
      appointmentId: bill.appointment_id || undefined,
      advancePaid: Number(bill.advance_paid || 0),
      status: nextStatus,
      paymentMethod: method,
      notes: nextNotes,
    },
  });
};

export const onRequestDelete: PagesFunction<{ id: string }> = async ({ request, env, params }) => {
  const auth = await requireAuth(request, env, ['Admin']);
  if ('response' in auth) return auth.response;

  const id = cleanStr(params.id, 80);
  const { clinicId } = auth.session;

  const bill = await env.DB.prepare('SELECT id, appointment_id FROM bills WHERE id = ? AND clinic_id = ?')
    .bind(id, clinicId)
    .first<{ id: string; appointment_id: string | null }>();

  if (!bill) return errorJson('Bill not found.', 404);

  const statements = [
    env.DB.prepare('DELETE FROM bills WHERE id = ? AND clinic_id = ?').bind(id, clinicId),
  ];

  if (bill.appointment_id) {
    statements.push(
      env.DB.prepare(
        `UPDATE appointments
         SET billing_status = CASE
               WHEN payment_status = 'advance_verified' AND COALESCE(advance_amount, 0) > 0 THEN 'partial'
               ELSE 'unpaid'
             END,
             paid_total = CASE
               WHEN payment_status = 'advance_verified' THEN COALESCE(advance_amount, 0)
               ELSE 0
             END,
             updated_at = datetime('now')
         WHERE id = ? AND clinic_id = ?`
      ).bind(bill.appointment_id, clinicId)
    );
  }

  await env.DB.batch(statements);
  return json({ ok: true });
};
