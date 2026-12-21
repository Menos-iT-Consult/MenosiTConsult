import Link from 'next/link';
import Reveal from '@/app/components/Reveal';
import JsonLd from '@/app/components/JsonLd';
import { buildContactHref } from '@/lib/lead-attribution';
const { breadcrumbStructuredData } = require('../../../lib/seo');

export const metadata = {
  title: { absolute: 'Services — Menos iT Consult' },
  description:
    'Explore the full range of IT services from Menos iT Consult — network design, cybersecurity, cloud solutions, consulting, support and data management.',
  alternates: { canonical: '/services' },
  openGraph: {
    type: 'website',
    siteName: 'Menos iT Consult',
    title: 'IT Consulting Services in Ghana — Menos iT Consult',
    description:
      'Explore network design, cybersecurity, cloud solutions, web and software development, and IT support for businesses in Agona and across Ghana.',
    url: '/services',
    images: ['/assets/logo-black.png'],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'IT Consulting Services in Ghana — Menos iT Consult',
    description:
      'Network design, cybersecurity, cloud solutions, development, and IT support for businesses in Ghana.',
    images: ['/assets/logo-black.png'],
  },
};

export default function ServicesPage() {
  return (
    <>
      <JsonLd
        data={breadcrumbStructuredData([
          { name: 'Home', path: '/' },
          { name: 'Services', path: '/services' },
        ])}
      />
      <section className="page-hero">
          <div className="container services-hero-layout">
            <div className="services-hero-copy">
              <Reveal as="div" className="breadcrumb">
                <Link href="/">Home</Link> <span>/</span> Services
              </Reveal>
              <Reveal as="h1">Our Services</Reveal>
              <Reveal as="p">
                Explore practical IT consulting and support services for businesses in
                Agona and across Ghana, from network design and cybersecurity to cloud
                solutions and software development.
              </Reveal>
            </div>
            <figure className="services-hero-photo">
              <img
                src="/assets/main-site/digital-security.webp"
                alt="A person shown with digital code and data visualisations."
                width="1440"
                height="960"
                fetchPriority="high"
              />
              <figcaption>Illustrative stock photo · Pexels</figcaption>
            </figure>
        </div>
      </section>

      <nav className="srv-service-nav" aria-label="IT services">
        <div className="container">
          <p>Explore our services</p>
          <ul>
            <li><a href="#network">Network design</a></li>
            <li><a href="#security">Cybersecurity</a></li>
            <li><a href="#cloud">Cloud solutions</a></li>
            <li><a href="#webdev">Web development</a></li>
            <li><a href="#softdev">Software development</a></li>
          </ul>
        </div>
      </nav>

      {/* SERVICE DETAIL: Network */}
      <section className="section srv-detail" id="network">
        <div className="container">
          <div className="srv-detail-grid">
            <Reveal as="div" className="srv-detail-icon-col">
              <div className="srv-big-icon">
                <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="4" y="10" width="56" height="38" rx="4" />
                  <path d="M20 52h24M32 48v4" />
                  <path d="M4 36h56" />
                </svg>
              </div>
              <span className="srv-num">01</span>
            </Reveal>
            <div className="srv-detail-text">
              <Reveal as="div" className="section-label">
                Service 01
              </Reveal>
              <Reveal as="h2">Network Design &amp; Implementation</Reveal>
              <Reveal as="p">
                For offices dealing with unreliable Wi-Fi, slow connections, or a changing
                workspace, we assess the current setup and plan a network suited to your
                people, devices, and sites.
              </Reveal>
              <Reveal as="ul" className="srv-bullets">
                <li>
                  <svg viewBox="0 0 20 20" fill="currentColor">
                    <path d="M16.7 5.3a1 1 0 0 0-1.4 0L8 12.6 4.7 9.3a1 1 0 0 0-1.4 1.4l4 4a1 1 0 0 0 1.4 0l8-8a1 1 0 0 0 0-1.4z" />
                  </svg>{' '}
                  LAN, WAN, and wireless network design
                </li>
                <li>
                  <svg viewBox="0 0 20 20" fill="currentColor">
                    <path d="M16.7 5.3a1 1 0 0 0-1.4 0L8 12.6 4.7 9.3a1 1 0 0 0-1.4 1.4l4 4a1 1 0 0 0 1.4 0l8-8a1 1 0 0 0 0-1.4z" />
                  </svg>{' '}
                  Hardware procurement and installation
                </li>
                <li>
                  <svg viewBox="0 0 20 20" fill="currentColor">
                    <path d="M16.7 5.3a1 1 0 0 0-1.4 0L8 12.6 4.7 9.3a1 1 0 0 0-1.4 1.4l4 4a1 1 0 0 0 1.4 0l8-8a1 1 0 0 0 0-1.4z" />
                  </svg>{' '}
                  VPN and remote access configuration
                </li>
                <li>
                  <svg viewBox="0 0 20 20" fill="currentColor">
                    <path d="M16.7 5.3a1 1 0 0 0-1.4 0L8 12.6 4.7 9.3a1 1 0 0 0-1.4 1.4l4 4a1 1 0 0 0 1.4 0l8-8a1 1 0 0 0 0-1.4z" />
                  </svg>{' '}
                  Network monitoring and proactive maintenance
                </li>
                <li>
                  <svg viewBox="0 0 20 20" fill="currentColor">
                    <path d="M16.7 5.3a1 1 0 0 0-1.4 0L8 12.6 4.7 9.3a1 1 0 0 0-1.4 1.4l4 4a1 1 0 0 0 1.4 0l8-8a1 1 0 0 0 0-1.4z" />
                  </svg>{' '}
                  Firewall and access control setup
                </li>
              </Reveal>
              <Reveal as={Link} href={buildContactHref('services-network', 'Network Design & Implementation')} className="btn btn-primary">
                Request an IT assessment
              </Reveal>
            </div>
          </div>
        </div>
      </section>

      {/* SERVICE DETAIL: Cybersecurity */}
      <section className="section srv-detail alt-bg" id="security">
        <div className="container">
          <div className="srv-detail-grid reverse">
            <div className="srv-detail-text">
              <Reveal as="div" className="section-label">
                Service 02
              </Reveal>
              <Reveal as="h2">Cybersecurity</Reveal>
              <Reveal as="p">
                For small businesses handling customer, staff, or operational data, we
                help identify security gaps, explain their impact, and prioritize
                practical steps to reduce risk.
              </Reveal>
              <Reveal as="ul" className="srv-bullets">
                <li>
                  <svg viewBox="0 0 20 20" fill="currentColor">
                    <path d="M16.7 5.3a1 1 0 0 0-1.4 0L8 12.6 4.7 9.3a1 1 0 0 0-1.4 1.4l4 4a1 1 0 0 0 1.4 0l8-8a1 1 0 0 0 0-1.4z" />
                  </svg>{' '}
                  Vulnerability assessments and authorized penetration testing
                </li>
                <li>
                  <svg viewBox="0 0 20 20" fill="currentColor">
                    <path d="M16.7 5.3a1 1 0 0 0-1.4 0L8 12.6 4.7 9.3a1 1 0 0 0-1.4 1.4l4 4a1 1 0 0 0 1.4 0l8-8a1 1 0 0 0 0-1.4z" />
                  </svg>{' '}
                  Security policy development
                </li>
                <li>
                  <svg viewBox="0 0 20 20" fill="currentColor">
                    <path d="M16.7 5.3a1 1 0 0 0-1.4 0L8 12.6 4.7 9.3a1 1 0 0 0-1.4 1.4l4 4a1 1 0 0 0 1.4 0l8-8a1 1 0 0 0 0-1.4z" />
                  </svg>{' '}
                  Staff security awareness training
                </li>
                <li>
                  <svg viewBox="0 0 20 20" fill="currentColor">
                    <path d="M16.7 5.3a1 1 0 0 0-1.4 0L8 12.6 4.7 9.3a1 1 0 0 0-1.4 1.4l4 4a1 1 0 0 0 1.4 0l8-8a1 1 0 0 0 0-1.4z" />
                  </svg>{' '}
                  Regulatory compliance (GDPR, HIPAA, ISO 27001)
                </li>
                <li>
                  <svg viewBox="0 0 20 20" fill="currentColor">
                    <path d="M16.7 5.3a1 1 0 0 0-1.4 0L8 12.6 4.7 9.3a1 1 0 0 0-1.4 1.4l4 4a1 1 0 0 0 1.4 0l8-8a1 1 0 0 0 0-1.4z" />
                  </svg>{' '}
                  Incident response planning and support
                </li>
              </Reveal>
              <Reveal as={Link} href={buildContactHref('services-security', 'Cybersecurity')} className="btn btn-primary">
                Request an IT assessment
              </Reveal>
            </div>
            <Reveal as="div" className="srv-detail-icon-col">
              <div className="srv-big-icon">
                <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M32 4L8 14v16c0 14 10 27 24 30 14-3 24-16 24-30V14L32 4z" />
                  <path d="M22 32l6 6 14-14" />
                </svg>
              </div>
              <span className="srv-num">02</span>
            </Reveal>
          </div>
        </div>
      </section>

      {/* SERVICE DETAIL: Cloud */}
      <section className="section srv-detail" id="cloud">
        <div className="container">
          <div className="srv-detail-grid">
            <Reveal as="div" className="srv-detail-icon-col">
              <div className="srv-big-icon">
                <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M10 40a12 12 0 0 1 2-24 14 14 0 0 1 27-3A12 12 0 1 1 50 40z" />
                </svg>
              </div>
              <span className="srv-num">03</span>
            </Reveal>
            <div className="srv-detail-text">
              <Reveal as="div" className="section-label">
                Service 03
              </Reveal>
              <Reveal as="h2">Cloud Solutions</Reveal>
              <Reveal as="p">
                For teams managing on-premise systems, remote work, or growing data needs,
                we review the current environment and plan cloud adoption, migration, or
                ongoing administration around your requirements.
              </Reveal>
              <Reveal as="ul" className="srv-bullets">
                <li>
                  <svg viewBox="0 0 20 20" fill="currentColor">
                    <path d="M16.7 5.3a1 1 0 0 0-1.4 0L8 12.6 4.7 9.3a1 1 0 0 0-1.4 1.4l4 4a1 1 0 0 0 1.4 0l8-8a1 1 0 0 0 0-1.4z" />
                  </svg>{' '}
                  AWS, Azure, and Google Cloud migrations
                </li>
                <li>
                  <svg viewBox="0 0 20 20" fill="currentColor">
                    <path d="M16.7 5.3a1 1 0 0 0-1.4 0L8 12.6 4.7 9.3a1 1 0 0 0-1.4 1.4l4 4a1 1 0 0 0 1.4 0l8-8a1 1 0 0 0 0-1.4z" />
                  </svg>{' '}
                  Cloud cost optimisation and billing management
                </li>
                <li>
                  <svg viewBox="0 0 20 20" fill="currentColor">
                    <path d="M16.7 5.3a1 1 0 0 0-1.4 0L8 12.6 4.7 9.3a1 1 0 0 0-1.4 1.4l4 4a1 1 0 0 0 1.4 0l8-8a1 1 0 0 0 0-1.4z" />
                  </svg>{' '}
                  Hybrid cloud and on-premise integration
                </li>
                <li>
                  <svg viewBox="0 0 20 20" fill="currentColor">
                    <path d="M16.7 5.3a1 1 0 0 0-1.4 0L8 12.6 4.7 9.3a1 1 0 0 0-1.4 1.4l4 4a1 1 0 0 0 1.4 0l8-8a1 1 0 0 0 0-1.4z" />
                  </svg>{' '}
                  Disaster recovery and business continuity planning
                </li>
                <li>
                  <svg viewBox="0 0 20 20" fill="currentColor">
                    <path d="M16.7 5.3a1 1 0 0 0-1.4 0L8 12.6 4.7 9.3a1 1 0 0 0-1.4 1.4l4 4a1 1 0 0 0 1.4 0l8-8a1 1 0 0 0 0-1.4z" />
                  </svg>{' '}
                  Microsoft 365 and Google Workspace setup
                </li>
              </Reveal>
              <Reveal as={Link} href={buildContactHref('services-cloud', 'Cloud Solutions')} className="btn btn-primary">
                Request an IT assessment
              </Reveal>
            </div>
          </div>
        </div>
      </section>

      {/* SERVICE DETAIL: Web Development */}
      <section className="section srv-detail alt-bg" id="webdev">
        <div className="container">
          <div className="srv-detail-grid reverse">
            <div className="srv-detail-text">
              <Reveal as="div" className="section-label">
                Service 04
              </Reveal>
              <Reveal as="h2">Web Development</Reveal>
              <Reveal as="p">
                For businesses that need a new website or a more useful way to serve
                customers online, we plan and build websites and web applications to the
                agreed scope, with a handover suited to the people who will manage them.
              </Reveal>
              <Reveal as="ul" className="srv-bullets">
                <li>
                  <svg viewBox="0 0 20 20" fill="currentColor">
                    <path d="M16.7 5.3a1 1 0 0 0-1.4 0L8 12.6 4.7 9.3a1 1 0 0 0-1.4 1.4l4 4a1 1 0 0 0 1.4 0l8-8a1 1 0 0 0 0-1.4z" />
                  </svg>{' '}
                  Business websites and landing pages
                </li>
                <li>
                  <svg viewBox="0 0 20 20" fill="currentColor">
                    <path d="M16.7 5.3a1 1 0 0 0-1.4 0L8 12.6 4.7 9.3a1 1 0 0 0-1.4 1.4l4 4a1 1 0 0 0 1.4 0l8-8a1 1 0 0 0 0-1.4z" />
                  </svg>{' '}
                  E-commerce stores (product listings, cart, payments)
                </li>
                <li>
                  <svg viewBox="0 0 20 20" fill="currentColor">
                    <path d="M16.7 5.3a1 1 0 0 0-1.4 0L8 12.6 4.7 9.3a1 1 0 0 0-1.4 1.4l4 4a1 1 0 0 0 1.4 0l8-8a1 1 0 0 0 0-1.4z" />
                  </svg>{' '}
                  CMS-powered sites (WordPress, Webflow) with training
                </li>
                <li>
                  <svg viewBox="0 0 20 20" fill="currentColor">
                    <path d="M16.7 5.3a1 1 0 0 0-1.4 0L8 12.6 4.7 9.3a1 1 0 0 0-1.4 1.4l4 4a1 1 0 0 0 1.4 0l8-8a1 1 0 0 0 0-1.4z" />
                  </svg>{' '}
                  SEO foundations and performance optimisation
                </li>
                <li>
                  <svg viewBox="0 0 20 20" fill="currentColor">
                    <path d="M16.7 5.3a1 1 0 0 0-1.4 0L8 12.6 4.7 9.3a1 1 0 0 0-1.4 1.4l4 4a1 1 0 0 0 1.4 0l8-8a1 1 0 0 0 0-1.4z" />
                  </svg>{' '}
                  Hosting setup, domain management, and SSL
                </li>
                <li>
                  <svg viewBox="0 0 20 20" fill="currentColor">
                    <path d="M16.7 5.3a1 1 0 0 0-1.4 0L8 12.6 4.7 9.3a1 1 0 0 0-1.4 1.4l4 4a1 1 0 0 0 1.4 0l8-8a1 1 0 0 0 0-1.4z" />
                  </svg>{' '}
                  Ongoing maintenance and content updates
                </li>
              </Reveal>
              <Reveal as={Link} href={buildContactHref('services-webdev', 'Web Development')} className="btn btn-primary">
                Request an IT assessment
              </Reveal>
            </div>
            <Reveal as="div" className="srv-detail-icon-col">
              <div className="srv-big-icon">
                <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="4" y="8" width="56" height="42" rx="4" />
                  <path d="M4 20h56" />
                  <circle cx="14" cy="14" r="2" fill="currentColor" stroke="none" />
                  <circle cx="22" cy="14" r="2" fill="currentColor" stroke="none" />
                  <circle cx="30" cy="14" r="2" fill="currentColor" stroke="none" />
                  <path d="M20 34l-8 4 8 4M44 34l8 4-8 4M30 44l4-16" />
                </svg>
              </div>
              <span className="srv-num">04</span>
            </Reveal>
          </div>
        </div>
      </section>

      {/* SERVICE DETAIL: Software Development */}
      <section className="section srv-detail" id="softdev">
        <div className="container">
          <div className="srv-detail-grid">
            <Reveal as="div" className="srv-detail-icon-col">
              <div className="srv-big-icon">
                <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="6" y="6" width="52" height="52" rx="6" />
                  <path d="M6 22h52" />
                  <path d="M22 38l-8 6 8 6M42 38l8 6-8 6" />
                  <path d="M28 50l8-24" />
                  <circle cx="16" cy="14" r="2" fill="currentColor" stroke="none" />
                  <circle cx="24" cy="14" r="2" fill="currentColor" stroke="none" />
                </svg>
              </div>
              <span className="srv-num">05</span>
            </Reveal>
            <div className="srv-detail-text">
              <Reveal as="div" className="section-label">
                Service 05
              </Reveal>
              <Reveal as="h2">Software Development</Reveal>
              <Reveal as="p">
                For teams constrained by manual workflows or tools that do not fit their
                process, we scope custom applications and integrations around the
                requirements agreed with your team.
              </Reveal>
              <Reveal as="ul" className="srv-bullets">
                <li>
                  <svg viewBox="0 0 20 20" fill="currentColor">
                    <path d="M16.7 5.3a1 1 0 0 0-1.4 0L8 12.6 4.7 9.3a1 1 0 0 0-1.4 1.4l4 4a1 1 0 0 0 1.4 0l8-8a1 1 0 0 0 0-1.4z" />
                  </svg>{' '}
                  Custom business applications (inventory, HR, billing)
                </li>
                <li>
                  <svg viewBox="0 0 20 20" fill="currentColor">
                    <path d="M16.7 5.3a1 1 0 0 0-1.4 0L8 12.6 4.7 9.3a1 1 0 0 0-1.4 1.4l4 4a1 1 0 0 0 1.4 0l8-8a1 1 0 0 0 0-1.4z" />
                  </svg>{' '}
                  Internal dashboards and reporting tools
                </li>
                <li>
                  <svg viewBox="0 0 20 20" fill="currentColor">
                    <path d="M16.7 5.3a1 1 0 0 0-1.4 0L8 12.6 4.7 9.3a1 1 0 0 0-1.4 1.4l4 4a1 1 0 0 0 1.4 0l8-8a1 1 0 0 0 0-1.4z" />
                  </svg>{' '}
                  API integrations between existing systems
                </li>
                <li>
                  <svg viewBox="0 0 20 20" fill="currentColor">
                    <path d="M16.7 5.3a1 1 0 0 0-1.4 0L8 12.6 4.7 9.3a1 1 0 0 0-1.4 1.4l4 4a1 1 0 0 0 1.4 0l8-8a1 1 0 0 0 0-1.4z" />
                  </svg>{' '}
                  Process automation to eliminate repetitive manual tasks
                </li>
                <li>
                  <svg viewBox="0 0 20 20" fill="currentColor">
                    <path d="M16.7 5.3a1 1 0 0 0-1.4 0L8 12.6 4.7 9.3a1 1 0 0 0-1.4 1.4l4 4a1 1 0 0 0 1.4 0l8-8a1 1 0 0 0 0-1.4z" />
                  </svg>{' '}
                  Legacy system upgrades and migration
                </li>
                <li>
                  <svg viewBox="0 0 20 20" fill="currentColor">
                    <path d="M16.7 5.3a1 1 0 0 0-1.4 0L8 12.6 4.7 9.3a1 1 0 0 0-1.4 1.4l4 4a1 1 0 0 0 1.4 0l8-8a1 1 0 0 0 0-1.4z" />
                  </svg>{' '}
                  Mobile app development (iOS &amp; Android)
                </li>
              </Reveal>
              <Reveal as={Link} href={buildContactHref('services-softdev', 'Software Development')} className="btn btn-primary">
                Request an IT assessment
              </Reveal>
            </div>
          </div>
        </div>
      </section>

      {/* Services 6–8 as cards */}
      <section className="section alt-bg">
        <div className="container">
          <Reveal as="div" className="section-label">
            More Services
          </Reveal>
          <Reveal as="h2" className="section-title">
            Also in our toolkit
          </Reveal>
          <div className="services-grid">
            <Reveal as="div" className="service-card" id="consulting">
              <div className="sc-icon">
                <svg viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="4" y="4" width="32" height="32" rx="3" />
                  <path d="M4 14h32M14 4v36" />
                </svg>
              </div>
              <h3>IT Consulting</h3>
              <p>For teams unsure which technology investments to prioritize, we review the current setup, discuss business goals, and outline a practical roadmap based on the agreed scope.</p>
              <Link href={buildContactHref('services-consulting', 'IT Consulting')} className="srv-link-btn">
                Get a consultation →
              </Link>
            </Reveal>
            <Reveal as="div" className="service-card" id="support">
              <div className="sc-icon">
                <svg viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="20" cy="20" r="16" />
                  <path d="M20 12v8l5 5" />
                </svg>
              </div>
              <h3>IT Support</h3>
              <p>For businesses that need help maintaining devices, troubleshooting issues, or planning support coverage. We discuss your environment and agree the services and response expectations before work begins.</p>
              <Link href={buildContactHref('services-support', 'IT Support')} className="srv-link-btn">
                Request an IT assessment →
              </Link>
            </Reveal>
            <Reveal as="div" className="service-card" id="data">
              <div className="sc-icon">
                <svg viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <ellipse cx="20" cy="10" rx="14" ry="5" />
                  <path d="M6 10v8c0 2.8 6.3 5 14 5s14-2.2 14-5V10" />
                  <path d="M6 18v8c0 2.8 6.3 5 14 5s14-2.2 14-5v-8" />
                </svg>
              </div>
              <h3>Data Management</h3>
              <p>For teams managing important files across devices or services, we can plan backup, storage, recovery, and reporting approaches that fit your requirements.</p>
              <Link href={buildContactHref('services-data', 'Data Management')} className="srv-link-btn">
                Talk to us about data →
              </Link>
            </Reveal>
          </div>
        </div>
      </section>

      {/* CTA BAND */}
      <section className="cta-band">
        <div className="container">
          <Reveal as="div" className="cta-band-inner">
            <div>
              <h2>Not sure which service you need?</h2>
              <p>Tell us about your situation and we&apos;ll discuss a practical next step.</p>
            </div>
            <Link href={buildContactHref('services-general')} className="btn btn-white">
              Request an IT assessment
            </Link>
          </Reveal>
        </div>
      </section>
    </>
  );
}
