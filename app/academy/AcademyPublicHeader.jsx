'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import AcademyPortalLink from './AcademyPortalLink';

export default function AcademyPublicHeader({ links, actionHref, actionLabel }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const menuButtonRef = useRef(null);

  useEffect(() => {
    if (!mobileOpen) return undefined;

    function closeOnEscape(event) {
      if (event.key === 'Escape') {
        setMobileOpen(false);
        menuButtonRef.current?.focus();
      }
    }

    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [mobileOpen]);

  function closeMenu() {
    setMobileOpen(false);
  }

  return (
    <header className="academy-header">
      <div className="academy-container academy-header-inner">
        <Link
          className="academy-brand"
          href="/academy"
          aria-label="MITA Academy home"
          onClick={closeMenu}
        >
          <img src="/assets/academy-logo-white.png" alt="" />
        </Link>
        <button
          ref={menuButtonRef}
          className="academy-menu-toggle"
          type="button"
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileOpen}
          aria-controls="academy-public-nav"
          onClick={() => setMobileOpen((open) => !open)}
        >
          <span aria-hidden="true" />
          <span aria-hidden="true" />
          <span aria-hidden="true" />
        </button>
        <div
          id="academy-public-nav"
          className={`academy-header-menu${mobileOpen ? ' is-open' : ''}`}
        >
          <nav className="academy-main-nav" aria-label="Main navigation">
            {links.map((link) => (
              <Link key={link.href} href={link.href} onClick={closeMenu}>
                {link.label}
              </Link>
            ))}
          </nav>
          <div className="academy-header-actions">
            <AcademyPortalLink className="academy-login-link" onClick={closeMenu} />
            <Link
              className="academy-button academy-button-small"
              href={actionHref}
              onClick={closeMenu}
            >
              {actionLabel}
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}
