import { PagesFunction } from '../_types';
import { json, requireAuth } from '../_lib';

export const onRequestGet: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env, ['Admin', 'Doctor']);
  if ('response' in auth) return auth.response;

  const { clinicId } = auth.session;

  const [patientsCount, appointmentsCount, billSummary, doctorStats, topDiagnoses] = await Promise.all([
    env.DB.prepare('SELECT COUNT(*) AS total FROM patients WHERE clinic_id = ?')
      .bind(clinicId)
      .first<{ total: number }>(),
    env.DB.prepare(
      `SELECT COUNT(*) AS total,
              SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) AS completed
       FROM appointments WHERE clinic_id = ?`
    )
      .bind(clinicId)
      .first<{ total: number; completed: number }>(),
    env.DB.prepare(
      `SELECT COALESCE(SUM(paid_amount), 0) AS collected,
              COALESCE(SUM(total_amount - paid_amount), 0) AS pending
       FROM bills WHERE clinic_id = ?`
    )
      .bind(clinicId)
      .first<{ collected: number; pending: number }>(),
    env.DB.prepare(
      `SELECT d.id, d.name, d.specialty,
              COUNT(DISTINCT a.id) AS totalVisits,
              SUM(CASE WHEN a.status = 'Completed' THEN 1 ELSE 0 END) AS completed,
              COALESCE((SELECT SUM(b.paid_amount) FROM bills b WHERE b.clinic_id = d.clinic_id AND b.doctor_id = d.id), 0) AS revenue
       FROM doctors d
       LEFT JOIN appointments a ON a.doctor_id = d.id AND a.clinic_id = d.clinic_id
       WHERE d.clinic_id = ?
       GROUP BY d.id`
    )
      .bind(clinicId)
      .all(),
    env.DB.prepare(
      `SELECT diagnosis AS name, COUNT(*) AS count
       FROM prescriptions WHERE clinic_id = ?
       GROUP BY diagnosis
       ORDER BY count DESC
       LIMIT 6`
    )
      .bind(clinicId)
      .all(),
  ]);

  return json({
    summary: {
      totalPatients: Number(patientsCount?.total || 0),
      totalAppointments: Number(appointmentsCount?.total || 0),
      completedAppointments: Number(appointmentsCount?.completed || 0),
      collectedIncome: Number(billSummary?.collected || 0),
      pendingReceivables: Number(billSummary?.pending || 0),
    },
    doctorPerformance: doctorStats.results,
    topDiagnoses: topDiagnoses.results,
  });
};
