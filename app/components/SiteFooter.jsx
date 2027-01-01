import ContactText from './ContactText';
import Link from 'next/link';
import WhatsAppSocialLink from './WhatsAppSocialLink';
import { buildContactHref } from '@/lib/lead-attribution';

export default function SiteFooter() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-grid">
          <div className="footer-brand">
            <Link href="/" className="logo">
              <img
                className="logo-img"
                src="/assets/logo-black.png"
                alt=""
                width="36"
                height="36"
              />
              <span>
                Menos <em>iT</em> Consult
              </span>
            </Link>
            <p>
              Empowering small businesses in Ghana and beyond through smart,
              reliable technology solutions.
            </p>
            <div className="footer-social">
              <a href="https://instagram.com/menos_it_consult" aria-label="Instagram">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                  <rect x="2" y="2" width="20" height="20" rx="5" />
                  <circle cx="12" cy="12" r="4" />
                  <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
                </svg>
              </a>
              <a href="#" aria-label="YouTube">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                  <path d="M22.54 6.42a2.78 2.78 0 0 0-1.95-1.96C18.88 4 12 4 12 4s-6.88 0-8.59.46A2.78 2.78 0 0 0 1.46 6.42 29 29 0 0 0 1 12a29 29 0 0 0 .46 5.58 2.78 2.78 0 0 0 1.95 1.96C5.12 20 12 20 12 20s6.88 0 8.59-.46a2.78 2.78 0 0 0 1.96-1.96A29 29 0 0 0 23 12a29 29 0 0 0-.46-5.58z" />
                  <polygon fill="currentColor" stroke="none" points="9.75 15.02 15.5 12 9.75 8.98 9.75 15.02" />
                </svg>
              </a>
              <WhatsAppSocialLink />
            </div>
          </div>
          <div className="footer-col">
            <h4>Services</h4>
            <ul>
              <li><Link href="/services">Network Design</Link></li>
              <li><Link href="/services">Cybersecurity</Link></li>
              <li><Link href="/services">Cloud Solutions</Link></li>
              <li><Link href="/services">Web Development</Link></li>
              <li><Link href="/services">Software Development</Link></li>
              <li><Link href="/services">IT Consulting</Link></li>
            </ul>
          </div>
          <div className="footer-col">
            <h4>Company</h4>
            <ul>
              <li><Link href="/about">About Us</Link></li>
              <li><Link href="/portfolio">Portfolio</Link></li>
              <li><Link href="/blog">Blog</Link></li>
              <li><Link href="/resources/ghana-small-business-it-checklist">IT readiness checklist</Link></li>
              <li><Link href="/careers">Careers</Link></li>
              <li><Link href="/testimonials">Testimonials</Link></li>
              <li><Link href={buildContactHref('site-footer')}>Contact</Link></li>
            </ul>
          </div>
          <div className="footer-col">
            <h4>Legal</h4>
            <ul>
              <li><Link href="/privacy">Privacy Policy</Link></li>
              <li><Link href="/terms">Terms of Service</Link></li>
              <li><Link href="/cookies">Cookie Policy</Link></li>
            </ul>
          </div>
        </div>
        <div className="footer-bottom">
          <p>© {new Date().getFullYear()} Menos iT Consult. All rights reserved.</p>
          <ContactText kind="location" fallback="Accra, Greater Accra Region, Ghana" />
        </div>
      </div>
    </footer>
  );
}
