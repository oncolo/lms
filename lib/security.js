import { createHmac, timingSafeEqual, randomBytes, createCipheriv, createDecipheriv } from 'node:crypto';
import { put } from './db.js';

const buckets = new Map();
const MAX_BUCKETS = 5000;

function getSigningSecret() {
  const s=process.env.MEDIA_SIGNING_SECRET||process.env.SESSION_SECRET||process.env.ADMIN_PASSWORD||'universal-lms-dev-secret';
  // Pad/truncate to 32 bytes for AES-256
  return Buffer.from(s.padEnd(32,'0').slice(0,32));
}

export function getWebhookSecret() {
  return (
    process.env.PAYMENT_WEBHOOK_SECRET ||
    process.env.SESSION_SECRET ||
    process.env.ADMIN_PASSWORD ||
    'universal-lms-dev-webhook-secret-change-in-prod'
  );
}

// AES-256-GCM encrypt — for sensitive fields at rest
export function encrypt(text) {
  const iv=randomBytes(12);
  const cipher=createCipheriv('aes-256-gcm',getSigningSecret(),iv);
  const enc=Buffer.concat([cipher.update(String(text),'utf8'),cipher.final()]);
  const tag=cipher.getAuthTag();
  return iv.toString('hex')+':'+tag.toString('hex')+':'+enc.toString('hex');
}

export function decrypt(data) {
  try{
    const [ivHex,tagHex,encHex]=String(data).split(':');
    if(!ivHex||!tagHex||!encHex)return null;
    if(!/^[0-9a-f]+$/i.test(ivHex)||!/^[0-9a-f]+$/i.test(tagHex)||!/^[0-9a-f]+$/i.test(encHex))return null;
    if(ivHex.length!==24||tagHex.length!==32)return null;
    const decipher=createDecipheriv('aes-256-gcm',getSigningSecret(),Buffer.from(ivHex,'hex'));
    decipher.setAuthTag(Buffer.from(tagHex,'hex'));
    return decipher.update(Buffer.from(encHex,'hex'))+decipher.final('utf8');
  }catch{return null;}
}

// CSRF token — HMAC of session id + timestamp
export function generateCsrfToken(sessionId) {
  const ts=Math.floor(Date.now()/1000);
  const sig=createHmac('sha256',getSigningSecret()).update(`${sessionId}:${ts}`).digest('base64url');
  return `${ts}.${sig}`;
}

export function verifyCsrfToken(sessionId, token) {
  if(!token||!sessionId)return false;
  const [tsStr,sig]=String(token).split('.');
  const ts=Number(tsStr);
  if(!ts||Date.now()/1000-ts>3600)return false; // 1hr expiry
  const expected=createHmac('sha256',getSigningSecret()).update(`${sessionId}:${ts}`).digest('base64url');
  const a=Buffer.from(sig||'');
  const b=Buffer.from(expected);
  return a.length===b.length&&timingSafeEqual(a,b);
}

// Input sanitization — strip dangerous characters
export function sanitizeInput(val, maxLen=1000) {
  if(val==null)return '';
  return String(val).trim().slice(0,maxLen)
    .replace(/<script[^>]*>.*?<\/script>/gi,'')
    .replace(/<[^>]+>/g,'');
}

// Validate email format
export function isValidEmail(email) {
  return /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/.test(String(email||''));
}

// Security response headers
export function securityHeaders() {
  return {
    'x-content-type-options':'nosniff',
    'x-frame-options':'DENY',
    'x-xss-protection':'1; mode=block',
    'referrer-policy':'strict-origin-when-cross-origin',
    'permissions-policy':'camera=(), microphone=(), geolocation=()',
    'strict-transport-security':'max-age=63072000; includeSubDomains',
  };
}

export function getClientIp(req) {
  const fwd = req?.headers?.get?.('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  const real = req?.headers?.get?.('x-real-ip');
  if (real) return real.trim();
  return 'local';
}

export function rateLimit({ key, limit = 60, windowMs = 60_000 }) {
  const now = Date.now();
  if (buckets.size > MAX_BUCKETS) {
    for (const [k, v] of buckets) {
      if (v.resetAt <= now) buckets.delete(k);
    }
  }
  let entry = buckets.get(key);
  if (!entry || entry.resetAt <= now) {
    entry = { count: 0, resetAt: now + windowMs };
    buckets.set(key, entry);
  }
  entry.count += 1;
  const remaining = Math.max(0, limit - entry.count);
  const retryAfter = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
  return {
    allowed: entry.count <= limit,
    remaining,
    resetAt: entry.resetAt,
    retryAfter,
  };
}

export function resetRateLimits() {
  buckets.clear();
}

export function rateLimitHeaders(rl) {
  return {
    'x-ratelimit-remaining': String(rl.remaining),
    'x-ratelimit-reset': String(Math.ceil(rl.resetAt / 1000)),
    ...(rl.allowed ? {} : { 'retry-after': String(rl.retryAfter) }),
  };
}

export function jsonResponse(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      ...securityHeaders(),
      ...extraHeaders,
    },
  });
}

