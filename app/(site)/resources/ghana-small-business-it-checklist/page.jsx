import Link from 'next/link';
import PageHero from '@/app/components/PageHero';
import Reveal from '@/app/components/Reveal';
import NewsletterForm from '@/app/components/NewsletterForm';
import checklist from '@/lib/it-readiness-checklist';

export const metadata = {
  title: { absolute: 'Small-Business IT Readiness Checklist — Menos iT Consult' },
  description:
    'Review a practical IT readiness checklist for small businesses in Ghana, covering accounts, devices, backups, Wi-Fi, email safety, and continuity.',
  alternates: { canonical: '/resources/ghana-small-business-it-checklist' },
  openGraph: {
    type: 'website',
    siteName: 'Menos iT Consult',
    title: 'Small-Business IT Readiness Checklist',
    description: 'Practical technology and security checks for small businesses.',
    url: '/resources/ghana-small-business-it-checklist',
    images: ['/assets/main-site/digital-security.webp'],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Small-Business IT Readiness Checklist',
    description: 'Practical technology and security checks for small businesses.',
    images: ['/assets/main-site/digital-security.webp'],
  },
};

export default function ItReadinessChecklistPage() {
  return (
    <>
      <PageHero
        imageSrc="/assets/main-site/digital-security.webp"
        imageAlt="A digital security concept displayed on a computer screen."
      >
        <Reveal as="div" className="breadcrumb">
          <Link href="/">Home</Link> <span>/</span> Resources
        </Reveal>
        <Reveal as="h1">{checklist.title}</Reveal>
        <Reveal as="p">{checklist.introduction}</Reveal>
        <Reveal as="a" href="/api/resources/ghana-small-business-it-checklist" className="btn btn-primary">
          Download the free PDF
        </Reveal>
      </PageHero>

      <section className="section resource-checklist">
        <div className="container">
          <Reveal as="p" className="section-sub">
            Preview the checklist below or download the printable PDF. No email address or subscription is required.
          </Reveal>
          <div className="resource-category-grid">
            {checklist.categories.map((category) => (
              <article className="resource-category-card" key={category.title}>
                <h2>{category.title}</h2>
                <ul>
                  {category.items.map((item) => <li key={item}>{item}</li>)}
                </ul>
              </article>
            ))}
          </div>
          <p className="resource-disclaimer">
            This checklist is general information, not a security audit or legal advice. Adapt it to your business,
            systems, and obligations.
          </p>
        </div>
      </section>

      <section className="section resource-newsletter alt-bg">
        <div className="container">
          <div className="resource-newsletter-card">
            <div>
              <Reveal as="div" className="section-label">Optional</Reveal>
              <Reveal as="h2">Get practical IT tips by email</Reveal>
              <Reveal as="p">
                Subscribe if you would like occasional updates. The checklist download is available without subscribing.
              </Reveal>
            </div>
            <NewsletterForm className="nl-form resource-newsletter-form" buttonLabel="Subscribe" />
          </div>
        </div>
      </section>
    </>
  );
}
