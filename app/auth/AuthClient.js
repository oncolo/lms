'use client';

import { useEffect, useState } from 'react';
import { login, register } from '../actions';

export default function AuthClient({ errorCode }) {
  const [tab, setTab] = useState(errorCode === 'register' ? 'register' : 'login');
  const [accountType, setAccountType] = useState('individual');
  const [showLoginPw, setShowLoginPw] = useState(false);
  const [showRegPw, setShowRegPw] = useState(false);

  useEffect(() => {
    if (window.location.hash === '#register') {
      setTab('register');
    }
  }, []);

  return (
    <div className="auth-form-panel">
      <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'login'}
          className={`auth-tab ${tab === 'login' ? 'active' : ''}`}
          onClick={() => setTab('login')}
        >
          Sign In
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'register'}
          className={`auth-tab ${tab === 'register' ? 'active' : ''}`}
          onClick={() => setTab('register')}
        >
          Create Account
        </button>
      </div>

      {errorCode && (
        <div className="alert alert-error" role="alert">
          {errorCode === 'login'
            ? 'Sign in failed. Please check your email and password, or wait 15 minutes after 5 failed tries.'
            : 'Registration requires an unused email address and a password of at least 8 characters.'}
        </div>
      )}

      {tab === 'login' ? (
        <form action={login}>
          <div className="auth-form-head">
            <h2>Welcome Back</h2>
            <p>Sign in to access your unlocked modules, timed exams, and digital certificates.</p>
          </div>

          <div className="field">
            <label htmlFor="login-email">Email Address</label>
            <input
              id="login-email"
              name="email"
              type="email"
              placeholder="name@organization.com"
              autoComplete="email"
              required
            />
          </div>

          <div className="field">
            <label htmlFor="login-password">Password</label>
            <div className="input-wrap">
              <input
                id="login-password"
                name="password"
                type={showLoginPw ? 'text' : 'password'}
                placeholder="Enter your password"
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                className="pw-toggle"
                onClick={() => setShowLoginPw(!showLoginPw)}
                aria-label={showLoginPw ? 'Hide password' : 'Show password'}
              >
                {showLoginPw ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          <button type="submit" className="btn btn-royal btn-lg" style={{ width: '100%', marginTop: 6 }}>
            Sign In to My Learning →
          </button>

          <p style={{ textAlign: 'center', margin: '18px 0 0', fontSize: 13.5, color: 'var(--muted)' }}>
            New to Universal LMS?{' '}
            <button
              type="button"
              onClick={() => setTab('register')}
              style={{
                background: 'none',
                border: 0,
                padding: 0,
                color: 'var(--royal)',
                fontWeight: 700,
                cursor: 'pointer',
                font: 'inherit',
              }}
            >
              Create a learner or corporate account
            </button>
          </p>
        </form>
      ) : (
        <form id="register" action={register}>
          <div className="auth-form-head">
            <h2>Register Learner Account</h2>
            <p>Enter your legal name carefully — it is printed directly on your QR-verified certificate.</p>
          </div>

          <div className="field">
            <label htmlFor="reg-name">Full Name (as on certificate)</label>
            <input id="reg-name" name="name" placeholder="e.g. Abebe Kebede Tadesse" required />
          </div>

          <div className="grid-2" style={{ gap: 12 }}>
            <div className="field">
              <label htmlFor="reg-email">Email Address</label>
              <input id="reg-email" name="email" type="email" placeholder="you@example.com" required />
            </div>
            <div className="field">
              <label htmlFor="reg-phone">Phone Number</label>
              <input id="reg-phone" name="phone" placeholder="09-XX-XX-XX-XX" required />
            </div>
          </div>

          <div className="field">
            <label htmlFor="reg-password">Password (minimum 8 characters)</label>
            <div className="input-wrap">
              <input
                id="reg-password"
                name="password"
                type={showRegPw ? 'text' : 'password'}
                minLength={8}
                placeholder="Create a strong password"
                required
              />
              <button
                type="button"
                className="pw-toggle"
                onClick={() => setShowRegPw(!showRegPw)}
                aria-label={showRegPw ? 'Hide password' : 'Show password'}
              >
                {showRegPw ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          <div className="field">
            <label>Enrollment Account Type</label>
            <input type="hidden" name="type" value={accountType} />
            <div className="type-selector">
              <button
                type="button"
                className={`type-option ${accountType === 'individual' ? 'selected' : ''}`}
                onClick={() => setAccountType('individual')}
                style={{ textAlign: 'left', font: 'inherit' }}
              >
                <div>
                  <strong>Individual Learner</strong>
                  <span>Self-paced personal enrollment</span>
                </div>
              </button>
              <button
                type="button"
                className={`type-option ${accountType === 'corporate' ? 'selected' : ''}`}
                onClick={() => setAccountType('corporate')}
                style={{ textAlign: 'left', font: 'inherit' }}
              >
                <div>
                  <strong>Corporate / NGO</strong>
                  <span>Team bundles &amp; advisory</span>
                </div>
              </button>
            </div>
          </div>

          {accountType === 'corporate' ? (
            <div className="corp-box">
              <div className="grid-2" style={{ gap: 12 }}>
                <div className="field" style={{ marginBottom: 0 }}>
                  <label htmlFor="reg-org">Organization Name</label>
                  <input id="reg-org" name="org" placeholder="Company, Ministry, or NGO" required />
                </div>
                <div className="field" style={{ marginBottom: 0 }}>
                  <label htmlFor="reg-team">Team Size</label>
                  <input id="reg-team" name="team" type="number" min="1" placeholder="e.g. 15" />
                </div>
              </div>
            </div>
          ) : (
            <>
              <input type="hidden" name="org" value="" />
              <input type="hidden" name="team" value="" />
            </>
          )}

          <button type="submit" className="btn btn-orange btn-lg" style={{ width: '100%' }}>
            Create Account &amp; Continue →
          </button>

          <p style={{ textAlign: 'center', margin: '16px 0 0', fontSize: 13.5, color: 'var(--muted)' }}>
            Already registered?{' '}
            <button
              type="button"
              onClick={() => setTab('login')}
              style={{
                background: 'none',
                border: 0,
                padding: 0,
                color: 'var(--royal)',
                fontWeight: 700,
                cursor: 'pointer',
                font: 'inherit',
              }}
            >
              Sign in instead
            </button>
          </p>
        </form>
      )}
    </div>
  );
}
