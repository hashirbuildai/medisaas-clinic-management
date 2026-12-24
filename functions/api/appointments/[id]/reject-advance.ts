import { PagesFunction } from '../../_types';
import { cleanStr, errorJson, json, parseJsonBody, requireAuth, todayISO } from '../../_lib';

export const onRequestPost: PagesFunction<{ id: string }> = async ({ request, env, params }) => {
  const auth = await requireAuth(request, env, ['Admin', 'Receptionist']);
  if ('response' in auth) return auth.response;

  const body = await parseJsonBody(request);
  const reason = cleanStr(body?.reason, 300);
  if (!reason || reason.length < 3) {
    return errorJson('Please provide a clear rejection reason (e.g. blurry screenshot or invalid Txn ID).', 400);
  }

  const id = cleanStr(params.id, 80);
  const { clinicId, name: reviewerName } = auth.session;
  const today = todayISO();

  const res = await env.DB.prepare(
    `UPDATE appointments
     SET payment_status = 'advance_rejected',
         advance_reject_reason = ?,
         advance_verified_by = ?,
         advance_verified_at = ?
     WHERE id = ? AND clinic_id = ? AND COALESCE(advance_required, 0) = 1`
  )
    .bind(reason, reviewerName, today, id, clinicId)
    .run();

  if (!res.meta.changes) {
    return errorJson('Advance-required appointment not found.', 404);
  }

  return json({
    ok: true,
    paymentStatus: 'advance_rejected',
    advanceRejectReason: reason,
    advanceVerifiedBy: reviewerName,
    advanceVerifiedAt: today,
  });
};
