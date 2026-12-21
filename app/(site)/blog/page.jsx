import Link from 'next/link';
import Reveal from '@/app/components/Reveal';
import PageHero from '@/app/components/PageHero';
import BlogGrid from './BlogGrid';
import { buildContactHref } from '@/lib/lead-attribution';

export const metadata = {
  title: {
    absolute: 'Blog & Insights — Menos iT Consult',
  },
  description:
    'Practical IT tips and insights for small businesses in Ghana — from Menos iT Consult.',
  alternates: { canonical: '/blog' },
  openGraph: {
    type: 'website',
    siteName: 'Menos iT Consult',
    title: 'Blog & Insights — Menos iT Consult',
    description:
      'Practical IT tips and insights for small businesses in Ghana, from Menos iT Consult.',
    url: '/blog',
    images: ['/assets/main-site/digital-security.webp'],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Blog & Insights — Menos iT Consult',
    description: 'Practical IT tips and insights for small businesses in Ghana.',
    images: ['/assets/main-site/digital-security.webp'],
  },
};

export default function BlogPage() {
  return (
    <>
      <PageHero
        imageSrc="/assets/main-site/digital-security.webp"
        imageAlt="A digital security concept displayed on a computer screen."
      >
        <Reveal as="div" className="breadcrumb">
          <Link href="/">Home</Link> <span>/</span> Blog &amp; Insights
        </Reveal>
        <Reveal as="h1">Blog &amp; Insights</Reveal>
        <Reveal as="p">
          Practical IT advice, industry news, and tips written for small business
          owners in Ghana.
        </Reveal>
      </PageHero>

      <BlogGrid />

      <section className="cta-band">
        <div className="container">
          <Reveal className="cta-band-inner">
            <div>
              <h2>Want advice specific to your business?</h2>
              <p>
                Articles only go so far — get in touch and let&apos;s talk about
                your situation.
              </p>
            </div>
            <Link href={buildContactHref('blog-index')} className="btn btn-white">
              Request an IT assessment
            </Link>
          </Reveal>
        </div>
      </section>
    </>
  );
}
