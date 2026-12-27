import { all, hash, put } from '@/lib/db';
import { signIn } from '@/lib/auth';
import {
  auditLog, checkCsrfOrigin, getClientIp, isValidEmail, jsonResponse,
  rateLimit, rateLimitHeaders, sanitizeInput,
} from '@/lib/security';

export async function POST(req) {
  const ip = getClientIp(req);
  const rl = rateLimit({ key: `auth:register:${ip}`, limit: 5, windowMs: 60_000 });
  const headers = rateLimitHeaders(rl);
  if (!rl.allowed) return jsonResponse({ error: 'Too many registration attempts. Please retry shortly.' }, 429, headers);
  if (!checkCsrfOrigin(req)) return jsonResponse({ error: 'CSRF check failed' }, 403, headers);

  const body = await req.json().catch(() => null);
  const email = sanitizeInput(body?.email, 254).toLowerCase();
  const password = String(body?.password ?? '').slice(0, 128);
  const name = sanitizeInput(body?.name, 100);
  const phone = sanitizeInput(body?.phone, 20);

  if (!name) return jsonResponse({ error: 'Full name is required' }, 400, headers);
  if (!isValidEmail(email)) return jsonResponse({ error: 'Valid email address is required' }, 400, headers);
  if (password.length < 8) return jsonResponse({ error: 'Password must be at least 8 characters' }, 400, headers);
  if (/^(.+)\1{2,}$/.test(password) || /^(1234|password|qwerty)/i.test(password)) return jsonResponse({ error: 'Password is too weak' }, 400, headers);

  if ((await all('user', { email })).length) return jsonResponse({ error: 'An account with this email already exists' }, 409, headers);

  const user = await put('user', {
    email, pass: hash(password), role: 'trainee', verified: false, name, phone,
    type: body?.type === 'corporate' ? 'corporate' : 'individual',
    org: sanitizeInput(body?.org, 100),
    team: sanitizeInput(body?.team, 100),
    createdAt: new Date().toISOString(),
  });

  await signIn(user);
  await auditLog({ action: 'auth.register', actorId: user.id, actorRole: user.role, ip, meta: { type: user.type } });
  return jsonResponse({ user: { id: user.id, name: user.name, email: user.email, role: user.role } }, 201, headers);
}