export function signMediaUrl({ fileName, userId, lessonId = '', ttlSeconds = 900 }) {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = `${fileName}:${userId}:${lessonId}:${exp}`;
  const sig = createHmac('sha256', getSigningSecret()).update(payload).digest('base64url');
  const params = new URLSearchParams({
    uid: userId,
    lid: lessonId,
    exp: String(exp),
    token: sig,
  });
  return {
    url: `/api/media/${encodeURIComponent(fileName)}?${params.toString()}`,
    expiresAt: new Date(exp * 1000).toISOString(),
    token: sig,
    exp,
  };
}

export function verifyMediaToken({ fileName, userId, lessonId = '', exp, token }) {
  if (!fileName || !userId || !exp || !token) {
    return { valid: false, reason: 'missing_params' };
  }
  const expNum = Number(exp);
  if (!Number.isFinite(expNum) || expNum < Math.floor(Date.now() / 1000)) {
    return { valid: false, reason: 'expired' };
  }
  const payload = `${fileName}:${userId}:${lessonId}:${expNum}`;
  const expected = createHmac('sha256', getSigningSecret()).update(payload).digest('base64url');
  const a = Buffer.from(String(token));
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return { valid: false, reason: 'invalid_signature' };
  }
  return { valid: true };
}

export function signWebhookPayload(rawBody, secret = getWebhookSecret()) {
  return createHmac('sha256', secret).update(rawBody).digest('hex');
}

export function verifyWebhookSignature(rawBody, signatureHeader, secret = getWebhookSecret()) {
  if (!signatureHeader || typeof rawBody !== 'string') return false;
  const expected = signWebhookPayload(rawBody, secret);
  const a = Buffer.from(signatureHeader.trim());
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function checkOriginAllowed(req) {
  const referer = req?.headers?.get?.('referer');
  if (!referer) return true; // Signed token still required
  try {
    const refHost = new URL(referer).host;
    const reqHost = req?.headers?.get?.('host');
    if (reqHost && refHost === reqHost) return true;
    const appUrl = process.env.APP_URL;
    if (appUrl && new URL(appUrl).host === refHost) return true;
    return false;
  } catch {
    return false;
  }
}

export function checkCsrfOrigin(req) {
  // Skip check for non-browser requests (no Origin and no Referer = server-to-server or CLI)
  const origin = req?.headers?.get?.('origin');
  const referer = req?.headers?.get?.('referer');
  if (!origin && !referer) return true;
  const host = req?.headers?.get?.('host');
  if (origin) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) return true;
      const appUrl = process.env.APP_URL;
      if (appUrl && new URL(appUrl).host === originHost) return true;
      return false;
    } catch { return false; }
  }
  return checkOriginAllowed(req);
}

export function sanitizeQuestionForClient(q) {
  if (!q) return null;
  const { answer, correctAnswer, ...safe } = q;
  return {
    id: safe.id,
    scope: safe.scope,
    text: safe.text,
    options: Array.isArray(safe.options) ? safe.options : [],
  };
}

export function logError(scope, error, meta = {}) {
  const entry = {
    level: 'error',
    ts: new Date().toISOString(),
    scope,
    message: error instanceof Error ? error.message : String(error),
    ...meta,
  };
  console.error(JSON.stringify(entry));
}

export async function auditLog({
  action,
  actorId = null,
  actorRole = 'anonymous',
  targetType = '',
  targetId = '',
  ip = 'local',
  status = 'ok',
  meta = {},
}) {
  const record = {
    action,
    actorId,
    actorRole,
    targetType,
    targetId,
    ip,
    status,
    meta,
    createdAt: new Date().toISOString(),
  };
  try {
    await put('audit', record);
  } catch (err) {
    logError('auditLog', err, { action, targetType, targetId });
  }
  return record;
}
