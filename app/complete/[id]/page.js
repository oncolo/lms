import Link from 'next/link';
import { redirect } from 'next/navigation';
import { need } from '@/lib/auth';
import { get, all } from '@/lib/db';
import { computeCourseState } from '@/lib/course';
import { requestCert } from '../../actions';

export default async function CourseCompletePage({ params }) {
  const u = await need();
  const { id } = await params;
  const course = await get('course', id);
  if (!course) redirect('/dashboard');

  const [ls, progress, attempts, reqs, certs] = await Promise.all([
    all('lesson', { course: id }),
    all('progress', { uid: u.id, course: id }),
    all('attempt', { uid: u.id, course: id }),
    all('cert_req', { uid: u.id, course: id }),
    all('cert', { uid: u.id, course: id }),
  ]);

  const s = computeCourseState({ ls, progress, attempts });
  const certReq = reqs[0] || null;
  const cert = certs[0] || null;

  return (
    <>
      <section className="page-header">
        <div className="container" style={{ textAlign: 'center', maxWidth: 760 }}>
          <span className="pill pill-approved" style={{ marginBottom: 14, display: 'inline-flex' }}>
            Course Completed {'\u2713'}
          </span>
          <h1>Start Your Training &amp; Corporate Consultancy</h1>
          <p>
            Congratulations, <strong>{u.name}</strong>! You have completed{' '}
            <strong>{course.title}</strong> with a cumulative score of{' '}
            <strong>{s.total}%</strong>.
          </p>
        </div>
      </section>

      <div className="page-shell">
        <div className="container" style={{ maxWidth: 920 }}>
          {/* Certificate Status & Automatic Code Card */}
          <div className="card" style={{ marginBottom: 28, textAlign: 'center', padding: '32px 24px' }}>
            <h2 style={{ margin: '0 0 8px', color: 'var(--navy)' }}>Your Official QR-Verified Certificate</h2>

            {cert ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, marginTop: 14 }}>
                <span className="pill pill-approved">Approved &amp; Issued</span>
                <div
                  style={{
                    background: 'var(--surface-alt)',
                    border: '2px dashed var(--royal)',
                    borderRadius: 12,
                    padding: '14px 28px',
                    display: 'inline-block',
                  }}
                >
                  <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--muted)', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                    Auto-Generated Certificate Code
                  </div>
                  <div style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--royal)', fontFamily: 'monospace', marginTop: 4 }}>
                    {cert.serial}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
                  <a
                    href={`/certificate/${cert.serial}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-orange"
                  >
                    Download Certificate (PDF)
                  </a>
                  <Link href="/dashboard" className="btn btn-outline">
                    Back to Dashboard
                  </Link>
                </div>
              </div>
            ) : certReq?.status === 'pending' ? (
              <div style={{ marginTop: 14 }}>
                <span className="pill pill-pending">Waiting for Admin Approval</span>
                <p style={{ color: 'var(--muted)', maxWidth: 540, margin: '12px auto 18px' }}>
                  Your certificate request has been submitted. As soon as the Admin approves it, an
                  automatic certificate code will be generated for you and your PDF certificate will
                  be ready to download right here.
                </p>
                <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
                  <Link href={`/complete/${id}`} className="btn btn-royal btn-sm">Refresh Status</Link>
                  <Link href="/dashboard" className="btn btn-outline btn-sm">Go to Dashboard</Link>
                </div>
              </div>
            ) : certReq?.status === 'rejected' ? (
              <div style={{ marginTop: 14 }}>
                <span className="pill pill-rejected">Request Rejected</span>
                <p style={{ color: 'var(--muted)', margin: '12px auto 0' }}>
                  Please contact Universal Training &amp; Business Consultancy support for assistance.
                </p>
              </div>
            ) : s.complete ? (
              <div style={{ marginTop: 14 }}>
                <p style={{ color: 'var(--muted)', maxWidth: 520, margin: '0 auto 18px' }}>
                  Submit your certificate request now. When Admin approves it, your automatic
                  certificate code will be generated and unlocked.
                </p>
                <form action={requestCert} style={{ margin: 0 }}>
                  <input type="hidden" name="course" value={id} />
                  <button type="submit" className="btn btn-orange">
                    Request Certificate
                  </button>
                </form>
              </div>
            ) : (
              <div style={{ marginTop: 14 }}>
                <p style={{ color: 'var(--muted)', margin: '0 auto 16px' }}>
                  Complete all lessons and assessments in this course to request your certificate.
                </p>
                <Link href={`/learn/${id}`} className="btn btn-royal btn-sm">
                  Continue Course
                </Link>
              </div>
            )}
          </div>

          {/* Start Your Training & Corporate Consultancy Cards */}
          <div className="grid-2">
            <article className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <span className="pill pill-blue" style={{ width: 'fit-content' }}>Professional Training</span>
              <h3 style={{ margin: 0, color: 'var(--navy)' }}>Start Your Next Training</h3>
              <p style={{ margin: 0, color: 'var(--muted)', fontSize: 14, flex: 1 }}>
                Continue building your career with self-paced, EMI-accredited programs in Accounting,
                Data Analytics, Project Management, and Leadership.
              </p>
              <Link href="/#courses" className="btn btn-royal btn-sm" style={{ width: 'fit-content' }}>
                Explore Training Programs {'\u2192'}
              </Link>
            </article>

            <article className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <span className="pill pill-approved" style={{ width: 'fit-content' }}>Corporate Consultancy</span>
              <h3 style={{ margin: 0, color: 'var(--navy)' }}>Corporate Consultancy Services</h3>
              <p style={{ margin: 0, color: 'var(--muted)', fontSize: 14, flex: 1 }}>
                Need customized team training, strategic planning, financial advisory, or business
                transformation for your organization?
              </p>
              <Link href="/consult" className="btn btn-orange btn-sm" style={{ width: 'fit-content' }}>
                Request Corporate Consultancy {'\u2192'}
              </Link>
            </article>
          </div>
        </div>
      </div>
    </>
  );
}
