import { randomUUID } from 'node:crypto';
import { get, put } from '@/lib/db';
import { apiUser } from '@/lib/auth';
import {
  auditLog,
  getClientIp,
  jsonResponse,
  logError,
  rateLimit,
  rateLimitHeaders,
} from '@/lib/security';
import { getSantimPayConfig, initiateSantimPayPayment } from '@/lib/santimpay';

export async function POST(req) {
  const ip = getClientIp(req);
  const rl = rateLimit({ key: `payments:santimpay:init:${ip}`, limit: 15, windowMs: 60_000 });
  const headers = rateLimitHeaders(rl);
  if (!rl.allowed) {
    return jsonResponse({ error: 'Too many payment requests. Please wait.' }, 429, headers);
  }

  const u = await apiUser();
  if (!u) return jsonResponse({ error: 'Authentication required' }, 401, headers);

  const body = await req.json().catch(() => null);
  const enrollmentId = String(body?.enrollmentId ?? '').trim();
  const amount = Number(body?.amount);
  if (!enrollmentId || !Number.isFinite(amount) || amount <= 0) {
    return jsonResponse({ error: 'Valid enrollmentId and positive amount are required' }, 400, headers);
  }

  const enrollment = await get('enroll', enrollmentId);
  if (!enrollment) return jsonResponse({ error: 'Enrollment not found' }, 404, headers);
  if (enrollment.uid !== u.id && u.role !== 'super') {
    return jsonResponse({ error: 'Forbidden' }, 403, headers);
  }

  const cfg = getSantimPayConfig();
  if (!cfg.privateKey) {
    return jsonResponse(
      {
        error: 'SANTIMPAY_PRIVATE_KEY is not configured yet in .env. Add your SantimPay API Private Key to enable live checkout initiation.',
        configured: {
          merchantId: Boolean(cfg.merchantId),
          publicKey: Boolean(cfg.publicKey),
          privateKey: false,
        },
      },
      503,
      headers
    );
  }

  const course = await get('course', enrollment.course);
  const appUrl = (process.env.APP_URL || 'http://localhost:3000').replace(/\/+$/, '');
  const txId = `SP-${randomUUID()}`;

  await put('payment_session', {
    id: txId,
    provider: 'santimpay',
    enrollmentId: enrollment.id,
    uid: u.id,
    amount,
    createdAt: new Date().toISOString(),
  });

  try {
    const gateway = await initiateSantimPayPayment({
      id: txId,
      amount,
      reason: `Universal LMS: ${course?.title || 'Course Enrollment'}`,
      successRedirectUrl: `${appUrl}/dashboard?pay=success`,
      failureRedirectUrl: `${appUrl}/dashboard?pay=failed`,
      cancelRedirectUrl: `${appUrl}/dashboard?pay=cancelled`,
      notifyUrl: `${appUrl}/api/payments/santimpay/webhook`,
      phoneNumber: u.phone || body?.phoneNumber || '',
    });

    await auditLog({
      action: 'santimpay.initiate',
      actorId: u.id,
      actorRole: u.role,
      targetType: 'enroll',
      targetId: enrollment.id,
      ip,
      meta: { txId, amount },
    });

    return jsonResponse({ txId, checkoutUrl: gateway.url || gateway.data?.url || null, gateway }, 200, headers);
  } catch (err) {
    logError('santimpay.initiate', err, { enrollmentId, txId });
    return jsonResponse({ error: err.message }, 502, headers);
  }
}
