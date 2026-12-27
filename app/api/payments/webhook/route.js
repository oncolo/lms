import { get, put } from '@/lib/db';
import {
  auditLog,
  getClientIp,
  jsonResponse,
  rateLimit,
  rateLimitHeaders,
  verifyWebhookSignature,
} from '@/lib/security';

export async function POST(req) {
  const ip = getClientIp(req);
  const rl = rateLimit({ key: `payments:webhook:${ip}`, limit: 60, windowMs: 60_000 });
  const headers = rateLimitHeaders(rl);
  if (!rl.allowed) {
    return jsonResponse({ error: 'Rate limit exceeded' }, 429, headers);
  }

  const rawBody = await req.text();
  const signature = req.headers.get('x-payment-signature') || '';
  if (!verifyWebhookSignature(rawBody, signature)) {
    await auditLog({
      action: 'payment.webhook_invalid_sig',
      ip,
      status: 'denied',
    });
    return jsonResponse({ error: 'Invalid webhook signature' }, 401, headers);
  }

  let payload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return jsonResponse({ error: 'Invalid JSON payload' }, 400, headers);
  }

  const eventId = String(payload?.eventId ?? '').trim();
  const enrollmentId = String(payload?.enrollmentId ?? '').trim();
  const status = String(payload?.status ?? '').trim().toLowerCase();
  if (!eventId || !enrollmentId) {
    return jsonResponse({ error: 'eventId and enrollmentId are required' }, 400, headers);
  }

  // Replay protection: reject already-processed webhook event IDs
  const existingEvent = await get('webhook_event', eventId);
  if (existingEvent) {
    await auditLog({
      action: 'payment.webhook_replay_blocked',
      targetType: 'webhook_event',
      targetId: eventId,
      ip,
      status: 'denied',
    });
    return jsonResponse({ error: 'Duplicate webhook event ignored', eventId }, 409, headers);
  }

  const enrollment = await get('enroll', enrollmentId);
  if (!enrollment) {
    return jsonResponse({ error: 'Enrollment not found' }, 404, headers);
  }

  await put('webhook_event', {
    id: eventId,
    enrollmentId,
    provider: String(payload?.provider ?? 'chapa'),
    txRef: String(payload?.txRef ?? ''),
    status,
    processedAt: new Date().toISOString(),
  });

  if (status === 'paid' || status === 'success' || status === 'completed') {
    await put('enroll', {
      ...enrollment,
      status: 'approved',
      payMethod: String(payload?.provider ?? enrollment.payMethod ?? 'Gateway'),
      txRef: String(payload?.txRef ?? enrollment.txRef ?? ''),
      amount: String(payload?.amount ?? enrollment.amount ?? ''),
      paidAt: new Date().toISOString().slice(0, 10),
    });
    const learner = await get('user', enrollment.uid);
    if (learner) await put('user', { ...learner, verified: true });
  }

  await auditLog({
    action: 'payment.webhook_processed',
    targetType: 'enroll',
    targetId: enrollmentId,
    ip,
    meta: { eventId, status, provider: payload?.provider },
  });

  return jsonResponse({ ok: true, eventId, status }, 200, headers);
}
