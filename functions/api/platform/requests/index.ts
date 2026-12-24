import { PagesFunction } from '../../_types';
import { json, requireAuth } from '../../_lib';

export const onRequestGet: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env, ['platform_admin']);
  if ('response' in auth) return auth.response;

  const { results } = await env.DB.prepare(
    `SELECT id, reference_no AS referenceNo, clinic_name AS clinicName, owner_name AS ownerName,
            email, phone, city, plan, billing_cycle AS billingCycle, amount_pkr AS amountPkr,
            payment_method AS paymentMethod, transaction_id AS transactionId,
            screenshot_key AS screenshotKey, screenshot_name AS screenshotName,
            screenshot_type AS screenshotType, notes, status,
            COALESCE(request_type, 'new') AS requestType,
            clinic_id AS clinicId,
            from_plan AS fromPlan,
            to_plan AS toPlan,
            COALESCE(reject_reason, '') AS rejectReason,
            reviewed_by AS reviewedBy,
            reviewed_at AS reviewedAt, created_clinic_id AS createdClinicId, created_at AS createdAt
     FROM subscription_requests
     ORDER BY CASE status WHEN 'Pending' THEN 0 WHEN 'Approved' THEN 1 ELSE 2 END, created_at DESC`
  ).all<Record<string, unknown>>();

  const requests = results.map((r) => ({
    ...r,
    hasScreenshot: Boolean(r.screenshotKey),
    screenshotKey: undefined,
  }));

  return json({ requests });
};
