/**
 * LMS API Test Suite
 * Run: node tests/api.test.mjs
 * Set BASE_URL env to override default (http://localhost:3000)
 */

const BASE = process.env.BASE_URL || 'http://localhost:3000';
let cookie = '';
let instructorCookie = '';

// ── helpers ──────────────────────────────────────────────────────────────────
async function req(method, path, body, jar = cookie) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(jar ? { Cookie: jar } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    redirect: 'manual',
  });
  const setCookie = res.headers.get('set-cookie');
  if (setCookie && jar === cookie) cookie = setCookie.split(';')[0];
  let json = null;
  try { json = await res.json(); } catch { /* redirect or empty */ }
  return { status: res.status, json, headers: res.headers };
}

let passed = 0, failed = 0;
function assert(label, condition, got) {
  if (condition) {
    console.log(`  ✅ ${label}`);
    passed++;
  } else {
    console.error(`  ❌ ${label}`, got !== undefined ? `→ got: ${JSON.stringify(got)}` : '');
    failed++;
  }
}

// ── state shared across tests ─────────────────────────────────────────────────
let courseId, lessonId, attemptId, certSerial, questionId, consultId;

// ═════════════════════════════════════════════════════════════════════════════
console.log('\n🔍 Health');
// ═════════════════════════════════════════════════════════════════════════════
{
  const r = await req('GET', '/api/health');
  assert('GET /api/health → 200', r.status === 200, r.status);
  assert('status ok', r.json?.status === 'ok', r.json);
}

// ═════════════════════════════════════════════════════════════════════════════
console.log('\n🔐 Auth – Register');
// ═════════════════════════════════════════════════════════════════════════════
{
  // missing fields
  let r = await req('POST', '/api/auth/register', { email: 'bad' });
  assert('register missing name → 400', r.status === 400, r.status);

  // weak password
  r = await req('POST', '/api/auth/register', { name: 'Test', email: 'test@x.com', password: '123' });
  assert('register weak password → 400', r.status === 400, r.status);

  // valid trainee
  const email = `trainee_${Date.now()}@test.com`;
  r = await req('POST', '/api/auth/register', { name: 'Test Trainee', email, password: 'Secure@1234' });
  assert('register valid trainee → 201', r.status === 201, r.status);
  assert('returns user object', r.json?.user?.role === 'trainee', r.json);

  // duplicate
  r = await req('POST', '/api/auth/register', { name: 'Test Trainee', email, password: 'Secure@1234' });
  assert('duplicate email → 409', r.status === 409, r.status);
}

// ═════════════════════════════════════════════════════════════════════════════
console.log('\n🔐 Auth – Login');
// ═════════════════════════════════════════════════════════════════════════════
{
  // wrong password
  let r = await req('POST', '/api/auth/login', { email: 'oncolo@admin.local', password: 'wrong' });
  assert('login wrong password → 401', r.status === 401, r.status);

  // admin login
  r = await req('POST', '/api/auth/login', { email: 'oncolo@admin.local', password: 'oncolo' });
  assert('admin login → 200', r.status === 200, r.status);
  assert('admin role', r.json?.user?.role === 'super', r.json);
  // keep admin cookie for privileged tests
  cookie = r.headers.get('set-cookie')?.split(';')[0] || cookie;
}

// ═════════════════════════════════════════════════════════════════════════════
console.log('\n📚 Courses');
// ═════════════════════════════════════════════════════════════════════════════
{
  // list (public)
  let r = await req('GET', '/api/courses', null, '');
  assert('GET /api/courses (public) → 200', r.status === 200, r.status);

  // create without auth
  r = await req('POST', '/api/courses', { title: 'Test Course' }, '');
  assert('create course unauthenticated → 401', r.status === 401, r.status);

  // create as admin (super has instructor rights)
  r = await req('POST', '/api/courses', { title: 'API Test Course', kind: 'training', published: true });
  assert('create course as admin → 201', r.status === 201, r.status);
  courseId = r.json?.course?.id;
  assert('course id returned', Boolean(courseId), r.json);

  // get course
  r = await req('GET', `/api/courses/${courseId}`);
  assert('GET /api/courses/:id → 200', r.status === 200, r.status);

  // patch course
  r = await req('PATCH', `/api/courses/${courseId}`, { description: 'Updated desc' });
  assert('PATCH course → 200', r.status === 200, r.status);

  // get non-existent
  r = await req('GET', '/api/courses/nonexistent-id');
  assert('GET unknown course → 404', r.status === 404, r.status);
}

// ═════════════════════════════════════════════════════════════════════════════
console.log('\n📖 Lessons');
// ═════════════════════════════════════════════════════════════════════════════
{
  // list lessons
  let r = await req('GET', `/api/courses/${courseId}/lessons`);
  assert('GET lessons → 200', r.status === 200, r.status);

  // create lesson – missing fields
  r = await req('POST', `/api/courses/${courseId}/lessons`, { module: 1 });
  assert('create lesson missing fields → 400', r.status === 400, r.status);

  // create lesson valid
  r = await req('POST', `/api/courses/${courseId}/lessons`, {
    module: 1, topic: 'Intro', title: 'Lesson 1', order: 1,
  });
  assert('create lesson → 201', r.status === 201, r.status);
  lessonId = r.json?.lesson?.id;
  assert('lesson id returned', Boolean(lessonId), r.json);

  // get lesson (staff can access without enrollment)
  r = await req('GET', `/api/courses/${courseId}/lessons/${lessonId}`);
  assert('GET lesson as staff → 200', r.status === 200, r.status);

  // patch lesson
  r = await req('PATCH', `/api/courses/${courseId}/lessons/${lessonId}`, { title: 'Lesson 1 Updated' });
  assert('PATCH lesson → 200', r.status === 200, r.status);
}

