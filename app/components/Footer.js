import Link from 'next/link';

export default function Footer() {
  const gallery = [
    '/images/course-1.jpg',
    '/images/course-2.jpg',
    '/images/course-3.jpg',
    '/images/course-4.jpg',
    '/images/hero.jpg',
    '/images/why-us.jpg',
  ];

  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <Link href="/" className="footer-brand">
              <img className="footer-brand-image" src="/images/universal-lms-logo.png" alt="Universal LMS" />
            </Link>
            <p className="footer-desc">
              Universal Training and Business Consultancy Service Company (Est. 2017). Delivering automated, self-paced online courses, corporate advisory, and QR-verified digital certification across Ethiopia and beyond.
            </p>
            <p className="footer-desc" style={{ marginBottom: 0, color: '#cbd5e1', fontWeight: 600 }}>
              1,845+ Trainees • 168+ Organizations Served
            </p>
          </div>

          <div className="footer-col">
            <h4>Quick Links</h4>
            <ul className="footer-links">
              <li><Link href="/">Home</Link></li>
              <li><Link href="/#courses">Featured Courses</Link></li>
              <li><Link href="/consult">Consultancy Portal</Link></li>
              <li><Link href="/verify">Verify Certificate</Link></li>
              <li><Link href="/auth">Student Sign In / Register</Link></li>
              <li><Link href="/admin">Admin &amp; Approver Portal</Link></li>
            </ul>
          </div>

          <div className="footer-col">
            <h4>Training Pillars</h4>
            <ul className="footer-links">
              <li><Link href="/#courses">Accounting &amp; Finance</Link></li>
              <li><Link href="/#courses">Data &amp; Statistical Analytics</Link></li>
              <li><Link href="/#courses">Project Management</Link></li>
              <li><Link href="/#courses">Leadership &amp; HR</Link></li>
              <li><Link href="/consult">Business Consultancy</Link></li>
            </ul>
          </div>

          <div className="footer-col">
            <h4>Centers &amp; Support</h4>
            <ul className="footer-links">
              <li>Sidist Killo, Yishak Bldg 2nd Fl</li>
              <li>Piassa Georgis, Genet Tsige Bldg</li>
              <li>General Wingate Polytechnic College</li>
              <li><Link href="/#faq">Assessment Rubric (20/20/20/40)</Link></li>
              <li><Link href="/verify">Employer Verification</Link></li>
            </ul>
          </div>

          <div className="footer-col">
            <h4>Training Gallery</h4>
            <div className="footer-gallery">
              {gallery.map((src, i) => (
                <div className="footer-gallery-item" key={i}>
                  <img src={src} alt={`Universal learning center ${i + 1}`} />
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="footer-bottom">
          <span>© 2026 Universal Training and Business Consultancy Service Company. All Rights Reserved.</span>
          <span>Addis Ababa, Ethiopia • Certification Partnership with EMI &amp; Global Universities</span>
        </div>
      </div>
    </footer>
  );
}
