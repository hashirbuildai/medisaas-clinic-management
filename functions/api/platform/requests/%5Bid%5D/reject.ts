import { PagesFunction } from '../../../_types';
import { cleanStr, createNotification, errorJson, json, parseJsonBody, requireAuth } from '../../../_lib';

export const onRequestPost: PagesFunction<{ id: string }> = async ({ request, env, params }) => {
  const auth = await requireAuth(request, env, ['platform_admin']);
  if ('response' in auth) return auth.response;

  const reqId = cleanStr(params.id, 80);
  const body = await parseJsonBody(request);
  const reason = cleanStr(body?.reason, 400);

  const existing = await env.DB.prepare(
    'SELECT id, request_type, clinic_id, to_plan, reference_no FROM subscription_requests WHERE id = ?'
  )
    .bind(reqId)
    .first<{
      id: string;
      request_type?: string | null;
      clinic_id?: string | null;
      to_plan?: string | null;
      reference_no: string;
    }>();

  if (!existing) return errorJson('Subscription request not found.', 404);

  await env.DB.prepare(
    `UPDATE subscription_requests
     SET status = 'Rejected', reject_reason = ?, reviewed_by = ?, reviewed_at = datetime('now')
     WHERE id = ?`
  )
    .bind(reason, auth.session.name, reqId)
    .run();

  if (existing.request_type === 'upgrade' && existing.clinic_id) {
    await createNotification(env, {
      clinicId: existing.clinic_id,
      title: 'Plan Upgrade Request Rejected',
      message: `Request ${existing.reference_no} (${existing.to_plan || 'Plan'}) was rejected${reason ? `: ${reason}` : '.'}`,
      type: 'plan_upgrade_rejected',
      priority: 'High',
      link: '/your-plan',
      audienceType: 'admins',
      createdByName: 'MediSaaS Platform',
    });
  }

  return json({ ok: true, rejectReason: reason });
};
