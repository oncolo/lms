import { all, get } from '@/lib/db';

export default async function VerifyPage({ searchParams }) {
  const { serial } = await searchParams;
  const normalized = serial ? serial.trim().toUpperCase() : '';
  const cert = normalized && (await all('cert', { serial: normalized }))[0];
  const [certificateUser, course] = cert
    ? await Promise.all([get('user', cert.uid), get('course', cert.course)])
    : [null, null];

  return (
    <>
      <section className="page-header">
        <div className="container">
          <h1>Certificate Verification Portal</h1>
          <p>
            Stage 6 Employer Verification — Enter any Universal LMS certificate serial number or scan its QR code to verify authenticity.
          </p>
        </div>
      </section>

      <div className="page-shell">
        <div className="container" style={{ maxWidth: 680 }}>
          <form className="card" style={{ marginBottom: 20 }}>
            <h2 style={{ margin: '0 0 8px', color: 'var(--navy)', fontSize: '1.25rem' }}>
              Verify Serial Number
            </h2>
            <p style={{ margin: '0 0 16px', color: 'var(--muted)', fontSize: 13.5 }}>
              Format example: <code>UNV-2026-XXXXXXXXXX</code>
            </p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <input
                name="serial"
                placeholder="Enter certificate serial number"
                defaultValue={serial}
                required
                style={{ flex: 1, minWidth: 220 }}
                suppressHydrationWarning
              />
              <button type="submit" className="btn btn-royal" suppressHydrationWarning>Verify Certificate</button>
            </div>
          </form>

          {serial && (
            <div
              className={`card ${cert && !cert.revoked ? 'alert-success' : 'alert-error'}`}
              role="status"
              style={{ borderWidth: 1, borderStyle: 'solid' }}
            >
              {cert ? (
                cert.revoked ? (
                  <div>
                    <span className="pill pill-rejected" style={{ marginBottom: 10 }}>Revoked Certificate</span>
                    <p style={{ margin: 0, fontWeight: 700 }}>
                      Certificate <code>{cert.serial}</code> has been revoked by Universal Administration and is no longer valid.
                    </p>
                  </div>
                ) : (
                  <div>
                    <span className="pill pill-approved" style={{ marginBottom: 10 }}>✓ Authentic Universal Certificate</span>
                    <h3 style={{ margin: '0 0 8px', color: 'var(--navy)' }}>{certificateUser?.name}</h3>
                    <p style={{ margin: '0 0 6px', fontSize: 14.5 }}>
                      Completed <strong>{course?.title}</strong> with a cumulative weighted grade of <strong>{cert.score}%</strong> on <strong>{cert.date}</strong>.
                    </p>
                    <p style={{ margin: '0 0 14px', fontSize: 12.5, color: 'var(--muted)' }}>
                      Serial: <code>{cert.serial}</code>
                      {course?.emi ? ' • Ethiopian Management Institute (EMI) Partnered Program' : ''}
                    </p>
                    <a
                      href={`/certificate/${encodeURIComponent(cert.serial)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-orange btn-sm"
                    >
                      View / Download PDF
                    </a>
                  </div>
                )
              ) : (
                <p style={{ margin: 0, fontWeight: 700 }}>
                  No certificate matches serial number “{serial}”. Please double-check the serial code printed on the certificate.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
