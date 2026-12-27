import { createSign, createVerify } from 'node:crypto';

function normalizePem(raw = '') {
  return String(raw).trim().replace(/^["']|["']$/g, '').replace(/\\n/g, '\n');
}

function base64UrlEncode(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(String(input), 'utf8');
  return buf.toString('base64url');
}

function base64UrlDecode(str) {
  return Buffer.from(String(str), 'base64url').toString('utf8');
}

export function getSantimPayConfig() {
  return {
    merchantId: (process.env.SANTIMPAY_MERCHANT_ID || '').trim(),
    publicKey: normalizePem(process.env.SANTIMPAY_PUBLIC_KEY || ''),
    privateKey: normalizePem(process.env.SANTIMPAY_PRIVATE_KEY || ''),
    baseUrl: (process.env.SANTIMPAY_BASE_URL || 'https://services.santimpay.com').replace(/\/+$/, ''),
  };
}

export function signES256Jwt(payload, privateKeyPem) {
  const header = base64UrlEncode(JSON.stringify({ alg: 'ES256', typ: 'JWT' }));
  const body = base64UrlEncode(JSON.stringify(payload));
  const signingInput = `${header}.${body}`;

  const signer = createSign('SHA256');
  signer.update(signingInput);
  signer.end();
  const signature = signer.sign({
    key: normalizePem(privateKeyPem),
    dsaEncoding: 'ieee-p1363',
  });

  return `${signingInput}.${base64UrlEncode(signature)}`;
}

export function verifyES256Jwt(token, publicKeyPem) {
  if (!token || typeof token !== 'string') {
    throw new Error('Missing Signed-Token');
  }
  const parts = token.trim().split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed JWT token');
  }
  const [headerB64, payloadB64, sigB64] = parts;
  let header;
  let claims;
  try {
    header = JSON.parse(base64UrlDecode(headerB64));
    claims = JSON.parse(base64UrlDecode(payloadB64));
  } catch {
    throw new Error('Invalid JWT encoding');
  }
  if (header?.alg !== 'ES256') {
    throw new Error(`Unsupported JWT algorithm: ${header?.alg}`);
  }

  const verifier = createVerify('SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const sigBuf = Buffer.from(sigB64, 'base64url');
  const valid = verifier.verify(
    {
      key: normalizePem(publicKeyPem),
      dsaEncoding: 'ieee-p1363',
    },
    sigBuf
  );
  if (!valid) {
    throw new Error('Invalid ES256 signature');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (claims?.exp && Number(claims.exp) < nowSec) {
    throw new Error('Token expired');
  }
  return claims;
}

export function verifySantimPayWebhook(token, opts = {}) {
  const cfg = getSantimPayConfig();
  const publicKey = opts.publicKeyPem || cfg.publicKey;
  const expectedMerchantId = opts.expectedMerchantId || cfg.merchantId;

  if (!publicKey) throw new Error('SANTIMPAY_PUBLIC_KEY is not configured');
  const claims = verifyES256Jwt(token, publicKey);

  const tokenMerchantId = claims.merId || claims.merchantId;
  if (expectedMerchantId && tokenMerchantId && tokenMerchantId !== expectedMerchantId) {
    throw new Error('Callback merchantId mismatch');
  }
  return claims;
}

export async function initiateSantimPayPayment({
  id,
  amount,
  reason,
  successRedirectUrl,
  failureRedirectUrl,
  notifyUrl,
  cancelRedirectUrl,
  phoneNumber = '',
}) {
  const cfg = getSantimPayConfig();
  if (!cfg.merchantId) {
    throw new Error('SANTIMPAY_MERCHANT_ID is not configured');
  }
  if (!cfg.privateKey) {
    throw new Error('SANTIMPAY_PRIVATE_KEY is required to sign initiate-payment requests');
  }

  const payload = {
    amount: Number(amount),
    paymentReason: reason,
    merchantId: cfg.merchantId,
    generated: Math.floor(Date.now() / 1000),
  };
  const signedToken = signES256Jwt(payload, cfg.privateKey);

  const res = await fetch(`${cfg.baseUrl}/api/v1/gateway/initiate-payment`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      id: String(id),
      amount: Number(amount),
      reason,
      merchantId: cfg.merchantId,
      signedToken,
      successRedirectUrl,
      failureRedirectUrl,
      notifyUrl,
      ...(cancelRedirectUrl ? { cancelRedirectUrl } : {}),
      ...(phoneNumber ? { phoneNumber } : {}),
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.message || data?.error || `SantimPay error (${res.status})`);
  }
  return data;
}
