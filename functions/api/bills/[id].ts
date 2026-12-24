import { PagesFunction } from '../_types';
import { cleanStr, errorJson, json, parseJsonBody, requireAuth } from '../_lib';

const ALLOWED_METHODS = new Set(['Cash', 'JazzCash', 'EasyPaisa', 'Card', 'Bank Transfer']);

export const onRequestPatch: PagesFunction<{ id: string }> = async ({ request, env, params }) => {
  const auth = await requireAuth(request, env, ['Admin', 'Doctor', 'Receptionist']);
  if ('response' in auth) return auth.response;

  const body = await parseJsonBody(request);
  const id = cleanStr(params.id, 80);
  const { clinicId } = auth.session;

  const bill = await env.DB.prepare(
    'SELECT id, total_amount, payment_method FROM bills WHERE id = ? AND clinic_id = ?'
  )
    .bind(id, clinicId)
    .first<{ id: string; total_amount: number; payment_method: string }>();

  if (!bill) return errorJson('Bill not found.', 404);

  const method =
    body && ALLOWED_METHODS.has(String(body.paymentMethod))
      ? String(body.paymentMethod)
      : bill.payment_method;

  await env.DB.prepare(
    "UPDATE bills SET paid_amount = total_amount, status = 'Paid', payment_method = ? WHERE id = ? AND clinic_id = ?"
  )
    .bind(method, id, clinicId)
    .run();

  return json({ ok: true, status: 'Paid', paidAmount: Number(bill.total_amount), paymentMethod: method });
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
