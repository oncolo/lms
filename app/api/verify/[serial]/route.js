import { all, get } from '@/lib/db';
import { getClientIp, jsonResponse, rateLimit, rateLimitHeaders } from '@/lib/security';

export async function GET(req, { params }) {
  const ip = getClientIp(req);
  const rl = rateLimit({ key: `verify:${ip}`, limit: 30, windowMs: 60_000 });
  const headers = rateLimitHeaders(rl);
  if (!rl.allowed) {
    return jsonResponse(
      { error: 'Too many verification requests. Please retry later.' },
      429,
      headers
    );
  }

  const { serial } = await params;
  const normalized = decodeURIComponent(String(serial || '')).trim().toUpperCase();
  if (!normalized || normalized.length > 64) {
    return jsonResponse({ valid: false, error: 'Invalid certificate serial format' }, 400, headers);
  }

  const cert = (await all('cert', { serial: normalized }))[0];
  if (!cert) {
    return jsonResponse({ valid: false, serial: normalized }, 404, headers);
  }

  if (cert.revoked) {
    return jsonResponse(
      { valid: false, revoked: true, serial: cert.serial, reason: cert.revokeNote || 'Certificate has been revoked.' },
      410,
      headers
    );
  }

  const [holder, course] = await Promise.all([
    get('user', cert.uid),
    get('course', cert.course),
  ]);

  // Public verification endpoint returns ONLY non-PII certificate facts
  return jsonResponse(
    {
      valid: true,
      serial: cert.serial,
      holderName: holder?.name || 'Certificate Holder',
      courseTitle: course?.title || 'Program',
      emiAccredited: Boolean(course?.emi),
      score: cert.score,
      issuedDate: cert.date,
      flagged: Boolean(cert.flagged),
      pdfUrl: `/certificate/${encodeURIComponent(cert.serial)}`,
    },
    200,
    headers
  );
}
