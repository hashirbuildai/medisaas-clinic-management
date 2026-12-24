import { PagesFunction } from '../_types';
import { cleanStr, json, parseJsonObjectArray, requireAuth } from '../_lib';

interface ServiceItem {
  id: string;
  name: string;
  pricePkr: number;
}

interface UnpaidRow {
  id: string;
  patientId: string;
  patientName: string;
  patientMrn: string;
  patientPhone: string;
  doctorId: string;
  doctorName: string;
  doctorFee: number;
  date: string;
  time: string;
  reason: string;
  tokenNumber: number;
  status: string;
  source: string;
  servicesJson: string;
  billTotal: number;
  advanceRequired: number;
  advanceAmount: number;
  paymentStatus: string;
  billingStatus: string;
  paidTotal: number;
}

interface ExistingBillRow {
  id: string;
  receiptNo: string;
  appointmentId: string;
  totalAmount: number;
  paidAmount: number;
  advancePaid: number;
  discount: number;
  status: string;
  paymentMethod: string;
  date: string;
}

export const onRequestGet: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env, ['Admin', 'Doctor', 'Receptionist']);
  if ('response' in auth) return auth.response;

  const { clinicId, role, doctorId } = auth.session;
  const isDoctorScoped = role === 'doctor' && Boolean(doctorId);
  const url = new URL(request.url);
  const patientId = cleanStr(url.searchParams.get('patientId'), 80);
  const appointmentId = cleanStr(url.searchParams.get('appointmentId'), 80);

  const conditions = ["a.clinic_id = ?", "a.status != 'Cancelled'", "COALESCE(a.billing_status, 'unpaid') != 'paid'"];
  const binds: unknown[] = [clinicId];

  if (isDoctorScoped && doctorId) {
    conditions.push('a.doctor_id = ?');
    binds.push(doctorId);
  }
  if (patientId) {
    conditions.push('a.patient_id = ?');
    binds.push(patientId);
  }
  if (appointmentId) {
    conditions.push('a.id = ?');
    binds.push(appointmentId);
  }

  const sql = `
    SELECT a.id, a.patient_id AS patientId, a.patient_name AS patientName,
           COALESCE(p.mrn, '') AS patientMrn, COALESCE(p.phone, '') AS patientPhone,
           a.doctor_id AS doctorId, a.doctor_name AS doctorName,
           COALESCE(d.fee, 0) AS doctorFee,
           a.date, a.time, a.reason, a.token_number AS tokenNumber, a.status,
           COALESCE(a.source, 'desk') AS source,
           COALESCE(a.services_json, '[]') AS servicesJson,
           COALESCE(a.bill_total, 0) AS billTotal,
           COALESCE(a.advance_required, 0) AS advanceRequired,
           COALESCE(a.advance_amount, 0) AS advanceAmount,
           COALESCE(a.payment_status, 'none') AS paymentStatus,
           COALESCE(a.billing_status, 'unpaid') AS billingStatus,
           COALESCE(a.paid_total, 0) AS paidTotal
    FROM appointments a
    LEFT JOIN patients p ON p.id = a.patient_id AND p.clinic_id = a.clinic_id
    LEFT JOIN doctors d ON d.id = a.doctor_id AND d.clinic_id = a.clinic_id
    WHERE ${conditions.join(' AND ')}
    ORDER BY a.date DESC, a.token_number ASC
  `;

  const [{ results: aptRows }, { results: billRows }] = await Promise.all([
    env.DB.prepare(sql).bind(...binds).all<UnpaidRow>(),
    env.DB.prepare(
      `SELECT id, receipt_no AS receiptNo, appointment_id AS appointmentId,
              total_amount AS totalAmount, paid_amount AS paidAmount,
              COALESCE(advance_paid, 0) AS advancePaid, discount, status,
              payment_method AS paymentMethod, date
       FROM bills
       WHERE clinic_id = ? AND appointment_id IS NOT NULL AND appointment_id != ''`
    )
      .bind(clinicId)
      .all<ExistingBillRow>(),
  ]);

  const billsByAppointment = new Map<string, ExistingBillRow[]>();
  for (const b of billRows || []) {
    const arr = billsByAppointment.get(b.appointmentId) || [];
    arr.push(b);
    billsByAppointment.set(b.appointmentId, arr);
  }

  const bookings = [];
  for (const a of aptRows || []) {
    const linkedBills = billsByAppointment.get(a.id) || [];
    if (linkedBills.some((b) => b.status === 'Paid')) {
      continue;
    }

    const openBill = linkedBills.find((b) => b.status === 'Partial' || b.status === 'Pending') || null;
    const services = parseJsonObjectArray<ServiceItem>(a.servicesJson);
    const servicesTotal = services.reduce((s, item) => s + Math.max(0, Number(item.pricePkr || 0)), 0);
    const rawAptTotal = Number(a.billTotal || 0) > 0 ? Number(a.billTotal) : Math.max(0, Number(a.doctorFee || 0)) + servicesTotal;

    const totalFee = openBill ? Math.max(0, Number(openBill.totalAmount || 0)) : rawAptTotal;
    const verifiedAdvance = a.paymentStatus === 'advance_verified' ? Math.max(0, Number(a.advanceAmount || 0)) : 0;
    const advancePaid = openBill
      ? Math.max(verifiedAdvance, Number(openBill.advancePaid || 0))
      : verifiedAdvance;
    const paidSoFar = openBill
      ? Math.max(advancePaid, Number(openBill.paidAmount || 0))
      : Math.max(advancePaid, Number(a.paidTotal || 0));
    const remainingDue = Math.max(0, totalFee - paidSoFar);

    if (remainingDue <= 0) {
      continue;
    }

    const consultationFee = Math.max(0, rawAptTotal - servicesTotal);
    const suggestedItems: Array<{ category: 'Consultation' | 'Procedure'; description: string; qty: number; unitPrice: number }> = [];
    if (consultationFee > 0 || services.length === 0) {
      suggestedItems.push({
        category: 'Consultation',
        description: `${a.doctorName} Consultation`,
        qty: 1,
        unitPrice: consultationFee > 0 ? consultationFee : rawAptTotal,
      });
    }
    for (const s of services) {
      suggestedItems.push({
        category: 'Procedure',
        description: s.name,
        qty: 1,
        unitPrice: Math.max(0, Number(s.pricePkr || 0)),
      });
    }

    bookings.push({
      appointmentId: a.id,
      patientId: a.patientId,
      patientName: a.patientName,
      patientMrn: a.patientMrn,
      patientPhone: a.patientPhone,
      doctorId: a.doctorId,
      doctorName: a.doctorName,
      date: a.date,
      time: a.time,
      reason: a.reason,
      tokenNumber: Number(a.tokenNumber || 0),
      status: a.status,
      source: a.source,
      paymentStatus: a.paymentStatus,
      billingStatus: openBill ? (paidSoFar > 0 ? 'partial' : 'unpaid') : a.billingStatus,
      totalFee,
      advancePaid,
      paidSoFar,
      remainingDue,
      suggestedItems,
      existingBill: openBill
        ? {
            id: openBill.id,
            receiptNo: openBill.receiptNo,
            totalAmount: Number(openBill.totalAmount),
            paidAmount: Number(openBill.paidAmount),
            advancePaid: Number(openBill.advancePaid || 0),
            discount: Number(openBill.discount || 0),
            status: openBill.status,
            paymentMethod: openBill.paymentMethod,
            date: openBill.date,
          }
        : null,
    });
  }

  return json({ bookings });
};
