'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ThemeToggle } from './ThemeMotion';

export default function Navbar({ user, logoutSlot }) {
  const [open, setOpen] = useState(false);

  return (
    <header className="site-header">
      {/* Top Utility Bar */}
      <div className="topbar" hidden>
        <div className="container topbar-inner">
          <div className="topbar-left">
            <span className="topbar-item">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                <polyline points="22,6 12,13 2,6" />
              </svg>
              universaltraining11@gmail.com
            </span>
            <span className="topbar-item">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
              </svg>
              09-33-88-44-00 / 09-11-97-23-93
            </span>
          </div>
          <div className="topbar-right">
            <span className="topbar-item">Addis Ababa, Ethiopia • Est. 2017</span>
            <Link href="/admin" className="topbar-badge">Admin Portal</Link>
          </div>
        </div>
      </div>

      {/* Main Navigation */}
      <div className="container navbar-inner">
        <Link href="/" className="brand-logo" onClick={() => setOpen(false)}>
          <img className="brand-image" src="/images/universal-lms-logo.png" alt="Universal LMS" />
        </Link>

        <nav className="nav-links" aria-label="Main navigation">
          <Link href="/" className="nav-link">Home</Link>
          <Link href="/#courses" className="nav-link">Courses</Link>
          <Link href="/#pillars" className="nav-link">Programs</Link>
          <Link href="/consult" className="nav-link">Consultancy</Link>
          <Link href="/verify" className="nav-link">Verify Certificate</Link>
          {user && <Link href="/dashboard" className="nav-link">My Learning</Link>}
          {user && ['super', 'instructor'].includes(user.role) && (
            <Link href="/teach" className="nav-link">Teach</Link>
          )}

        </nav>

        <div className="nav-actions">
          <ThemeToggle />
          <Link href="/#courses" className="nav-search-btn" aria-label="Search courses">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
          </Link>
          {user ? (
            <>
              <Link href="/dashboard" className="btn btn-orange btn-sm">My Dashboard</Link>
              {logoutSlot}
            </>
          ) : (
            <>
              <Link href="/auth" className="btn btn-outline btn-sm">Sign in</Link>
              <Link href="/auth#register" className="btn btn-orange btn-sm">Enroll Now</Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="mobile-menu-btn"
          aria-label="Toggle navigation menu"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          suppressHydrationWarning
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
            {open ? (
              <path d="M18 6L6 18M6 6l12 12" />
            ) : (
              <>
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </>
            )}
          </svg>
        </button>
      </div>

      {/* Mobile Drawer */}
      <div className={`mobile-drawer ${open ? 'open' : ''}`}>
        <Link href="/" className="nav-link" onClick={() => setOpen(false)}>Home</Link>
        <Link href="/#courses" className="nav-link" onClick={() => setOpen(false)}>Courses</Link>
        <Link href="/#pillars" className="nav-link" onClick={() => setOpen(false)}>Programs</Link>
        <Link href="/consult" className="nav-link" onClick={() => setOpen(false)}>Consultancy</Link>
        <Link href="/verify" className="nav-link" onClick={() => setOpen(false)}>Verify Certificate</Link>
        <div style={{ padding: '4px 0' }}>
          <ThemeToggle compact />
        </div>
        {user ? (
          <>
            <Link href="/dashboard" className="nav-link" onClick={() => setOpen(false)}>My Learning</Link>
            {['super', 'instructor'].includes(user.role) && (
              <Link href="/teach" className="nav-link" onClick={() => setOpen(false)}>Teach</Link>
            )}

            <div style={{ marginTop: 6 }}>{logoutSlot}</div>
          </>
        ) : (
          <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
            <Link href="/auth" className="btn btn-outline" style={{ flex: 1 }} onClick={() => setOpen(false)}>Sign in</Link>
            <Link href="/auth#register" className="btn btn-orange" style={{ flex: 1 }} onClick={() => setOpen(false)}>Enroll Now</Link>
          </div>
        )}
      </div>
    </header>
  );
}
