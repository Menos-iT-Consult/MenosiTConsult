import { headers } from 'next/headers';

const db = require('../backend/db');
const { isAcademyRequest, sitemapEntries } = require('../lib/seo');

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function sitemap() {
  const requestHeaders = await headers();
  const hostname = requestHeaders.get('host') || '';
  const content =
    isAcademyRequest(hostname) || !db.pool
      ? { blogs: [], projects: [] }
      : await Promise.all([
          db.getPublishedBlogs(),
          db.getPublishedProjects(),
        ]).then(([blogs, projects]) => ({ blogs, projects }));

  return sitemapEntries(hostname, content.blogs, content.projects);
}
