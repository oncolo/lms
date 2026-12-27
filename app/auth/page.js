import AuthClient from './AuthClient';

export default async function AuthPage({ searchParams }) {
  const { e } = await searchParams;

  return (
    <main className="auth-page">
      <div className="container">
        <div className="auth-card-shell">
          <aside className="auth-brand-panel">
            <div>
              <span className="auth-brand-pill">Stage 1 • Automated Learner Onboarding</span>
              <h1>Start Your Self-Paced Certification Journey</h1>
              <p className="auth-am">በራስዎ ፍጥነት ይማሩ፣ የተረጋገጠ ሰርተፍኬት ያግኙ</p>
              <p className="auth-brand-lead">
                Universal Training and Business Consultancy Service Company (Est. 2017) equips Ethiopian and international professionals with accredited digital training and corporate advisory.
              </p>

              <div className="auth-perks">
                <div className="auth-perk">
                  <div className="auth-perk-icon" aria-hidden="true">▶</div>
                  <div>
                    <strong>Topic &amp; Sub-Topic HD Videos</strong>
                    <span>Sequential lessons with downloadable slides, toolkits &amp; mastery gates.</span>
                  </div>
                </div>
                <div className="auth-perk">
                  <div className="auth-perk-icon" aria-hidden="true">✓</div>
                  <div>
                    <strong>20 / 20 / 20 / 40 Weighted Grading</strong>
                    <span>Timed Test 1, Test 2, Test 3 &amp; Final Exam with instant automated scoring.</span>
                  </div>
                </div>
                <div className="auth-perk">
                  <div className="auth-perk-icon" aria-hidden="true">★</div>
                  <div>
                    <strong>QR-Verified Digital Certificates</strong>
                    <span>EMI-partnered accreditation with unique serial numbers for employers.</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="auth-brand-foot">
              <span>Sidist Killo • Piassa Georgis • Wingate</span>
              <span>Tel: 09-33-88-44-00</span>
            </div>
          </aside>

          <AuthClient errorCode={e} />
        </div>
      </div>
    </main>
  );
}
