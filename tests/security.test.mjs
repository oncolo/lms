import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';

process.env.DATABASE_URL ||= 'postgres://test:test@localhost:5432/universal_lms_test';
process.env.MEDIA_SIGNING_SECRET = 'unit-test-media-secret-key';
process.env.PAYMENT_WEBHOOK_SECRET = 'unit-test-webhook-secret-key';

const {
  rateLimit,
  resetRateLimits,
  signMediaUrl,
  verifyMediaToken,
  signWebhookPayload,
  verifyWebhookSignature,
  sanitizeQuestionForClient,
} = await import('../lib/security.js');

const { computeWeightedTotal, isAttemptExpired } = await import('../lib/course.js');
const { signES256Jwt, verifySantimPayWebhook } = await import('../lib/santimpay.js');
const { parseQuestionsFromText } = await import('../lib/pdf-quiz.js');

test('Phase 6: rate limiter enforces limit and exposes retry-after', () => {
  resetRateLimits();
  const r1 = rateLimit({ key: 'verify:1.2.3.4', limit: 2, windowMs: 60_000 });
  const r2 = rateLimit({ key: 'verify:1.2.3.4', limit: 2, windowMs: 60_000 });
  const r3 = rateLimit({ key: 'verify:1.2.3.4', limit: 2, windowMs: 60_000 });
  assert.equal(r1.allowed, true);
  assert.equal(r1.remaining, 1);
  assert.equal(r2.allowed, true);
  assert.equal(r2.remaining, 0);
  assert.equal(r3.allowed, false);
  assert.ok(r3.retryAfter >= 1);
});

test('Phase 3: signed media URLs validate owner, file, and expiration', () => {
  const signed = signMediaUrl({
    fileName: 'lecture-1.mp4',
    userId: 'user-a',
    lessonId: 'lesson-1',
    ttlSeconds: 60,
  });
  const ok = verifyMediaToken({
    fileName: 'lecture-1.mp4',
    userId: 'user-a',
    lessonId: 'lesson-1',
    exp: signed.exp,
    token: signed.token,
  });
  assert.equal(ok.valid, true);

  // IDOR check: different user cannot reuse token
  const wrongUser = verifyMediaToken({
    fileName: 'lecture-1.mp4',
    userId: 'user-b',
    lessonId: 'lesson-1',
    exp: signed.exp,
    token: signed.token,
  });
  assert.equal(wrongUser.valid, false);
  assert.equal(wrongUser.reason, 'invalid_signature');

  // Expired token rejected
  const expired = verifyMediaToken({
    fileName: 'lecture-1.mp4',
    userId: 'user-a',
    lessonId: 'lesson-1',
    exp: Math.floor(Date.now() / 1000) - 10,
    token: signed.token,
  });
  assert.equal(expired.valid, false);
  assert.equal(expired.reason, 'expired');
});

test('Phase 4: exam question sanitization strips answer and correctAnswer', () => {
  const raw = {
    id: 'q1',
    scope: 'c0:1',
    text: 'What is double-entry accounting?',
    options: ['Option A', 'Option B', 'Option C'],
    answer: 1,
    correctAnswer: 1,
  };
  const safe = sanitizeQuestionForClient(raw);
  assert.equal(safe.id, 'q1');
  assert.equal('answer' in safe, false);
  assert.equal('correctAnswer' in safe, false);
  assert.deepEqual(safe.options, ['Option A', 'Option B', 'Option C']);
});

test('Phase 4: weighted grading engine computes 20/20/20/40 correctly', () => {
  assert.equal(computeWeightedTotal({ 1: 100, 2: 100, 3: 100, 4: 100 }), 100);
  assert.equal(computeWeightedTotal({ 1: 50, 2: 50, 3: 50, 4: 50 }), 50);
  assert.equal(computeWeightedTotal({ 1: 80, 2: 70, 3: 90, 4: 60 }), 72);
  assert.equal(computeWeightedTotal({ 1: 100 }), 20);
  assert.equal(computeWeightedTotal({ 4: 100 }), 40);
});

test('Phase 4: server-side exam timer rejects late submissions beyond grace window', () => {
  const now = Date.now();
  assert.equal(isAttemptExpired({ expiresAt: now + 5000 }, now), false);
  assert.equal(isAttemptExpired({ expiresAt: now - 10_000 }, now), false); // within 15s grace
  assert.equal(isAttemptExpired({ expiresAt: now - 20_000 }, now), true); // timer bypass rejected
});

test('Phase 6: payment webhook HMAC signature verification rejects tampering', () => {
  const body = JSON.stringify({ eventId: 'evt_1', enrollmentId: 'enr_1', status: 'paid' });
  const sig = signWebhookPayload(body);
  assert.equal(verifyWebhookSignature(body, sig), true);
  assert.equal(verifyWebhookSignature(body + ' ', sig), false);
  assert.equal(verifyWebhookSignature(body, 'deadbeef'), false);
});

test('SantimPay: ES256 Signed-Token verification enforces signature and merchantId', () => {
  const { publicKey, privateKey } = generateKeyPairSync('ec', {
    namedCurve: 'P-256',
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  const merchantId = 'b59f5800-00c5-4139-8174-f0ae18af82cc';
  const token = signES256Jwt(
    {
      merId: merchantId,
      thirdPartyId: 'SP-123',
      Status: 'COMPLETED',
      amount: 1500,
      exp: Math.floor(Date.now() / 1000) + 300,
    },
    privateKey
  );

  const claims = verifySantimPayWebhook(token, {
    publicKeyPem: publicKey,
    expectedMerchantId: merchantId,
  });
  assert.equal(claims.Status, 'COMPLETED');
  assert.equal(claims.merId, merchantId);

  assert.throws(() =>
    verifySantimPayWebhook(token, {
      publicKeyPem: publicKey,
      expectedMerchantId: 'wrong-merchant-id',
    })
  );
  assert.throws(() =>
    verifySantimPayWebhook(token + 'x', {
      publicKeyPem: publicKey,
      expectedMerchantId: merchantId,
    })
  );
});

test('PDF Quiz Parser: extracts numbered MCQs with inline answers and trailing Answer Key', () => {
  const sample = `
1. What is double-entry accounting?
A. Recording each transaction once
B. Recording debits and credits for every transaction
C. Ignoring liabilities
Answer: B

2. Which exam carries 40% weight in Universal LMS?
A. Test 1
B. Test 2
C. Final Exam

Answer Key
2. C
`;
  const parsed = parseQuestionsFromText(sample);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].answer, 1);
  assert.equal(parsed[0].options.length, 3);
  assert.equal(parsed[1].answer, 2);
  assert.equal(parsed[1].options[2], 'Final Exam');
});
