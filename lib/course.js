import { all, get } from './db.js';

export const PASS = 60;
export const WEIGHT = { 1: 20, 2: 20, 3: 20, 4: 40 };
export const EXAM = { 1: 'Test 1', 2: 'Test 2', 3: 'Test 3', 4: 'Final Exam' };
export const EXAM_DURATION_MS = { 1: 30 * 6e4, 2: 30 * 6e4, 3: 30 * 6e4, 4: 60 * 6e4 };
export const EXAM_QUESTION_COUNT = { 1: 20, 2: 20, 3: 20, 4: 40 };
export const TIMER_GRACE_MS = 15_000;

export function computeWeightedTotal(best = {}) {
  const total = Object.entries(WEIGHT).reduce(
    (sum, [k, w]) => sum + ((best[k] ?? 0) * w) / 100,
    0
  );
  return Math.round(total);
}

export function isAttemptExpired(attempt, now = Date.now()) {
  const expiresAt = attempt?.expiresAt ?? attempt?.end ?? 0;
  return now > expiresAt + TIMER_GRACE_MS;
}

export async function lessons(c) {
  return (await all('lesson', { course: c })).sort(
    (a, b) => a.module - b.module || a.order - b.order
  );
}

export function computeCourseState({ ls = [], progress = [], attempts = [] }) {
  const sorted = [...ls].sort((a, b) => a.module - b.module || a.order - b.order);
  const done = new Set(progress.filter((p) => p.passed).map((p) => p.lesson));
  const watched = new Set(progress.filter((p) => p.watched).map((p) => p.lesson));
  let open = true;
  const list = sorted.map((l) => {
    const isWatched = watched.has(l.id);
    const isPassed = done.has(l.id);
    // lesson is done only if: has video → must watch first then pass quiz; no video → pass quiz
    const isDone = l.video ? (isWatched && isPassed) : isPassed;
    const x = { ...l, open, done: isDone, watched: isWatched };
    open = open && isDone;
    return x;
  });
  const best = {};
  attempts
    .filter((a) => a.score != null)
    .forEach((a) => {
      best[a.k] = Math.max(best[a.k] ?? 0, a.score);
    });
  const unlocked = (k) => {
    if (list.length === 0) return false;
    if (k === 4) return [1,2,3].every((i) => best[i] != null);
    const ml = list.filter((l) => l.module === k);
    return ml.length > 0 && ml.every((l) => l.done);
  };
  const total = computeWeightedTotal(best);
  const complete =
    list.length > 0 &&
    [1,2,3].every(k => list.filter(l => l.module===k).length > 0) &&
    list.every((l) => l.done) &&
    [1, 2, 3, 4].every((k) => best[k] != null) &&
    total >= PASS;
  return { list, best, unlocked, total, complete };
}

export async function state(uid, c) {
  const [progress, attempts, ls] = await Promise.all([
    all('progress', { uid, course: c }),
    all('attempt', { uid, course: c }),
    lessons(c),
  ]);
  return computeCourseState({ ls, progress, attempts });
}

export async function enrolled(uid, c) {
  const e=(await get('enroll',uid+':'+c))||(await get('enroll',uid+c));
  return e?.status==='approved';
}
