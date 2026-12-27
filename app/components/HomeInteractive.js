'use client';

import { useState } from 'react';
import Link from 'next/link';

const TESTIMONIALS = [
  {
    quote:
      'Universal’s structured video lessons and topic-by-topic mastery checks allowed our finance team in Addis Ababa to complete EMI-partnered accounting training at their own pace without pausing office operations.',
    name: 'Corporate HR & Capacity Building Lead',
    role: 'Partner Organization (168+ Advised)',
    initials: 'UT',
  },
  {
    quote:
      'The sequential progression from sub-topic videos to weighted exams (Test 1, 2, 3 at 20% each and Final Exam at 40%) ensures genuine competency before issuing the QR-verified certificate.',
    name: 'Data & Statistical Analytics Trainee',
    role: 'Universal Alumni Network (1,845+ Trained)',
    initials: 'DA',
  },
  {
    quote:
      'From online consultancy requests and corporate document uploads to receiving structured strategic deliverables, Universal bridges digital convenience with PhD- and Master’s-level expertise.',
    name: 'Enterprise Management Client',
    role: 'Public & Private Sector Advisory',
    initials: 'EM',
  },
];

const FAQS = [
  {
    q: 'How do I enroll and activate course access?',
    a: 'Create an individual or corporate account, choose your desired training or consultancy course, and submit an enrollment request. Once our administrative team verifies and approves your enrollment, your course unlocks automatically with email/SMS notification.',
  },
  {
    q: 'How does the self-paced video and assessment progression work?',
    a: 'Each course is structured into Modules, Topics, and Sub-Topics. You must watch the instructional video and pass the mandatory topic/sub-topic mastery check before unlocking the next lesson.',
  },
  {
    q: 'How is my final grade calculated?',
    a: 'Cumulative grades follow Universal’s institutional rubric: Test 1 (20%) + Test 2 (20%) + Test 3 (20%) + Final Exam (40%) = 100%.',
  },
  {
    q: 'How can employers verify Universal digital certificates?',
    a: 'Upon passing all required modules and weighted exams, the system issues a branded PDF certificate (reflecting EMI accreditation where applicable) with a unique serial number and scannable QR code verified at /verify.',
  },
];

export function TestimonialAndFaq() {
  const [idx, setIdx] = useState(0);
  const [openFaq, setOpenFaq] = useState(0);
  const active = TESTIMONIALS[idx];

  return (
    <div className="bottom-3col">
      {/* Column 1: Testimonials (matching photo left col) */}
      <div>
        <div className="section-head-row" style={{ marginBottom: 18 }}>
          <h3 className="section-title" style={{ fontSize: '1.35rem', margin: 0 }}>
            Partner &amp; Learner Voices
          </h3>
        </div>
        <div className="quote-card">
          <div
            className="quote-content"
            key={idx}
            id="testimonial-panel"
            aria-live="polite"
          >
            <div className="quote-mark" aria-hidden="true">“</div>
            <p className="quote-text">{active.quote}</p>
            <div className="quote-author">
              <div className="quote-avatar">{active.initials}</div>
              <div>
                <strong style={{ display: 'block', fontSize: 13.5, color: 'var(--navy)' }}>
                  {active.name}
                </strong>
                <span style={{ fontSize: 12, color: 'var(--muted)' }}>{active.role}</span>
              </div>
            </div>
          </div>
          <div className="quote-controls">
            <button
              type="button"
              className="quote-arrow"
              aria-label="Previous testimonial"
              onClick={() => setIdx((idx - 1 + TESTIMONIALS.length) % TESTIMONIALS.length)}
              suppressHydrationWarning
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="m15 18-6-6 6-6" />
              </svg>
            </button>
            <div className="quote-dots" role="group" aria-label="Choose testimonial">
              {TESTIMONIALS.map((t, i) => (
                <button
                  key={t.name}
                  id={`testimonial-choice-${i}`}
                  type="button"
                  aria-label={`Show testimonial ${i + 1}`}
                  aria-pressed={i === idx}
                  aria-controls="testimonial-panel"
                  className={`quote-dot ${i === idx ? 'active' : ''}`}
                  onClick={() => setIdx(i)}
                  suppressHydrationWarning
                />
              ))}
            </div>
            <button
              type="button"
              className="quote-arrow"
              aria-label="Next testimonial"
              onClick={() => setIdx((idx + 1) % TESTIMONIALS.length)}
              suppressHydrationWarning
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="m9 18 6-6-6-6" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Column 2: Core Service Pillars (matching photo middle 3-card strip) */}
      <div id="pillars">
        <div className="section-head-row" style={{ marginBottom: 18 }}>
          <h3 className="section-title" style={{ fontSize: '1.35rem', margin: 0 }}>
            Core Service Pillars
          </h3>
          <Link href="/consult" className="view-all-link">Explore Portal →</Link>
        </div>
        <div className="pillars-mini-grid">
          <article className="pillar-mini-card">
            <div className="pillar-mini-thumb">
              <img src="/images/course-1.jpg" alt="Short-term professional training" />
            </div>
            <div className="pillar-mini-body">
              <span className="pillar-tag">Pillar 01</span>
              <h4>Short-Term EMI Training</h4>
              <p>Accounting, Data Analytics, Project Mgmt, ICT &amp; Leadership.</p>
            </div>
          </article>
          <article className="pillar-mini-card">
            <div className="pillar-mini-thumb">
              <img src="/images/course-3.jpg" alt="Business consultancy and advisory" />
            </div>
            <div className="pillar-mini-body">
              <span className="pillar-tag">Pillar 02</span>
              <h4>Business Consultancy</h4>
              <p>Org design, strategic plans, HR &amp; bankable proposals.</p>
            </div>
          </article>
          <article className="pillar-mini-card">
            <div className="pillar-mini-thumb">
              <img src="/images/course-4.jpg" alt="Digital transformation and global partnerships" />
            </div>
            <div className="pillar-mini-body">
              <span className="pillar-tag">Pillars 03–04</span>
              <h4>ERP, Media &amp; UK Pathways</h4>
              <p>Enterprise systems, Unicaf, UEL, UoS &amp; UC Riverside.</p>
            </div>
          </article>
        </div>
      </div>

      {/* Column 3: FAQ Accordion (matching photo right col) */}
      <div id="faq">
        <div className="section-head-row" style={{ marginBottom: 18 }}>
          <h3 className="section-title" style={{ fontSize: '1.35rem', margin: 0 }}>
            Frequently Asked Questions
          </h3>
        </div>
        <div className="faq-list">
          {FAQS.map((item, i) => {
            const isOpen = openFaq === i;
            return (
              <div className="faq-item" key={item.q}>
                <button
                  type="button"
                  className="faq-btn"
                  aria-expanded={isOpen}
                  aria-controls={`faq-answer-${i}`}
                  id={`faq-question-${i}`}
                  onClick={() => setOpenFaq(isOpen ? -1 : i)}
                  suppressHydrationWarning
                >
                  <span>{item.q}</span>
                  <span className="faq-toggle" aria-hidden="true">
                    {isOpen ? '−' : '+'}
                  </span>
                </button>
                <div
                  className={`faq-answer-panel ${isOpen ? 'open' : ''}`}
                  id={`faq-answer-${i}`}
                  role="region"
                  aria-labelledby={`faq-question-${i}`}
                  aria-hidden={!isOpen}
                >
                  <p className="faq-answer">{item.a}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
