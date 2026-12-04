import Link from 'next/link';
import Reveal from '@/app/components/Reveal';
import TeamSection from './TeamSection';
import { buildContactHref } from '@/lib/lead-attribution';

export const metadata = {
  title: { absolute: 'About Us — Menos iT Consult' },
  description:
    'Learn about Menos iT Consult, our mission, and how we help businesses in Ghana make practical use of technology.',
  alternates: { canonical: '/about' },
  openGraph: {
    type: 'website',
    siteName: 'Menos iT Consult',
    title: 'About Us — Menos iT Consult',
    description:
      'Learn about Menos iT Consult, our mission, and how we help businesses in Ghana make practical use of technology.',
    url: '/about',
    images: ['/assets/logo-black.png'],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'About Us — Menos iT Consult',
    description:
      'Learn about Menos iT Consult and our practical approach to technology for businesses in Ghana.',
    images: ['/assets/logo-black.png'],
  },
};

export default function AboutPage() {
  return (
    <>
      {/* PAGE HERO */}
      <section className="page-hero">
        <div className="container">
          <Reveal as="div" className="breadcrumb">
            <Link href="/">Home</Link> <span>/</span> About
          </Reveal>
          <Reveal as="h1">About Menos iT Consult</Reveal>
          <Reveal as="p">
            Helping businesses in Ghana get the most out of their technology through
            practical IT consulting and support.
          </Reveal>
        </div>
      </section>

      {/* MISSION */}
      <section className="section">
        <div className="container">
          <div className="about-grid">
            <Reveal as="div" className="about-img">
              <div className="about-img-wrap">
                <div className="about-blob"></div>
                <div className="about-img-card">
                  <div className="aic-row">
                    <div className="aic-icon">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                        <polyline points="9 22 9 12 15 12 15 22" />
                      </svg>
                    </div>
                    <div>
                      <strong>Menos iT Consult</strong>
                      <p>Est. 2023 · Agona, Ghana</p>
                    </div>
                  </div>
                  <div className="aic-row">
                    <div className="aic-icon">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 12 19.79 19.79 0 0 1 1.61 3.41 2 2 0 0 1 3.6 1.21h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L7.91 8.7A16 16 0 0 0 15.3 16l.95-.95a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22.92 17z" />
                      </svg>
                    </div>
                    <div>
                      <strong>Get in touch</strong>
                      <p>Discuss your IT needs</p>
                    </div>
                  </div>
                </div>
              </div>
            </Reveal>
            <div className="about-text">
              <Reveal as="div" className="section-label">
                Our Mission
              </Reveal>
              <Reveal as="h2">Putting technology to work for small businesses</Reveal>
              <Reveal as="p">
                At Menos iT Consult, our mission is to provide practical IT consulting
                services to small businesses and help them make informed technology
                decisions.
              </Reveal>
              <Reveal as="p">
                Based in Agona, Western Ghana, we understand the unique challenges facing
                businesses in our region. Our approach pairs local context with
                technology options suited to each organisation&apos;s needs.
              </Reveal>
              <Reveal as="div" className="about-pillars">
                <div className="pillar">
                  <div className="pillar-icon">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="10" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  </div>
                  <h4>Our Mission</h4>
                  <p>Optimize technology to improve efficiency and productivity for small businesses.</p>
                </div>
                <div className="pillar">
                  <div className="pillar-icon">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  </div>
                  <h4>Our Vision</h4>
                  <p>To be the most trusted IT partner for growing businesses across West Africa.</p>
                </div>
              </Reveal>
            </div>
          </div>
        </div>
      </section>

      {/* VALUES */}
      <section className="section" style={{ background: '#f8faff' }}>
        <div className="container">
          <Reveal as="div" className="section-label">
            What We Stand For
          </Reveal>
          <Reveal as="h2" className="section-title">
            Our Core Values
          </Reveal>
          <div className="values-grid">
            <Reveal as="div" className="value-card">
              <div className="sc-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
              </div>
              <h3>Integrity</h3>
              <p>We aim to explain options, trade-offs, and recommendations in straightforward language.</p>
            </Reveal>
            <Reveal as="div" className="value-card">
              <div className="sc-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10" />
                  <path d="M8 14s1.5 2 4 2 4-2 4-2" />
                  <line x1="9" y1="9" x2="9.01" y2="9" />
                  <line x1="15" y1="9" x2="15.01" y2="9" />
                </svg>
              </div>
              <h3>Client First</h3>
              <p>Your success is our measure of success. Every decision we make is driven by what is best for your business, not what is easiest for us.</p>
            </Reveal>
            <Reveal as="div" className="value-card">
              <div className="sc-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
                </svg>
              </div>
              <h3>Excellence</h3>
              <p>We hold ourselves to a high standard and keep learning so our recommendations stay practical and relevant.</p>
            </Reveal>
            <Reveal as="div" className="value-card">
              <div className="sc-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
              </div>
              <h3>Community</h3>
              <p>We are proud to be a Ghanaian company. We invest in local talent, support local businesses, and grow alongside the communities we serve.</p>
            </Reveal>
          </div>
        </div>
      </section>

      <TeamSection />

      {/* CTA BAND */}
      <section className="cta-band">
        <div className="container">
          <Reveal as="div" className="cta-band-inner">
            <div>
              <h2>Want to work with us?</h2>
              <p>Tell us about your business and we&apos;ll figure out how we can help.</p>
            </div>
            <Link href={buildContactHref('about-contact')} className="btn btn-white">
              Request an IT assessment
            </Link>
          </Reveal>
        </div>
      </section>
    </>
  );
}
