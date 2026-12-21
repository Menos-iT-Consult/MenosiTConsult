import Reveal from '@/app/components/Reveal';
import Link from 'next/link';
import TrustedLogos from '@/app/components/TrustedLogos';
import ContactText from '@/app/components/ContactText';
import FeaturedTestimonial from '@/app/components/FeaturedTestimonial';
import FeaturedProjects from '@/app/components/FeaturedProjects';
import { buildContactHref } from '@/lib/lead-attribution';

export const metadata = {
  title: {
    absolute: 'Menos iT Consult — Empowering Your Business Through Technology',
  },
  description:
    'Menos iT Consult provides top-notch IT consulting services to small businesses in Ghana. Network design, cybersecurity, cloud solutions and more.',
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    siteName: 'Menos iT Consult',
    title: 'Menos iT Consult — Empowering Your Business Through Technology',
    description:
      'Menos iT Consult provides IT consulting services to small businesses in Ghana, including network design, cybersecurity, and cloud solutions.',
    url: '/',
    images: ['/assets/main-site/business-teamwork.webp'],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Menos iT Consult — Empowering Your Business Through Technology',
    description: 'IT consulting, network design, cybersecurity, and cloud solutions for businesses in Ghana.',
    images: ['/assets/main-site/business-teamwork.webp'],
  },
};