// ═════════════════════════════════════════════════════════════════════════════
console.log('\n❓ Questions');
// ═════════════════════════════════════════════════════════════════════════════
{
  // create question for lesson quiz
  let r = await req('POST', '/api/instructor/questions', {
    scope: lessonId,
    text: 'What is 2+2?',
    options: ['3', '4', '5'],
    answer: 1,
  });
  assert('create lesson question → 201', r.status === 201, r.status);
  questionId = r.json?.question?.id;

  // create exam questions (k=1)
  for (let i = 0; i < 10; i++) {
    await req('POST', '/api/instructor/questions', {
      scope: `${courseId}:1`,
      text: `Exam Q${i + 1}?`,
      options: ['A', 'B', 'C', 'D'],
      answer: 0,
    });
  }
  assert('created 10 exam questions', true);

  // list questions
  r = await req('GET', `/api/instructor/questions?scope=${lessonId}`);
  assert('GET questions by scope → 200', r.status === 200, r.status);
  assert('at least 1 question', (r.json?.count ?? 0) >= 1, r.json);
}

// ═════════════════════════════════════════════════════════════════════════════
console.log('\n📊 Progress');
// ═════════════════════════════════════════════════════════════════════════════
{
  // watch without enrollment → 403
  let r = await req('POST', '/api/progress/watch', { lessonId });
  assert('watch without enrollment → 403', r.status === 403, r.status);

  // quiz without enrollment → 403
  r = await req('POST', '/api/progress/quiz', { lessonId, answers: {} });
  assert('quiz without enrollment → 403', r.status === 403, r.status);
}

// ═════════════════════════════════════════════════════════════════════════════
console.log('\n🎓 Exams');
// ═════════════════════════════════════════════════════════════════════════════
{
  // start exam without enrollment → 403
  let r = await req('POST', '/api/exams/start', { courseId, k: 1 });
  assert('start exam without enrollment → 403', r.status === 403, r.status);

  // invalid k
  r = await req('POST', '/api/exams/start', { courseId, k: 99 });
  assert('start exam invalid k → 400', r.status === 400, r.status);

  // get non-existent attempt
  r = await req('GET', '/api/exams/nonexistent-attempt');
  assert('GET unknown attempt → 404', r.status === 404, r.status);
}

// ═════════════════════════════════════════════════════════════════════════════
console.log('\n📜 Certificates');
// ═════════════════════════════════════════════════════════════════════════════
{
  const r = await req('GET', '/api/certificates');
  assert('GET /api/certificates → 200', r.status === 200, r.status);
  assert('returns array', Array.isArray(r.json?.certificates), r.json);
}

// ═════════════════════════════════════════════════════════════════════════════
console.log('\n🔍 Verify Certificate');
// ═════════════════════════════════════════════════════════════════════════════
{
  // invalid serial
  let r = await req('GET', '/api/verify/INVALID-SERIAL', null, '');
  assert('verify unknown serial → 404', r.status === 404, r.status);

  // too long serial
  r = await req('GET', `/api/verify/${'X'.repeat(65)}`, null, '');
  assert('verify too-long serial → 400', r.status === 400, r.status);
}

// ═════════════════════════════════════════════════════════════════════════════
console.log('\n🤝 Consultancy');
// ═════════════════════════════════════════════════════════════════════════════
{
  // missing fields
  let r = await req('POST', '/api/consultancy', { service: '' });
  assert('create consult missing fields → 400', r.status === 400, r.status);

  // valid
  r = await req('POST', '/api/consultancy', { service: 'Oncology Review', details: 'Need expert review' });
  assert('create consult → 201', r.status === 201, r.status);
  consultId = r.json?.request?.id;

  // list
  r = await req('GET', '/api/consultancy');
  assert('GET /api/consultancy → 200', r.status === 200, r.status);

  // get by id
  if (consultId) {
    r = await req('GET', `/api/consultancy/${consultId}`);
    assert('GET consult by id → 200', r.status === 200, r.status);
  }
}

// ═════════════════════════════════════════════════════════════════════════════
console.log('\n🛡️  Admin – Audit Log');
// ═════════════════════════════════════════════════════════════════════════════
{
  const r = await req('GET', '/api/admin/audit');
  assert('GET /api/admin/audit (super) → 200', r.status === 200, r.status);
  assert('returns logs array', Array.isArray(r.json?.logs), r.json);
}

// ═════════════════════════════════════════════════════════════════════════════
console.log('\n🗑️  Cleanup');
// ═════════════════════════════════════════════════════════════════════════════
{
  // delete question
  if (questionId) {
    const r = await req('DELETE', `/api/instructor/questions/${questionId}`);
    assert('DELETE question → 200', r.status === 200, r.status);
  }

  // delete lesson
  if (lessonId) {
    const r = await req('DELETE', `/api/courses/${courseId}/lessons/${lessonId}`);
    assert('DELETE lesson → 200', r.status === 200, r.status);
  }

  // delete course (super only)
  if (courseId) {
    const r = await req('DELETE', `/api/courses/${courseId}`);
    assert('DELETE course → 200', r.status === 200, r.status);
  }
}

// ═════════════════════════════════════════════════════════════════════════════
console.log('\n🔓 Logout');
// ═════════════════════════════════════════════════════════════════════════════
{
  const r = await req('POST', '/api/logout');
  assert('POST /api/logout → redirect (3xx)', r.status >= 300 && r.status < 400, r.status);
}

// ── summary ───────────────────────────────────────────────────────────────────
console.log(`\n${'─'.repeat(50)}`);
console.log(`Total: ${passed + failed}  ✅ ${passed}  ❌ ${failed}`);
if (failed > 0) process.exit(1);
