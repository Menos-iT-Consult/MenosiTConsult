import { cache } from 'react';
import { notFound } from 'next/navigation';
import PostView from './PostView';
import { categoryImage } from '@/lib/blog-format';

const db = require('../../../../backend/db');
const {
  MAIN_SITE_URL,
  absolutePublicImageUrl,
} = require('../../../../lib/seo');

export const dynamic = 'force-dynamic';

const getPublishedPost = cache(async (slug) => {
  if (typeof slug !== 'string' || !slug) return null;
  const post = await db.getBlogBySlug(slug);
  return post?.status === 'published' ? post : null;
});

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const post = await getPublishedPost(slug);
  if (!post) {
    return {
      title: { absolute: 'Article not found — Menos iT Consult' },
      robots: { index: false, follow: true },
    };
  }

  const title = post.title || 'Article';
  const description =
    post.excerpt || 'Practical IT tips and insights for small businesses in Ghana.';
  const url = new URL(`/blog/${encodeURIComponent(post.slug)}`, MAIN_SITE_URL).href;
  const image =
    absolutePublicImageUrl(post.image) ||
    absolutePublicImageUrl(categoryImage(post.category));

  return {
    title: { absolute: `${title} — Menos iT Consult` },
    description,
    alternates: { canonical: url },
    openGraph: {
      type: 'article',
      siteName: 'Menos iT Consult',
      title,
      description,
      url,
      ...(image ? { images: [image] } : {}),
      ...(post.createdAt ? { publishedTime: post.createdAt } : {}),
      ...(post.updatedAt ? { modifiedTime: post.updatedAt } : {}),
    },
    twitter: {
      card: image ? 'summary_large_image' : 'summary',
      title,
      description,
      ...(image ? { images: [image] } : {}),
    },
  };
}

export default async function BlogPostPage({ params }) {
  const { slug } = await params;
  const post = await getPublishedPost(slug);
  if (!post) notFound();
  return <PostView post={post} />;
}
