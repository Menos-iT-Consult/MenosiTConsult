import Link from 'next/link';
import { buildContactHref } from '@/lib/lead-attribution';
import Reveal from '@/app/components/Reveal';
import PageHero from '@/app/components/PageHero';
import NewsletterForm from '@/app/components/NewsletterForm';
import JsonLd from '@/app/components/JsonLd';
import { categoryImage, categoryMeta, fmtDate, markdownToHtml } from '@/lib/blog-format';

const {
  MAIN_SITE_URL,
  absolutePublicImageUrl,
  breadcrumbStructuredData,
} = require('../../../../lib/seo');

export default function PostView({ post }) {
  const meta = categoryMeta(post.category);
  const html = markdownToHtml(post.content || '');
  const url = new URL(`/blog/${encodeURIComponent(post.slug)}`, MAIN_SITE_URL).href;
  const image = absolutePublicImageUrl(post.image);
  const heroImage = image || categoryImage(post.category);
  const description =
    post.excerpt || 'Practical IT tips and insights from Menos iT Consult.';

  return (
    <>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: post.title || 'Untitled',
          description,
          ...(image ? { image: [image] } : {}),
          ...(post.createdAt ? { datePublished: post.createdAt } : {}),
          ...(post.updatedAt ? { dateModified: post.updatedAt } : {}),
          mainEntityOfPage: { '@type': 'WebPage', '@id': url },
          publisher: {
            '@type': 'Organization',
            name: 'Menos iT Consult',
            url: MAIN_SITE_URL,
          },
        }}
      />
      <JsonLd
        data={breadcrumbStructuredData([
          { name: 'Home', path: '/' },
          { name: 'Blog', path: '/blog' },
          { name: post.title || 'Article', path: `/blog/${encodeURIComponent(post.slug)}` },
        ])}
      />
      <PageHero
        imageSrc={heroImage}
        imageAlt={image ? post.title || 'Article cover image' : ''}
        imageCaption={image ? 'Article cover image' : 'Representative stock photo · Pexels'}
      >
        <Reveal as="div" className="breadcrumb">
          <Link href="/">Home</Link> <span>/</span> <Link href="/blog">Blog</Link>{' '}
          <span>/</span> Article
        </Reveal>
        <Reveal as="h1" id="postTitle">
          {post.title || 'Untitled'}
        </Reveal>
        <Reveal as="p" id="postSubtitle">
          {[meta.label, post.readTime, fmtDate(post.createdAt)].filter(Boolean).join(' · ')}
        </Reveal>
      </PageHero>

      <section className="section">
        <div className="container">
          <div className="blog-article">
            <article
              className="post-content"
              id="postContent"
              dangerouslySetInnerHTML={{ __html: html }}
            />
            <div className="post-footer">
              <Link href="/blog" className="btn btn-ghost">← Back to all articles</Link>
              <Link href={buildContactHref('blog-post')} className="btn btn-primary">Request an IT assessment</Link>
            </div>
          </div>

          <div className="sidebar-card nl-card">
            <h4>Get the newsletter</h4>
            <p>Practical IT tips delivered to your inbox. No spam — unsubscribe any time.</p>
            <NewsletterForm
              className="sidebar-nl nl-form"
              buttonClassName="btn btn-primary"
              buttonLabel="Subscribe"
            />
          </div>
        </div>
      </section>
    </>
  );
}
