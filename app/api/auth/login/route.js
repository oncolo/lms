import { all, put } from '@/lib/db';
import { check, signIn } from '@/lib/auth';
import {
  auditLog, checkCsrfOrigin, getClientIp, isValidEmail, jsonResponse,
  rateLimit, rateLimitHeaders, sanitizeInput,
} from '@/lib/security';

export async function POST(req) {
  const ip = getClientIp(req);
  const rl = rateLimit({ key: `auth:login:${ip}`, limit: 10, windowMs: 60_000 });
  const headers = rateLimitHeaders(rl);
  if (!rl.allowed) return jsonResponse({ error: 'Too many login attempts. Please wait before trying again.' }, 429, headers);
  if (!checkCsrfOrigin(req)) return jsonResponse({ error: 'CSRF check failed' }, 403, headers);

  const body = await req.json().catch(() => null);
  const email = sanitizeInput(body?.email, 254).toLowerCase();
  const password = String(body?.password ?? '').slice(0, 128);
  if (!email || !password) return jsonResponse({ error: 'Email and password are required' }, 400, headers);
  if (!isValidEmail(email) && !email.match(/^[a-z0-9._-]{1,64}$/)) return jsonResponse({ error: 'Invalid email format' }, 400, headers);

  const u = (await all('user')).find(x => x.email === email || x.email?.split('@')[0] === email);
  if (u?.lock > Date.now() || !u || !check(password, u.pass)) {
    if (u) {
      const fails = (u.fails ?? 0) + 1;
      await put('user', { ...u, fails: fails >= 5 ? 0 : fails, lock: fails >= 5 ? Date.now() + 9e5 : u.lock });
    }
    await auditLog({ action: 'auth.login_failed', actorId: u?.id ?? null, actorRole: u?.role ?? 'anonymous', ip, status: 'denied', meta: { email } });
    return jsonResponse({ error: 'Invalid credentials or account temporarily locked' }, 401, headers);
  }

  await put('user', { ...u, fails: 0, lock: null });
  await signIn(u);
  await auditLog({ action: 'auth.login_success', actorId: u.id, actorRole: u.role, ip });
  return jsonResponse({ user: { id: u.id, name: u.name, email: u.email, role: u.role, verified: Boolean(u.verified) } }, 200, headers);
}
