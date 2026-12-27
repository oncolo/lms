import { get, put } from '@/lib/db';
import {
  auditLog,
  getClientIp,
  jsonResponse,
  logError,
  rateLimit,
  rateLimitHeaders,
} from '@/lib/security';
import { verifySantimPayWebhook } from '@/lib/santimpay';

export async function POST(req) {
  const ip = getClientIp(req);
  const rl = rateLimit({ key: `payments:santimpay:webhook:${ip}`, limit: 60, windowMs: 60_000 });
  const headers = rateLimitHeaders(rl);
  if (!rl.allowed) {
    return jsonResponse({ error: 'Rate limit exceeded' }, 429, headers);
  }

  const signedToken =
    req.headers.get('signed-token') ||
    req.headers.get('Signed-Token') ||
    '';

  if (!signedToken) {
    await auditLog({
      action: 'santimpay.webhook_missing_token',
      ip,
      status: 'denied',
    });
    return jsonResponse({ error: 'Missing Signed-Token header' }, 401, headers);
  }

  let claims;
  try {
    claims = verifySantimPayWebhook(signedToken);
  } catch (err) {
    logError('santimpay.webhook_verify', err, { ip });
    await auditLog({
      action: 'santimpay.webhook_invalid_token',
      ip,
      status: 'denied',
      meta: { reason: err.message },
    });
    return jsonResponse({ error: `Invalid Signed-Token: ${err.message}` }, 401, headers);
  }

  const body = await req.json().catch(() => ({}));
  const txId = String(claims.thirdPartyId || claims.id || body.thirdPartyId || body.id || '').trim();
  const refId = String(claims.txnId || claims.refId || body.txnId || body.refId || txId).trim();
  const rawStatus = String(claims.Status || claims.status || body.Status || body.status || '').toUpperCase();
  const eventId = `santimpay:${txId}:${refId}:${rawStatus}`;

  if (!txId) {
    return jsonResponse({ error: 'Transaction ID missing in callback' }, 400, headers);
  }

  // Idempotency / replay protection
  const alreadyProcessed = await get('webhook_event', eventId);
  if (alreadyProcessed) {
    await auditLog({
      action: 'santimpay.webhook_replay_blocked',
      targetType: 'webhook_event',
      targetId: eventId,
      ip,
      status: 'denied',
    });
    return jsonResponse({ ok: true, duplicate: true, eventId }, 200, headers);
  }

  await put('webhook_event', {
    id: eventId,
    provider: 'santimpay',
    txId,
    refId,
    status: rawStatus,
    processedAt: new Date().toISOString(),
  });

  // Match enrollment directly by enrollmentId or via stored santimpayTxId
  let enrollment = await get('enroll', txId);
  if (!enrollment) {
    const paymentSession = await get('payment_session', txId);
    if (paymentSession?.enrollmentId) {
      enrollment = await get('enroll', paymentSession.enrollmentId);
    }
  }

  if (enrollment && ['COMPLETED', 'PAID', 'SUCCESS', 'SUCCEEDED'].includes(rawStatus)) {
    await put('enroll', {
      ...enrollment,
      status: 'approved',
      payMethod: 'SantimPay',
      txRef: refId || txId,
      amount: String(claims.amount ?? body.amount ?? enrollment.amount ?? ''),
      paidAt: new Date().toISOString().slice(0, 10),
    });
    const learner = await get('user', enrollment.uid);
    if (learner) {
      await put('user', { ...learner, verified: true });
    }
  }

  await auditLog({
    action: 'santimpay.webhook_processed',
    targetType: 'enroll',
    targetId: enrollment?.id || txId,
    ip,
    meta: { eventId, status: rawStatus, refId },
  });

  return jsonResponse({ ok: true, eventId, status: rawStatus, enrollmentId: enrollment?.id || null }, 200, headers);
}
