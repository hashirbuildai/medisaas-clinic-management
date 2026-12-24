import { PagesFunction } from '../../_types';
import { cleanStr, errorJson, json, makeId, parseJsonObjectArray, requireAuth, todayISO } from '../../_lib';

interface ServiceItem {
  id: string;
  name: string;
  pricePkr: number;
}

const ALLOWED_BILL_METHODS = new Set(['Cash', 'JazzCash', 'EasyPaisa', 'Card', 'Bank Transfer']);

export const onRequestPost: PagesFunction<{ id: string }> = async ({ request, env, params }) => {
  const auth = await requireAuth(request, env, ['Admin', 'Receptionist']);
  if ('response' in auth) return auth.response;

  const id = cleanStr(params.id, 80);
  const { clinicId, name: verifierName } = auth.session;

  const apt = await env.DB.prepare(
    `SELECT id, patient_id, patient_name, doctor_id, doctor_name, date,
            COALESCE(services_json, '[]') AS services_json,
            COALESCE(bill_total, 0) AS bill_total,
            COALESCE(advance_required, 0) AS advance_required,
            COALESCE(advance_amount, 0) AS advance_amount,
            COALESCE(payment_status, 'none') AS payment_status,
            COALESCE(advance_payment_method, 'Bank Transfer') AS advance_payment_method,
            COALESCE(transaction_id, '') AS transaction_id
     FROM appointments WHERE id = ? AND clinic_id = ? LIMIT 1`
  )
    .bind(id, clinicId)
    .first<{
      id: string;
      patient_id: string;
      patient_name: string;
      doctor_id: string;
      doctor_name: string;
      date: string;
      services_json: string;
      bill_total: number;
      advance_required: number;
      advance_amount: number;
      payment_status: string;
      advance_payment_method: string;
      transaction_id: string;
    }>();

  if (!apt) return errorJson('Appointment not found.', 404);
  if (!Number(apt.advance_required) || Number(apt.advance_amount) <= 0) {
    return errorJson('This appointment does not require an advance payment.', 400);
  }

  const today = todayISO();
  const billTotal = Math.max(Number(apt.advance_amount), Number(apt.bill_total || 0));
  const advanceAmount = Number(apt.advance_amount);
  const method = ALLOWED_BILL_METHODS.has(apt.advance_payment_method)
    ? apt.advance_payment_method
    : 'Bank Transfer';

  const existingBill = await env.DB.prepare(
    `SELECT id, receipt_no, total_amount, paid_amount, advance_paid, status
     FROM bills WHERE clinic_id = ? AND appointment_id = ? LIMIT 1`
  )
    .bind(clinicId, apt.id)
    .first<{
      id: string;
      receipt_no: string;
      total_amount: number;
      paid_amount: number;
      advance_paid: number;
      status: string;
    }>();

  const statements = [
    env.DB.prepare(
      `UPDATE appointments
       SET payment_status = 'advance_verified',
           advance_verified_by = ?,
           advance_verified_at = ?,
           advance_reject_reason = ''
       WHERE id = ? AND clinic_id = ?`
    ).bind(verifierName, today, apt.id, clinicId),
  ];

  let createdOrUpdatedBill: Record<string, unknown> | null = null;

  if (!existingBill) {
    const services = parseJsonObjectArray<ServiceItem>(apt.services_json);
    const servicesTotal = services.reduce((s, item) => s + Math.max(0, Number(item.pricePkr || 0)), 0);
    const consultationFee = Math.max(0, billTotal - servicesTotal);

    const items: Array<{ id: string; category: string; description: string; qty: number; unitPrice: number }> = [];
    if (consultationFee > 0 || services.length === 0) {
      items.push({
        id: makeId('bi'),
        category: 'Consultation',
        description: `${apt.doctor_name} Consultation`,
        qty: 1,
        unitPrice: consultationFee > 0 ? consultationFee : billTotal,
      });
    }
    for (const s of services) {
      items.push({
        id: makeId('bi'),
        category: 'Procedure',
        description: s.name,
        qty: 1,
        unitPrice: Math.max(0, Number(s.pricePkr || 0)),
      });
    }

    const countRow = await env.DB.prepare('SELECT COUNT(*) AS cnt FROM bills WHERE clinic_id = ?')
      .bind(clinicId)
      .first<{ cnt: number }>();
    const receiptNo = `MS-${new Date().getFullYear()}-${1045 + Number(countRow?.cnt || 0)}`;
    const billId = makeId('bill');
    const paidAmount = Math.min(billTotal, advanceAmount);
    const billStatus = paidAmount >= billTotal ? 'Paid' : 'Partial';
    const noteText = `5% online advance verified (${method}${apt.transaction_id ? `, Txn ${apt.transaction_id}` : ''})`;

    statements.push(
      env.DB.prepare(
        `INSERT INTO bills (
           id, clinic_id, receipt_no, patient_id, patient_name, doctor_id, doctor_name, date,
           discount, tax_percent, tax_amount, total_amount, paid_amount, appointment_id, advance_paid,
           status, payment_method, notes
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 0, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        billId,
        clinicId,
        receiptNo,
        apt.patient_id,
        apt.patient_name,
        apt.doctor_id,
        apt.doctor_name,
        apt.date || today,
        billTotal,
        paidAmount,
        apt.id,
        advanceAmount,
        billStatus,
        method,
        noteText
      )
    );

    for (const item of items) {
      statements.push(
        env.DB.prepare(
          `INSERT INTO bill_items (id, clinic_id, bill_id, category, description, qty, unit_price)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        ).bind(item.id, clinicId, billId, item.category, item.description, item.qty, item.unitPrice)
      );
    }

    createdOrUpdatedBill = {
      id: billId,
      receiptNo,
      patientId: apt.patient_id,
      patientName: apt.patient_name,
      doctorId: apt.doctor_id,
      doctorName: apt.doctor_name,
      date: apt.date || today,
      items,
      discount: 0,
      taxPercent: 0,
      taxAmount: 0,
      totalAmount: billTotal,
      paidAmount,
      appointmentId: apt.id,
      advancePaid: advanceAmount,
      status: billStatus,
      paymentMethod: method,
      notes: noteText,
    };
  } else {
    const nextPaid = Math.min(Number(existingBill.total_amount), Math.max(Number(existingBill.paid_amount), advanceAmount));
    const nextStatus = nextPaid >= Number(existingBill.total_amount) ? 'Paid' : nextPaid > 0 ? 'Partial' : 'Pending';
    statements.push(
      env.DB.prepare(
        `UPDATE bills SET paid_amount = ?, advance_paid = ?, status = ? WHERE id = ? AND clinic_id = ?`
      ).bind(nextPaid, advanceAmount, nextStatus, existingBill.id, clinicId)
    );
  }

  await env.DB.batch(statements);

  return json({
    ok: true,
    paymentStatus: 'advance_verified',
    advanceVerifiedBy: verifierName,
    advanceVerifiedAt: today,
    bill: createdOrUpdatedBill,
  });
};
