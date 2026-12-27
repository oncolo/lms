import { all, put } from '../lib/db.js';

const COURSES = [
  { id: 'c0', title: 'Accounting', kind: 'training', emi: true },
  { id: 'c1', title: 'Data Analytics', kind: 'training', emi: true },
  { id: 'c2', title: 'Project Management', kind: 'training', emi: true },
  { id: 'c3', title: 'Leadership', kind: 'training', emi: true },
  { id: 'c4', title: 'Business Consultancy', kind: 'consultancy', emi: false },
];

const MODULE_TEMPLATES = [
  { module: 1, topic: 'Topic 1', titleSuffix: 'Foundations & Core Principles', order: 1 },
  { module: 2, topic: 'Topic 3', titleSuffix: 'Intermediate Tools & Analysis', order: 1 },
  { module: 3, topic: 'Topic 5', titleSuffix: 'Applied Strategy & Case Practice', order: 1 },
];

async function run() {
  let courseCount = 0;
  let lessonCount = 0;
  let questionCount = 0;

  for (const meta of COURSES) {
    const existing = (await all('course', { id: meta.id }))[0];
    await put('course', {
      ...existing,
      ...meta,
      published: true,
      description:
        existing?.description ||
        `Self-paced ${meta.title} program with structured modules, mastery quizzes, weighted exams (20/20/20/40), and QR-verified digital certification.`,
    });
    courseCount += 1;

    for (const tpl of MODULE_TEMPLATES) {
      const lessonId = `${meta.id}-m${tpl.module}-l1`;
      await put('lesson', {
        id: lessonId,
        course: meta.id,
        module: tpl.module,
        topic: tpl.topic,
        subTopic: `Sub-Topic ${tpl.module}.1`,
        title: `${meta.title}: ${tpl.titleSuffix}`,
        order: tpl.order,
        video: '',
        material: '',
      });
      lessonCount += 1;

      await put('question', {
        id: `${lessonId}-q1`,
        scope: lessonId,
        text: `Which principle is essential when mastering ${meta.title} (${tpl.topic})?`,
        options: [
          'Systematic evidence-based practice and review',
          'Skipping prerequisite checks',
          'Ignoring institutional standards',
          'Relying on guesswork only',
        ],
        answer: 0,
      });
      await put('question', {
        id: `${lessonId}-q2`,
        scope: lessonId,
        text: `What unlocks the next lesson in Universal LMS after completing ${tpl.topic}?`,
        options: [
          'Closing the browser tab',
          'Passing the mandatory mastery quiz (>= 60%)',
          'Sending an unverified screenshot',
          'Waiting 30 days',
        ],
        answer: 1,
      });
      questionCount += 2;
    }

    for (const [k, label] of [
      [1, 'Test 1 (Foundation)'],
      [2, 'Test 2 (Intermediate)'],
      [3, 'Test 3 (Applied)'],
      [4, 'Final Exam (Comprehensive)'],
    ]) {
      for (let i = 1; i <= 4; i += 1) {
        await put('question', {
          id: `${meta.id}-e${k}-q${i}`,
          scope: `${meta.id}:${k}`,
          text: `[${meta.title} • ${label}] Sample assessment item #${i}: Which action aligns best with professional standards?`,
          options: [
            'Follow documented procedures and verify outcomes',
            'Bypass quality assurance steps',
            'Omit required documentation',
            'Delay stakeholder communication indefinitely',
          ],
          answer: 0,
        });
        questionCount += 1;
      }
    }
  }

  console.log(
    `Seed complete: ${courseCount} published courses, ${lessonCount} lessons, ${questionCount} questions.`
  );
}

run().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
