import Link from 'next/link';
import Reveal from '@/app/components/Reveal';
import PageHero from '@/app/components/PageHero';
import TestimonialsGrid from './TestimonialsGrid';
import { buildContactHref } from '@/lib/lead-attribution';

export const metadata = {
  title: {
    absolute: 'Testimonials — Menos iT Consult',
  },
  description:
    "Read what our clients say about Menos iT Consult's IT services — real feedback from real businesses in Ghana.",
  alternates: { canonical: '/testimonials' },
  openGraph: {
    type: 'website',
    siteName: 'Menos iT Consult',
    title: 'Testimonials — Menos iT Consult',
    description:
      'Read feedback from businesses in Ghana about working with Menos iT Consult.',
    url: '/testimonials',
    images: ['/assets/main-site/collaborative-planning.webp'],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Testimonials — Menos iT Consult',
    description: 'Feedback about Menos iT Consult services from businesses in Ghana.',
    images: ['/assets/main-site/collaborative-planning.webp'],
  },
};

export default function TestimonialsPage() {
  return (
    <>
      <PageHero
        imageSrc="/assets/main-site/collaborative-planning.webp"
        imageAlt="Business colleagues sharing ideas during a meeting."
      >
        <Reveal as="div" className="breadcrumb">
          <Link href="/">Home</Link> <span>/</span> Testimonials
        </Reveal>
        <Reveal as="h1">What Our Clients Say</Reveal>
        <Reveal as="p">Feedback published by clients about working with Menos iT Consult.</Reveal>
      </PageHero>

      {/* ALL TESTIMONIALS */}
      <section className="section">
        <div className="container">
          <Reveal as="div" className="section-label">Client Feedback</Reveal>
          <Reveal as="h2" className="section-title">Published client feedback</Reveal>
          <TestimonialsGrid />
        </div>
      </section>

      {/* CTA BAND */}
      <section className="cta-band">
        <div className="container">
          <Reveal as="div" className="cta-band-inner">
            <div>
              <h2>Ready to become our next success story?</h2>
              <p>Share the technology challenge you would like to discuss.</p>
            </div>
            <Link href={buildContactHref('testimonials-contact')} className="btn btn-white">
              Request an IT assessment
            </Link>
          </Reveal>
        </div>
      </section>
    </>
  );
}
