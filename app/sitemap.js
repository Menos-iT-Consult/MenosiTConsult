import { headers } from 'next/headers';

const db = require('../backend/db');
const { isAcademyRequest, sitemapEntries } = require('../lib/seo');

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function sitemap() {
  const requestHeaders = await headers();
  const hostname = requestHeaders.get('host') || '';
  const blogs =
    isAcademyRequest(hostname) || !db.pool
      ? []
      : await db.getPublishedBlogs();

  return sitemapEntries(hostname, blogs);
}
