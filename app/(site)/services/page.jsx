import Link from 'next/link';
import Reveal from '@/app/components/Reveal';
import PageHero from '@/app/components/PageHero';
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
      'Explore network design, cybersecurity, cloud solutions, web and software development, and IT support for businesses in Accra and across Ghana.',
    url: '/services',
    images: ['/assets/main-site/digital-security.webp'],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'IT Consulting Services in Ghana — Menos iT Consult',
    description:
      'Network design, cybersecurity, cloud solutions, development, and IT support for businesses in Ghana.',
    images: ['/assets/main-site/digital-security.webp'],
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
      <PageHero
        imageSrc="/assets/main-site/digital-security.webp"
        imageAlt="A digital security concept displayed on a computer screen."
      >
        <Reveal as="div" className="breadcrumb">
          <Link href="/">Home</Link> <span>/</span> Services
        </Reveal>
        <Reveal as="h1">Our Services</Reveal>
        <Reveal as="p">
          Explore practical IT consulting and support services for businesses in
          Accra and across Ghana, from network design and cybersecurity to cloud
          solutions and software development.
        </Reveal>
      </PageHero>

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
            <ServicePhoto
              src="/assets/main-site/network-infrastructure.webp"
              alt="A close-up view of network cables connected to a patch panel."
              number="01"
            />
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
            <ServicePhoto
              src="/assets/main-site/digital-security.webp"
              alt="A digital security concept displayed on a computer screen."
              number="02"
            />
          </div>
        </div>
      </section>

      {/* SERVICE DETAIL: Cloud */}
      <section className="section srv-detail" id="cloud">
        <div className="container">
          <div className="srv-detail-grid">
            <ServicePhoto
              src="/assets/main-site/cloud-computing.webp"
              alt="An IT professional reviewing equipment in a server room."
              number="03"
            />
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
            <ServicePhoto
              src="/assets/main-site/web-development.webp"
              alt="A close-up view of programming code on a computer screen."
              number="04"
            />
          </div>
        </div>
      </section>

      {/* SERVICE DETAIL: Software Development */}
      <section className="section srv-detail" id="softdev">
        <div className="container">
          <div className="srv-detail-grid">
            <ServicePhoto
              src="/assets/main-site/software-development.webp"
              alt="A developer working with code across a computer display and laptop."
              number="05"
            />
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
              <figure className="service-card-photo">
                <img
                  src="/assets/main-site/collaborative-planning.webp"
                  alt="Colleagues reviewing plans together around a laptop."
                  width="1440"
                  height="960"
                  loading="lazy"
                />
                <figcaption>Illustrative stock photo</figcaption>
              </figure>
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
              <figure className="service-card-photo">
                <img
                  src="/assets/main-site/it-support.webp"
                  alt="A technician repairing a laptop."
                  width="1440"
                  height="960"
                  loading="lazy"
                />
                <figcaption>Illustrative stock photo</figcaption>
              </figure>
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
              <figure className="service-card-photo">
                <img
                  src="/assets/main-site/data-center.webp"
                  alt="Server equipment in a data center."
                  width="1440"
                  height="960"
                  loading="lazy"
                />
                <figcaption>Illustrative stock photo</figcaption>
              </figure>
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

      <section className="section srv-packages">
        <div className="container">
          <Reveal as="div" className="section-label">Ways to work together</Reveal>
          <Reveal as="h2" className="section-title">Clear starting points, scoped to your business</Reveal>
          <Reveal as="p" className="section-sub">
            These example service bundles help frame a conversation. We confirm deliverables and quote fees after
            understanding your systems, priorities, and requirements.
          </Reveal>
          <div className="srv-package-grid">
            <article className="srv-package-card">
              <span className="srv-package-kicker">Assess</span>
              <h3>IT Foundations Review</h3>
              <p>A practical starting point for businesses that want a clearer view of their current IT setup.</p>
              <ul>
                <li>Discovery conversation about your systems and goals</li>
                <li>Review of agreed devices, accounts, and network setup</li>
                <li>Prioritized recommendations and proposed next steps</li>
              </ul>
              <Link href={buildContactHref('service-package-foundations', 'IT Consulting')} className="btn btn-ghost">
                Discuss an assessment
              </Link>
            </article>
            <article className="srv-package-card srv-package-card--featured">
              <span className="srv-package-kicker">Protect</span>
              <h3>Security &amp; Continuity Plan</h3>
              <p>For teams looking to improve everyday protection and prepare for disruptions.</p>
              <ul>
                <li>Review of access, update, and backup practices</li>
                <li>Agreed improvements for selected systems</li>
                <li>Practical recovery actions for your team</li>
              </ul>
              <Link href={buildContactHref('service-package-security', 'Cybersecurity')} className="btn btn-primary">
                Discuss your priorities
              </Link>
            </article>
            <article className="srv-package-card">
              <span className="srv-package-kicker">Support</span>
              <h3>Ongoing IT Support</h3>
              <p>Support arrangements shaped around your team, working hours, and environment.</p>
              <ul>
                <li>Agreed support channels and service coverage</li>
                <li>Routine maintenance and issue triage</li>
                <li>Response expectations defined in the proposal</li>
              </ul>
              <Link href={buildContactHref('service-package-support', 'IT Support')} className="btn btn-ghost">
                Discuss support needs
              </Link>
            </article>
          </div>
          <p className="srv-package-note">
            No fixed prices are shown because scope, materials, coverage, and delivery requirements vary. A written
            quote is provided for your review before any work begins.
          </p>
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

function ServicePhoto({ src, alt, number }) {
  return (
    <Reveal as="figure" className="srv-detail-photo">
      <img src={src} alt={alt} width="1440" height="960" loading="lazy" />
      <span className="srv-num">{number}</span>
      <figcaption>Illustrative stock photo</figcaption>
    </Reveal>
  );
}
