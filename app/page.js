import Link from 'next/link';
import { all } from '@/lib/db';
import { user } from '@/lib/auth';
import { enroll } from './actions';
import { TestimonialAndFaq } from './components/HomeInteractive';
import HeroBackground from './components/HeroBackground';

// Remove force-dynamic — allow Next.js to cache this page
export const revalidate = 60; // re-fetch every 60s

const COURSE_THUMBS = [
  '/images/course-1.jpg',
  '/images/course-2.jpg',
  '/images/course-3.jpg',
  '/images/course-4.jpg',
];

const CATEGORIES = [
  { name: 'Accounting & Finance', sub: 'EMI-Partnered Training' },
  { name: 'Data & Statistical Analytics', sub: 'Quantitative Software' },
  { name: 'Project Management', sub: 'Supervisory & Planning' },
  { name: 'Leadership & Management', sub: 'Executive Capacity' },
  { name: 'Business Consultancy', sub: 'Strategy & HR Systems' },
  { name: 'ICT, Design & Video Media', sub: 'Digital & Creative Skills' },
];

const FACULTY_GROUPS = [
  { degree: '3 PhD Experts', name: 'Doctoral Faculty', field: 'Leadership, Finance, Marketing, Public Health & Industrial Mgmt' },
  { degree: "6 Master's", name: 'MBA & MSc Specialists', field: 'Economics, Statistics, Law, Engineering, ICT & Mathematics' },
  { degree: "7 Bachelor's", name: 'Applied Trainers', field: 'Accounting, Computer Science, Operations & Creative Media' },
  { degree: 'Global Partners', name: 'EMI & UK Pathways', field: 'Ethiopian Management Institute, Unicaf, UEL, UoS & UC Riverside' },
];

const WORKFLOW_STAGES = [
  {
    step: '01–02',
    label: 'STAGE',
    title: 'Online Registration & Payment',
    desc: 'Individual or corporate enrollment with Telebirr, CBE Birr, Chapa & bank receipt workflows.',
    img: '/images/course-1.jpg',
  },
  {
    step: '03–04',
    label: 'STAGE',
    title: 'Admin Approval & Video Curriculum',
    desc: 'One-click activation unlocks sequential Module → Topic → Sub-Topic HD videos & toolkits.',
    img: '/images/course-2.jpg',
  },
  {
    step: '05–06',
    label: 'STAGE',
    title: 'Weighted Exams & QR Certification',
    desc: 'Test 1 (20%), Test 2 (20%), Test 3 (20%), Final Exam (40%) & QR-verified PDF certificate.',
    img: '/images/course-3.jpg',
  },
];

