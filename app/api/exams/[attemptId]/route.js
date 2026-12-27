import { get } from '@/lib/db';
import { apiUser } from '@/lib/auth';
import { EXAM, EXAM_DURATION_MS, WEIGHT } from '@/lib/course';
import { jsonResponse, sanitizeQuestionForClient } from '@/lib/security';

export async function GET(_req, { params }) {
  const u = await apiUser();
  if (!u) return jsonResponse({ error: 'Authentication required' }, 401);

  const { attemptId } = await params;
  const attempt = await get('attempt', attemptId);
  if (!attempt) return jsonResponse({ error: 'Attempt not found' }, 404);

  // Strict IDOR protection
  if (attempt.uid !== u.id && u.role !== 'super') {
    return jsonResponse({ error: 'Forbidden' }, 403);
  }

  const expiresAt = attempt.expiresAt ?? attempt.end;
  const startedAt = attempt.startedAt ?? expiresAt - EXAM_DURATION_MS[attempt.k];
  const questions =
    attempt.score == null
      ? (await Promise.all(attempt.ids.map((qid) => get('question', qid))))
          .filter(Boolean)
          .map(sanitizeQuestionForClient)
      : [];

  return jsonResponse({
    attempt: {
      id: attempt.id,
      courseId: attempt.course,
      k: attempt.k,
      name: EXAM[attempt.k],
      weight: WEIGHT[attempt.k],
      startedAt,
      expiresAt,
      submittedAt: attempt.submittedAt ?? null,
      remainingMs: attempt.score == null ? Math.max(0, expiresAt - Date.now()) : 0,
      score: attempt.score,
      timedOut: Boolean(attempt.timedOut),
    },
    questions,
  });
}
