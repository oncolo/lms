import { randomBytes } from 'node:crypto';
import { get, put } from '@/lib/db';
import { apiUser } from '@/lib/auth';
import { isAttemptExpired, state, EXAM, WEIGHT } from '@/lib/course';
import { auditLog, getClientIp, jsonResponse } from '@/lib/security';

export async function POST(req, { params }) {
  const u = await apiUser();
  if (!u) return jsonResponse({ error: 'Authentication required' }, 401);

  const { attemptId } = await params;
  const attempt = await get('attempt', attemptId);
  if (!attempt) return jsonResponse({ error: 'Attempt not found' }, 404);

  // IDOR check
  if (attempt.uid !== u.id) {
    await auditLog({
      action: 'exam.submit_forbidden',
      actorId: u.id,
      actorRole: u.role,
      targetType: 'attempt',
      targetId: attemptId,
      ip: getClientIp(req),
      status: 'denied',
    });
    return jsonResponse({ error: 'Forbidden' }, 403);
  }

  // Prevent replay / double submission
  if (attempt.score != null) {
    return jsonResponse({ error: 'Attempt has already been submitted', score: attempt.score }, 409);
  }

  const body = await req.json().catch(() => ({}));
  const answers = body?.answers && typeof body.answers === 'object' ? body.answers : {};
  const now = Date.now();
  const timedOut = isAttemptExpired(attempt, now);

  let score = 0;
  let correct = 0;
  if (!timedOut) {
    const questions = await Promise.all(attempt.ids.map((id) => get('question', id)));
    correct = attempt.ids.filter(
      (id, idx) => String(answers[id] ?? '') === String(questions[idx]?.answer)
    ).length;
    score = attempt.ids.length ? Math.round((100 * correct) / attempt.ids.length) : 0;
  }

  const saved = await put('attempt', {
    ...attempt,
    score,
    correct,
    timedOut,
    submittedAt: now,
  });

  const st = await state(u.id, attempt.course);
  let certificate = null;
  if (st.complete) {
    const cid = u.id + ':' + attempt.course;
    certificate = await get('cert', cid) || await get('cert', u.id + attempt.course);
    if (!certificate) {
      certificate = await put('cert', {
        id: cid,
        serial: 'UNV-' + new Date().getFullYear() + '-' + randomBytes(5).toString('hex').toUpperCase(),
        uid: u.id,
        course: attempt.course,
        date: new Date().toISOString().slice(0, 10),
        score: st.total,
      });
    }
  }

  await auditLog({
    action: 'exam.submit',
    actorId: u.id,
    actorRole: u.role,
    targetType: 'attempt',
    targetId: attemptId,
    ip: getClientIp(req),
    meta: { courseId: attempt.course, k: attempt.k, score, timedOut, weightedTotal: st.total },
  });

  return jsonResponse({
    attempt: {
      id: saved.id,
      name: EXAM[saved.k],
      weight: WEIGHT[saved.k],
      score,
      correct,
      totalQuestions: attempt.ids.length,
      timedOut,
      submittedAt: now,
    },
    grading: {
      best: st.best,
      weightedTotal: st.total,
      formula: 'Test 1 (20%) + Test 2 (20%) + Test 3 (20%) + Final Exam (40%) = 100%',
      complete: st.complete,
    },
    certificate,
  });
}