export default async function Home({ searchParams }) {
  const { kind = '', s = '' } = await searchParams;
  const currentUser = await user();

  const [published, courses] = await Promise.all([all('course', { published: true }), all('course')]);
  const publishedCourses = published.filter(
    (c) => (!kind || c.kind === kind) && c.title.toLowerCase().includes(s.toLowerCase())
  );
  const allSeeded = courses.filter(
    (c) => (!kind || c.kind === kind) && c.title.toLowerCase().includes(s.toLowerCase())
  );
  const displayCourses = publishedCourses.length > 0 ? publishedCourses : allSeeded;
  const showingDraftCatalog = publishedCourses.length === 0 && allSeeded.length > 0;

  return (
    <main>
      {/* 1. HERO SECTION */}
      <section className="hero-section">
        <HeroBackground />
        <div className="container hero-grid">
          <div>
            <span className="hero-eyebrow">
              Universal Training &amp; Business Consultancy • Est. 2017
            </span>
            <h1 className="hero-title">
              Build Your Future With <span>Universal LMS</span>
            </h1>
            <p className="hero-amharic">
              በራስዎ ፍጥነት ይማሩ፣ የተረጋገጠ ሰርተፍኬት ያግኙ
            </p>
            <p className="hero-desc">
              Access automated, self-paced professional training and business consultancy online with minimum supervision—featuring structured topic-by-topic video lessons, continuous 20/20/20/40 assessments, and QR-verified digital certification.
            </p>
            <div className="hero-cta-row">
              <a href="#courses" className="btn btn-royal btn-lg">Explore Courses</a>
              <Link href={currentUser ? '/dashboard' : '/auth#register'} className="btn btn-outline btn-lg">
                {currentUser ? 'Go to My Learning' : 'Register & Enroll →'}
              </Link>
            </div>
            <div className="hero-trust-strip">
              <span className="hero-trust-item">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                EMI Partnership Certification
              </span>
              <span className="hero-trust-item">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                Individual &amp; Corporate Bundles
              </span>
              <span className="hero-trust-item">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                QR Employer Verification
              </span>
            </div>
          </div>

          <div className="hero-visual">
            <div className="float-stat float-stat-left">
              <div className="float-icon float-icon-blue" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
              </div>
              <div>
                <strong>1,845+</strong>
                <span>Trained Professionals</span>
              </div>
            </div>

            <div className="hero-blob">
              <img
                src="/images/hero.jpg"
                alt="Ethiopian professional learner with notebooks and tablet"
              />
            </div>

            <div className="float-stat float-stat-right">
              <div className="float-icon float-icon-orange" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                </svg>
              </div>
              <div>
                <strong>168+</strong>
                <span>Organizations Advised</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. FEATURED COURSES SECTION */}
      <section className="section" id="courses">
        <div className="container">
          <div className="section-head-center">
            <h2 className="section-title">Featured Training &amp; Consultancy Programs</h2>
            <p className="section-sub">
              Structured Modules → Topics → Sub-Topics with mandatory mastery gates and automated weighted grading (Test 1–3: 20% each, Final Exam: 40%).
            </p>
          </div>

          <form className="filter-bar" method="GET" action="/#courses">
            <input
              name="s"
              placeholder="Search programs (e.g., Accounting, Data Analytics, Leadership...)"
              defaultValue={s}
              aria-label="Search programs"
              suppressHydrationWarning
            />
            <select name="kind" defaultValue={kind} aria-label="Program category" suppressHydrationWarning>
              <option value="">All Program Types</option>
              <option value="training">Short-Term Professional Training</option>
              <option value="consultancy">Business Consultancy</option>
            </select>
            <button type="submit" className="btn btn-royal" suppressHydrationWarning>Search Programs</button>
          </form>

          {showingDraftCatalog && (
            <div className="alert alert-info" style={{ textAlign: 'center' }}>
              Showing Universal’s core curriculum catalog. Instructors can publish courses from the Teach portal to open live trainee enrollment.
            </div>
          )}

          <div className="courses-grid">
            {displayCourses.map((c, idx) => {
              const isTraining = c.kind === 'training';
              const thumb = COURSE_THUMBS[idx % COURSE_THUMBS.length];
              return (
                <article className="course-card" key={c.id}>
                  <div className="course-thumb">
                    <img src={thumb} alt={c.title} loading="lazy" />
                    <span className={`course-badge ${isTraining ? 'badge-blue' : 'badge-orange'}`}>
                      {isTraining ? 'Professional Training' : 'Consultancy'}
                    </span>
                  </div>
                  <div className="course-body">
                    <h3 className="course-title">{c.title}</h3>
                    <div className="course-meta">
                      <span>3 Modules • Topic Videos</span>
                      <span>20/20/20/40 Rubric</span>
                    </div>
                    <div className="course-footer">
                      <span className="course-tag-emi">
                        {c.emi ? 'EMI Accredited' : 'Universal Advisory'}
                      </span>
                      {c.published ? (
                        <form action={enroll} style={{ margin: 0 }}>
                          <input type="hidden" name="course" value={c.id} />
                          <button type="submit" className="btn btn-orange btn-sm" suppressHydrationWarning>
                            Request Enroll
                          </button>
                        </form>
                      ) : (
                        <Link href="/auth#register" className="btn btn-outline btn-sm">
                          Register
                        </Link>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {!displayCourses.length && (
            <div className="card" style={{ textAlign: 'center', maxWidth: 520, margin: '24px auto 0' }}>
              <p style={{ margin: 0, color: 'var(--muted)' }}>
                No programs matched your search. Clear filters to view all Universal courses.
              </p>
            </div>
          )}

          {/* Institutional Assessment Rubric Cards */}
          <div className="rubric-section" aria-label="Course assessment rubric">
            <div className="rubric-header">
              <div>
                <h3>Continuous Assessment &amp; Weighted Grading Structure</h3>
                <p>
                  Every topic and sub-topic video includes a mandatory mastery gate before unlocking weighted exams.
                </p>
              </div>
              <span className="rubric-gate-pill">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
                Topic Mastery Gate Required
              </span>
            </div>

            <div className="rubric-grid">
              <article className="rubric-card">
                <div className="rubric-top">
                  <span className="rubric-step">Assessment 01</span>
                  <span className="rubric-weight">20%</span>
                </div>
                <h4>Test 1 — Foundation</h4>
                <p className="rubric-scope">Covers Topics 1–2 &amp; all embedded sub-topic lessons.</p>
                <div className="rubric-meter" aria-hidden="true">
                  <div className="rubric-meter-fill" style={{ width: '20%' }} />
                </div>
                <div className="rubric-foot">⏱ Timed Online • Auto-Graded</div>
              </article>

              <article className="rubric-card">
                <div className="rubric-top">
                  <span className="rubric-step">Assessment 02</span>
                  <span className="rubric-weight">20%</span>
                </div>
                <h4>Test 2 — Intermediate</h4>
                <p className="rubric-scope">Covers Topics 3–4 &amp; practical module applications.</p>
                <div className="rubric-meter" aria-hidden="true">
                  <div className="rubric-meter-fill" style={{ width: '40%' }} />
                </div>
                <div className="rubric-foot">⏱ Timed Online • Instant Feedback</div>
              </article>

              <article className="rubric-card">
                <div className="rubric-top">
                  <span className="rubric-step">Assessment 03</span>
                  <span className="rubric-weight">20%</span>
                </div>
                <h4>Test 3 — Applied</h4>
                <p className="rubric-scope">Covers Topics 5–6 &amp; advanced case scenarios.</p>
                <div className="rubric-meter" aria-hidden="true">
                  <div className="rubric-meter-fill" style={{ width: '60%' }} />
                </div>
                <div className="rubric-foot">⏱ Timed Online • Randomized Bank</div>
              </article>

              <article className="rubric-card featured">
                <div className="rubric-top">
                  <span className="rubric-step">Final Milestone</span>
                  <span className="rubric-weight">40%</span>
                </div>
                <h4>Final Exam &amp; QR Certificate</h4>
                <p className="rubric-scope">
                  Comprehensive summative evaluation across all topics; unlocks verified PDF certificate.
                </p>
                <div className="rubric-meter" aria-hidden="true">
                  <div className="rubric-meter-fill" style={{ width: '100%' }} />
                </div>
                <div className="rubric-foot">🎓 EMI / Universal QR Verification</div>
              </article>
            </div>
          </div>

          <div style={{ textAlign: 'center', marginTop: 28 }}>
            <Link href={currentUser ? '/dashboard' : '/auth'} className="btn btn-royal">
              {currentUser ? 'Open My Learning Dashboard' : 'View All Programs & Enroll'}
            </Link>
          </div>
        </div>
      </section>

      {/* 3. COURSE CATEGORIES & WHY CHOOSE US */}
      <section className="section section-alt">
        <div className="container split-2col">
          <div>
            <div className="section-head-row">
              <h2 className="section-title" style={{ fontSize: '1.55rem', margin: 0 }}>
                Training Specializations
              </h2>
              <a href="#courses" className="view-all-link">View All</a>
            </div>
            <div className="cat-grid">
              {CATEGORIES.map((cat) => (
                <a href="#courses" className="cat-card" key={cat.name}>
                  <div className="cat-icon" aria-hidden="true">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                    </svg>
                  </div>
                  <div>
                    <strong>{cat.name}</strong>
                    <span>{cat.sub}</span>
                  </div>
                </a>
              ))}
            </div>
          </div>

          <div>
            <div className="section-head-row">
              <h2 className="section-title" style={{ fontSize: '1.55rem', margin: 0 }}>
                Why Choose Universal
              </h2>
            </div>
            <div className="why-layout">
              <div className="why-grid">
                <div className="why-item">
                  <div className="why-icon" aria-hidden="true">✓</div>
                  <div>
                    <h4>16 Academic &amp; Industry Experts</h4>
                    <p>3 PhD, 6 Master’s &amp; 7 Bachelor’s specialists across Ethiopian universities.</p>
                  </div>
                </div>
                <div className="why-item">
                  <div className="why-icon" aria-hidden="true">▶</div>
                  <div>
                    <h4>Self-Paced Video Mastery</h4>
                    <p>HD studio videos for every topic and sub-topic with downloadable slides &amp; toolkits.</p>
                  </div>
                </div>
                <div className="why-item">
                  <div className="why-icon" aria-hidden="true">★</div>
                  <div>
                    <h4>EMI &amp; Global Accreditation</h4>
                    <p>Ethiopian Management Institute partnership plus Unicaf, UEL, UoS &amp; UC Riverside links.</p>
                  </div>
                </div>
                <div className="why-item">
                  <div className="why-icon" aria-hidden="true">⛨</div>
                  <div>
                    <h4>QR-Verified Certificates</h4>
                    <p>Instant branded PDF certificates with unique serial numbers for employer verification.</p>
                  </div>
                </div>
              </div>

              <div className="why-portrait-wrap">
                <img src="/images/why-us.jpg" alt="Universal faculty specialist with digital tablet" />
                <div className="why-exp-badge">
                  <strong>Est. 2017</strong>
                  <span>Addis Ababa</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. ROYAL BLUE IMPACT STATS BANNER */}
      <section className="section" style={{ paddingTop: 44, paddingBottom: 44 }}>
        <div className="container">
          <div className="stats-banner">
            <div className="stat-block">
              <div className="stat-icon" aria-hidden="true">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                </svg>
              </div>
              <div>
                <strong>1,845+</strong>
                <span>Professionals Trained</span>
              </div>
            </div>
            <div className="stat-block">
              <div className="stat-icon" aria-hidden="true">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
                  <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
                </svg>
              </div>
              <div>
                <strong>168+</strong>
                <span>Organizations Advised</span>
              </div>
            </div>
            <div className="stat-block">
              <div className="stat-icon" aria-hidden="true">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                  <path d="M6 12v5c3 3 9 3 12 0v-5" />
                </svg>
              </div>
              <div>
                <strong>16</strong>
                <span>PhD, Master’s &amp; BA Staff</span>
              </div>
            </div>
            <div className="stat-block">
              <div className="stat-icon" aria-hidden="true">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="8" r="7" />
                  <polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88" />
                </svg>
              </div>
              <div>
                <strong>6 Stages</strong>
                <span>End-to-End LMS Automation</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. FACULTY TEAM & 6-STAGE AUTOMATED WORKFLOW */}
      <section className="section" style={{ paddingTop: 24 }}>
        <div className="container faculty-workflow-grid">
          <div>
            <div className="section-head-row">
              <h2 className="section-title" style={{ fontSize: '1.55rem', margin: 0 }}>
                Multidisciplinary Academic Team
              </h2>
              <Link href="/consult" className="view-all-link">Request Advisory</Link>
            </div>
            <div className="faculty-grid">
              {FACULTY_GROUPS.map((f) => (
                <div className="faculty-card" key={f.name}>
                  <div className="faculty-avatar">
                    <svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                      <circle cx="12" cy="7" r="4" />
                    </svg>
                    <span className="faculty-degree-pill">{f.degree}</span>
                  </div>
                  <h4>{f.name}</h4>
                  <p>{f.field}</p>
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="section-head-row">
              <h2 className="section-title" style={{ fontSize: '1.55rem', margin: 0 }}>
                Automated Learning Workflow
              </h2>
              <Link href="/verify" className="view-all-link">Verify Certificate</Link>
            </div>
            <div className="workflow-list">
              {WORKFLOW_STAGES.map((w) => (
                <div className="workflow-row" key={w.step}>
                  <div className="workflow-badge">
                    <span>{w.label}</span>
                    <strong>{w.step}</strong>
                  </div>
                  <div className="workflow-info">
                    <h4>{w.title}</h4>
                    <p>{w.desc}</p>
                  </div>
                  <div className="workflow-thumb">
                    <img src={w.img} alt={w.title} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 6. TESTIMONIALS, SERVICE PILLARS & FAQ */}
      <section className="section section-alt">
        <div className="container">
          <TestimonialAndFaq />
        </div>
      </section>

      {/* 7. CTA BANNER & ADDIS ABABA CENTERS CONTACT STRIP */}
      <section className="section">
        <div className="container">
          <div className="cta-banner">
            <div style={{ maxWidth: 520 }}>
              <h3>Start Your Training or Corporate Consultancy</h3>
              <p>
                Register an individual or corporate account, or verify any issued certificate serial number online.
              </p>
            </div>
            <form action="/verify" method="GET" className="cta-form">
              <input
                name="serial"
                placeholder="Enter certificate serial (e.g. UNV-2026-...)"
                aria-label="Certificate serial number"
                suppressHydrationWarning
              />
              <button type="submit" className="btn btn-orange" suppressHydrationWarning>Verify Now</button>
            </form>
          </div>

          <div className="contact-strip">
            <div className="contact-card">
              <div className="contact-card-icon" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                </svg>
              </div>
              <div>
                <span>Call Addis Ababa Office</span>
                <strong>09-33-88-44-00 / 09-11-97-23-93</strong>
              </div>
            </div>

            <div className="contact-card">
              <div className="contact-card-icon" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                  <polyline points="22,6 12,13 2,6" />
                </svg>
              </div>
              <div>
                <span>Email Us</span>
                <strong>universaltraining11@gmail.com</strong>
              </div>
            </div>

            <div className="contact-card">
              <div className="contact-card-icon" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
              </div>
              <div>
                <span>Head Office &amp; Centers</span>
                <strong>Sidist Killo • Piassa Georgis • Wingate</strong>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
