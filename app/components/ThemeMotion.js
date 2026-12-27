'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

export function ThemeToggle({ compact = false }) {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const sync = () => {
      setDark(document.documentElement.getAttribute('data-theme') === 'dark');
    };
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => obs.disconnect();
  }, []);

  const toggle = () => {
    const next = dark ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try {
      localStorage.setItem('universal-theme', next);
    } catch {}
    setDark(next === 'dark');
  };

  return (
    <button
      type="button"
      onClick={toggle}
      className={compact ? 'btn btn-ghost btn-sm' : 'nav-theme-btn'}
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      suppressHydrationWarning
    >
      {dark ? (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
          <circle cx="12" cy="12" r="5" />
          <line x1="12" y1="1" x2="12" y2="3" />
          <line x1="12" y1="21" x2="12" y2="23" />
          <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
          <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
          <line x1="1" y1="12" x2="3" y2="12" />
          <line x1="21" y1="12" x2="23" y2="12" />
          <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
          <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
        </svg>
      ) : (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        </svg>
      )}
      {compact && <span>{dark ? 'Light Mode' : 'Dark Mode'}</span>}
    </button>
  );
}

export function MotionProvider({ children }) {
  const pathname = usePathname();

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const targets = Array.from(
      document.querySelectorAll(
        '.course-card, .rubric-card, .cat-card, .why-item, .why-portrait-wrap, .stats-banner, .faculty-card, .workflow-row, .quote-card, .pillar-mini-card, .faq-item, .cta-banner, .contact-card, .card, .card-details, .auth-card-shell'
      )
    );

    if (!targets.length) return;

    if (reduced || typeof IntersectionObserver === 'undefined') {
      targets.forEach((el) => el.classList.add('in-view'));
      return;
    }

    const revealVisibleOrAbove = () => {
      const vh = window.innerHeight || 900;
      targets.forEach((el) => {
        if (el.classList.contains('in-view')) return;
        const rect = el.getBoundingClientRect();
        if (rect.top <= vh + 40) {
          el.classList.add('in-view');
        }
      });
    };

    targets.forEach((el, idx) => {
      el.classList.remove('in-view');
      el.classList.add('reveal-ready');
      el.style.setProperty('--reveal-delay', `${Math.min((idx % 4) * 65, 195)}ms`);
    });

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('in-view');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.05, rootMargin: '0px 0px 40px 0px' }
    );

    targets.forEach((el) => io.observe(el));
    revealVisibleOrAbove();
    const t = setTimeout(revealVisibleOrAbove, 150);
    window.addEventListener('scroll', revealVisibleOrAbove, { passive: true });

    return () => {
      clearTimeout(t);
      window.removeEventListener('scroll', revealVisibleOrAbove);
      io.disconnect();
    };
  }, [pathname]);

  return (
    <div key={pathname} className="page-transition">
      {children}
    </div>
  );
}