export default function HomePage() {
  return (
    <>
      {/* HERO */}
      <section className="hero" id="home">
        <div className="hero-bg">
          <div className="hero-shape s1"></div>
          <div className="hero-shape s2"></div>
          <div className="hero-shape s3"></div>
        </div>
        <div className="container hero-content">
          <div className="hero-text">
            <Reveal as="div" className="hero-badge">IT Consulting · Accra, Ghana</Reveal>
            <Reveal as="h1">
              Empowering Your Business
              <br />
              <span className="highlight">Through Technology</span>
            </Reveal>
            <Reveal as="p" className="hero-sub">
              We work with small businesses to assess IT needs, plan practical systems,
              and provide technology support.
            </Reveal>
            <Reveal as="div" className="hero-actions">
              <Link href={buildContactHref('home-hero')} className="btn btn-primary">
                Request an IT assessment
              </Link>
              <ContactText as="a" kind="phone" fallback="Call us" leadSource="home-phone" className="btn btn-ghost" />
              <Link href="/services" className="btn btn-ghost">
                Our Services
              </Link>
            </Reveal>
            <Reveal as="div" className="hero-stats">
              <div className="hstat">
                <strong>2023</strong>
                <p>Established in 2023</p>
              </div>
              <div className="hstat-div"></div>
              <div className="hstat">
                <strong>Accra</strong>
                <p>Greater Accra Region, Ghana</p>
              </div>
              <div className="hstat-div"></div>
              <div className="hstat">
                <strong>Practical</strong>
                <p>Business-focused IT support</p>
              </div>
            </Reveal>
          </div>
          <Reveal as="div" className="hero-visual">
            <img
              className="hero-visual-photo"
              src="/assets/main-site/business-teamwork.webp"
              alt="Colleagues collaborate around a laptop during a team meeting."
              width="1440"
              height="960"
              fetchPriority="high"
            />
            <span className="hero-stock-note">Representative stock photo</span>
            <Link href="/services" className="hero-card hc-1">
              <div className="hc-icon">
                <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="4" y="8" width="40" height="28" rx="3" />
                  <path d="M16 40h16M24 36v4" />
                </svg>
              </div>
              <p className="hc-label">Network Design</p>
              <p className="hc-sub">Structured cabling &amp; Wi-Fi</p>
            </Link>
            <Link href="/services" className="hero-card hc-2">
              <div className="hc-icon">
                <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M24 4L6 12v12c0 11 8 20 18 22 10-2 18-11 18-22V12L24 4z" />
                </svg>
              </div>
              <p className="hc-label">Cybersecurity</p>
              <p className="hc-sub">Audits &amp; endpoint protection</p>
            </Link>
            <Link href="/services" className="hero-card hc-3">
              <div className="hc-icon">
                <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M8 20a8 8 0 0 1 8-8 8 8 0 0 1 15.6-2A8 8 0 1 1 36 28H8z" />
                </svg>
              </div>
              <p className="hc-label">Cloud Solutions</p>
              <p className="hc-sub">Migration &amp; daily backups</p>
            </Link>
            <Link href="/services" className="hero-card hc-4">
              <div className="hc-icon">
                <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="24" cy="24" r="20" />
                  <path d="M24 14v10l6 6" />
                </svg>
              </div>
              <p className="hc-label">IT Support</p>
              <p className="hc-sub">Remote &amp; on-site helpdesk</p>
            </Link>
          </Reveal>
        </div>
        <div className="hero-scroll">
          <span>Scroll down</span>
          <div className="scroll-dot"></div>
        </div>
      </section>

      <TrustedLogos />

      {/* QUICK INTRO */}
      <section className="section quick-intro">
        <div className="container">
          <Reveal as="div" className="section-label">Who We Are</Reveal>
          <Reveal as="h2" className="section-title">
            Technology that works for your business
          </Reveal>
          <Reveal as="p" className="section-sub">
            Founded in 2023 and based in Accra, Ghana, Menos iT Consult helps
            businesses make practical use of technology.
          </Reveal>
          <div className="preview-grid">
            <Reveal as={Link} href="/about" className="preview-card">
              <div className="preview-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
              </div>
              <h3>About Us</h3>
              <p>
                Meet our team and learn about our approach to practical IT consulting.
              </p>
              <span className="preview-link">Learn more →</span>
            </Reveal>
            <Reveal as={Link} href="/services" className="preview-card">
              <div className="preview-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2" y="3" width="20" height="14" rx="2" />
                  <path d="M8 21h8M12 17v4" />
                </svg>
              </div>
              <h3>Our Services</h3>
              <p>
                From network design to cybersecurity and cloud — explore the full range of
                IT solutions we offer.
              </p>
              <span className="preview-link">Explore services →</span>
            </Reveal>
            <Reveal as={Link} href="/testimonials" className="preview-card">
              <div className="preview-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                </svg>
              </div>
              <h3>Testimonials</h3>
              <p>
                Read feedback published by clients about working with us.
              </p>
              <span className="preview-link">Read reviews →</span>
            </Reveal>
            <Reveal as={Link} href="/portfolio" className="preview-card">
              <div className="preview-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2" y="7" width="20" height="14" rx="2" />
                  <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
                  <line x1="12" y1="12" x2="12" y2="16" />
                  <line x1="10" y1="14" x2="14" y2="14" />
                </svg>
              </div>
              <h3>Portfolio</h3>
              <p>
                Browse case studies published by our team across our service areas.
              </p>
              <span className="preview-link">See our work →</span>
            </Reveal>
            <Reveal as={Link} href="/resources/ghana-small-business-it-checklist" className="preview-card preview-card--resource">
              <div className="preview-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M7 3h8l4 4v14H7z" />
                  <path d="M15 3v5h5M10 13h6M10 17h6" />
                </svg>
              </div>
              <h3>Small-business IT checklist</h3>
              <p>Review practical steps for securing accounts, devices, data, and business continuity.</p>
              <span className="preview-link">Get the free checklist →</span>
            </Reveal>
            <Reveal as={Link} href={buildContactHref('home-contact')} className="preview-card preview-card--cta">
              <div className="preview-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                  <polyline points="22,6 12,13 2,6" />
                </svg>
              </div>
              <h3>Request an IT assessment</h3>
              <p>Tell us about your business and the technology challenge you want to address.</p>
              <span className="preview-link">Send an enquiry →</span>
            </Reveal>
          </div>
        </div>
      </section>

      <FeaturedProjects />
      <FeaturedTestimonial />

      {/* CTA BAND */}
      <section className="cta-band">
        <div className="container">
          <Reveal as="div" className="cta-band-inner">
            <div>
              <h2>Ready to transform your business?</h2>
              <p>Let&apos;s talk about what technology can do for you.</p>
            </div>
            <Link href={buildContactHref('home-contact')} className="btn btn-white">
              Request an IT assessment
            </Link>
          </Reveal>
        </div>
      </section>
    </>
  );
}
