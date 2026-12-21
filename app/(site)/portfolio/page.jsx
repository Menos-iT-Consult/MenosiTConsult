import Link from 'next/link';
import Reveal from '@/app/components/Reveal';
import PageHero from '@/app/components/PageHero';
import PortfolioGrid from './PortfolioGrid';
import { buildContactHref } from '@/lib/lead-attribution';

export const metadata = {
  title: {
    absolute: 'Portfolio — Menos iT Consult',
  },
  description:
    'Case studies and real-world projects by Menos iT Consult — network upgrades, cybersecurity rollouts, cloud migrations, web development, software builds and more across Ghana.',
  alternates: { canonical: '/portfolio' },
  openGraph: {
    type: 'website',
    siteName: 'Menos iT Consult',
    title: 'Portfolio — Menos iT Consult',
    description:
      'Explore selected network, cybersecurity, cloud, web development, and software projects by Menos iT Consult in Ghana.',
    url: '/portfolio',
    images: ['/assets/main-site/collaborative-planning.webp'],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Portfolio — Menos iT Consult',
    description: 'Selected technology projects by Menos iT Consult in Ghana.',
    images: ['/assets/main-site/collaborative-planning.webp'],
  },
};

export default function PortfolioPage() {
  return (
    <>
      {/* PAGE HERO */}
      <PageHero
        imageSrc="/assets/main-site/collaborative-planning.webp"
        imageAlt="Colleagues reviewing a project plan together."
      >
        <Reveal as="div" className="breadcrumb">
          <Link href="/">Home</Link> <span>/</span> Portfolio
        </Reveal>
        <Reveal as="h1">Our Work</Reveal>
        <Reveal as="p">
          A selection of case studies published by Menos iT Consult.
        </Reveal>
      </PageHero>

      {/* PROJECT GRID */}
      <section className="section">
        <div className="container">
          <Reveal as="div" className="section-label">Case Studies</Reveal>
          <Reveal as="h2" className="section-title">Selected case studies</Reveal>
          <Reveal as="p" className="section-sub">Filter by service area or browse all projects below.</Reveal>
          <PortfolioGrid />
        </div>
      </section>

      {/* HOW WE WORK */}
      <section className="pf-process">
        <div className="container">
          <Reveal as="div" className="section-label">Our Process</Reveal>
          <Reveal as="h2" className="section-title">A typical project process</Reveal>
          <Reveal as="p" className="section-sub">
            The steps depend on the project scope and can include discovery, assessment, delivery, and handover.
          </Reveal>
          <div className="pf-steps">
            <Reveal as="div" className="pf-step">
              <div className="pf-step-num">1</div>
              <h4>Discovery call</h4>
              <p>
                We discuss your business, current setup, and goals to understand the problem you want to solve.
              </p>
            </Reveal>
            <Reveal as="div" className="pf-step">
              <div className="pf-step-num">2</div>
              <h4>Assessment &amp; quote</h4>
              <p>
                We outline the proposed scope, approach, and estimated costs for review before work begins.
              </p>
            </Reveal>
            <Reveal as="div" className="pf-step">
              <div className="pf-step-num">3</div>
              <h4>Delivery</h4>
              <p>
                Work proceeds against the agreed scope, with updates and any proposed changes discussed with you.
              </p>
            </Reveal>
            <Reveal as="div" className="pf-step">
              <div className="pf-step-num">4</div>
              <h4>Handover &amp; support</h4>
              <p>
                Every project ends with a handover session and documentation. Ongoing support retainers are available
                so we stay in your corner after go-live.
              </p>
            </Reveal>
          </div>
        </div>
      </section>

      {/* CTA BAND */}
      <section className="cta-band">
        <div className="container">
          <Reveal as="div" className="cta-band-inner">
            <div>
              <h2>Have a project in mind?</h2>
              <p>Tell us what you&apos;re working on and we&apos;ll put together a proposal.</p>
            </div>
            <Link href={buildContactHref('portfolio-contact')} className="btn btn-white">
              Request an IT assessment
            </Link>
          </Reveal>
        </div>
      </section>
    </>
  );
}
