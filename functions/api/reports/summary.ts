import { PagesFunction } from '../_types';
import { json, requireAuth } from '../_lib';

export const onRequestGet: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env, ['Admin', 'Doctor']);
  if ('response' in auth) return auth.response;

  const { clinicId, role, doctorId } = auth.session;
  const isDoctorScoped = role === 'doctor' && Boolean(doctorId);

  const [patientsCount, appointmentsCount, billSummary, doctorStats, topDiagnoses] = await Promise.all([
    isDoctorScoped
      ? env.DB.prepare(
          `SELECT COUNT(*) AS total FROM patients p
           WHERE p.clinic_id = ?
             AND (
               EXISTS (SELECT 1 FROM appointments a WHERE a.clinic_id = p.clinic_id AND a.patient_id = p.id AND a.doctor_id = ?)
               OR EXISTS (SELECT 1 FROM prescriptions rx WHERE rx.clinic_id = p.clinic_id AND rx.patient_id = p.id AND rx.doctor_id = ?)
             )`
        )
          .bind(clinicId, doctorId, doctorId)
          .first<{ total: number }>()
      : env.DB.prepare('SELECT COUNT(*) AS total FROM patients WHERE clinic_id = ?')
          .bind(clinicId)
          .first<{ total: number }>(),
    isDoctorScoped
      ? env.DB.prepare(
          `SELECT COUNT(*) AS total,
                  SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) AS completed
           FROM appointments WHERE clinic_id = ? AND doctor_id = ?`
        )
          .bind(clinicId, doctorId)
          .first<{ total: number; completed: number }>()
      : env.DB.prepare(
          `SELECT COUNT(*) AS total,
                  SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) AS completed
           FROM appointments WHERE clinic_id = ?`
        )
          .bind(clinicId)
          .first<{ total: number; completed: number }>(),
    isDoctorScoped
      ? env.DB.prepare(
          `SELECT COALESCE(SUM(paid_amount), 0) AS collected,
                  COALESCE(SUM(total_amount - paid_amount), 0) AS pending
           FROM bills WHERE clinic_id = ? AND doctor_id = ?`
        )
          .bind(clinicId, doctorId)
          .first<{ collected: number; pending: number }>()
      : env.DB.prepare(
          `SELECT COALESCE(SUM(paid_amount), 0) AS collected,
                  COALESCE(SUM(total_amount - paid_amount), 0) AS pending
           FROM bills WHERE clinic_id = ?`
        )
          .bind(clinicId)
          .first<{ collected: number; pending: number }>(),
    isDoctorScoped
      ? env.DB.prepare(
          `SELECT d.id, d.name, d.specialty,
                  COUNT(DISTINCT a.id) AS totalVisits,
                  SUM(CASE WHEN a.status = 'Completed' THEN 1 ELSE 0 END) AS completed,
                  COALESCE((SELECT SUM(b.paid_amount) FROM bills b WHERE b.clinic_id = d.clinic_id AND b.doctor_id = d.id), 0) AS revenue
           FROM doctors d
           LEFT JOIN appointments a ON a.doctor_id = d.id AND a.clinic_id = d.clinic_id
           WHERE d.clinic_id = ? AND d.id = ?
           GROUP BY d.id`
        )
          .bind(clinicId, doctorId)
          .all()
      : env.DB.prepare(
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
    isDoctorScoped
      ? env.DB.prepare(
          `SELECT diagnosis AS name, COUNT(*) AS count
           FROM prescriptions WHERE clinic_id = ? AND doctor_id = ?
           GROUP BY diagnosis
           ORDER BY count DESC
           LIMIT 6`
        )
          .bind(clinicId, doctorId)
          .all()
      : env.DB.prepare(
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
    scopedDoctorId: isDoctorScoped ? doctorId : null,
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
