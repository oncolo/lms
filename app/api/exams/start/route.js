import { randomInt } from 'node:crypto';
import { all, get, put } from '@/lib/db';
import { apiUser } from '@/lib/auth';
import {
  enrolled,
  state,
  EXAM,
  EXAM_DURATION_MS,
  EXAM_QUESTION_COUNT,
  WEIGHT,
} from '@/lib/course';
import { auditLog, getClientIp, jsonResponse, sanitizeQuestionForClient } from '@/lib/security';

function cryptoShuffle(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export async function POST(req) {
  const u = await apiUser();
  if (!u) return jsonResponse({ error: 'Authentication required' }, 401);

  const body = await req.json().catch(() => null);
  const courseId = String(body?.courseId ?? '').trim();
  const k = Number(body?.k);
  if (!courseId || ![1, 2, 3, 4].includes(k)) {
    return jsonResponse({ error: 'Valid courseId and exam index k (1-4) are required' }, 400);
  }

  if (!(await enrolled(u.id, courseId))) {
    return jsonResponse({ error: 'Enrollment not approved for this course' }, 403);
  }

  const st = await state(u.id, courseId);
  if (!st.unlocked(k)) {
    return jsonResponse(
      { error: `Exam locked: prerequisite modules/tests for ${EXAM[k]} are not complete` },
      403
    );
  }

  const now = Date.now();
  let attempt = (await all('attempt', { uid: u.id, course: courseId, k })).find(
    (x) => x.score == null && (x.expiresAt ?? x.end ?? 0) > now
  );

  if (!attempt) {
    const bank = await all('question', { scope: `${courseId}:${k}` });
    if (!bank.length) {
      return jsonResponse({ error: `No questions configured for ${EXAM[k]}` }, 400);
    }
    const selected = cryptoShuffle(bank).slice(0, EXAM_QUESTION_COUNT[k]);
    const expiresAt = now + EXAM_DURATION_MS[k];
    attempt = await put('attempt', {
      uid: u.id,
      course: courseId,
      k,
      ids: selected.map((q) => q.id),
      startedAt: now,
      expiresAt,
      end: expiresAt,
      submittedAt: null,
      score: null,
    });

    await auditLog({
      action: 'exam.start',
      actorId: u.id,
      actorRole: u.role,
      targetType: 'attempt',
      targetId: attempt.id,
      ip: getClientIp(req),
      meta: { courseId, k, questionCount: selected.length },
    });
  }

  const questions = (await Promise.all(attempt.ids.map((qid) => get('question', qid))))
    .filter(Boolean)
    .map(sanitizeQuestionForClient);

  return jsonResponse({
    attempt: {
      id: attempt.id,
      courseId: attempt.course,
      k: attempt.k,
      name: EXAM[attempt.k],
      weight: WEIGHT[attempt.k],
      startedAt: attempt.startedAt ?? attempt.end - EXAM_DURATION_MS[attempt.k],
      expiresAt: attempt.expiresAt ?? attempt.end,
      remainingMs: Math.max(0, (attempt.expiresAt ?? attempt.end) - Date.now()),
    },
    questions,
  });
}
