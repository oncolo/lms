import { all, get } from '@/lib/db';
import { apiUser, hasRole } from '@/lib/auth';
import { getClientIp, jsonResponse, rateLimit, rateLimitHeaders } from '@/lib/security';

export async function GET(req) {
  const ip = getClientIp(req);
  const rl = rateLimit({ key: `payments:status:${ip}`, limit: 60, windowMs: 60_000 });
  const headers = rateLimitHeaders(rl);
  if (!rl.allowed) {
    return jsonResponse({ error: 'Too many requests' }, 429, headers);
  }

  const u = await apiUser();
  if (!u) return jsonResponse({ error: 'Authentication required' }, 401, headers);

  const { searchParams } = new URL(req.url);
  const enrollmentId = searchParams.get('enrollmentId') || '';

  if (enrollmentId) {
    const e = await get('enroll', enrollmentId);
    if (!e) return jsonResponse({ error: 'Enrollment not found' }, 404, headers);
    if (e.uid !== u.id && !hasRole(u, 'approver')) {
      return jsonResponse({ error: 'Forbidden' }, 403, headers);
    }
    return jsonResponse({ enrollment: e }, 200, headers);
  }

  const list = hasRole(u, 'approver') ? await all('enroll') : await all('enroll', { uid: u.id });
  return jsonResponse({ enrollments: list, count: list.length }, 200, headers);
}
