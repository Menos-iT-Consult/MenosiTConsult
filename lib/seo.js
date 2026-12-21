const {
  DEFAULT_ACADEMY_SITE_URL,
  isAcademyHostname,
} = require('./academy-site-url');

const MAIN_SITE_URL = new URL(
  process.env.SITE_URL || 'https://menositconsult.com'
).origin;
const ACADEMY_SITE_URL = new URL(
  process.env.ACADEMY_SITE_URL ||
    process.env.NEXT_PUBLIC_ACADEMY_SITE_URL ||
    DEFAULT_ACADEMY_SITE_URL
).origin;

const MAIN_SITE_PATHS = [
  '/',
  '/about',
  '/services',
  '/portfolio',
  '/testimonials',
  '/blog',
  '/resources/ghana-small-business-it-checklist',
  '/careers',
  '/contact',
  '/privacy',
  '/terms',
  '/cookies',
];

const ACADEMY_SITE_PATHS = [
  '/',
  '/contact',
  '/academy/privacy',
  '/academy/terms',
  '/academy/subjects/software-engineering',
  '/academy/subjects/cloud-computing',
  '/academy/subjects/cybersecurity',
  '/academy/subjects/internet-of-things',
  '/academy/subjects/database-administration',
];

const ACADEMY_PRIVATE_PATHS = [
  '/academy/assignments/',
  '/academy/attendance/',
  '/academy/change-password/',
  '/academy/courses/',
  '/academy/dashboard/',
  '/academy/fees/',
  '/academy/notifications/',
  '/academy/profile/',
  '/academy/reports/',
  '/academy/scholarships/',
  '/academy/support/',
  '/academy/timetable/',
];

function isAcademyRequest(hostname) {
  return isAcademyHostname(hostname);
}

function sitemapEntries(hostname, blogs = [], projects = []) {
  const academyRequest = isAcademyRequest(hostname);
  const origin = academyRequest ? ACADEMY_SITE_URL : MAIN_SITE_URL;
  const paths = academyRequest ? ACADEMY_SITE_PATHS : MAIN_SITE_PATHS;
  const entries = paths.map((path) => ({
    url: new URL(path, origin).href,
    changeFrequency: path === '/' ? 'weekly' : 'monthly',
    priority: path === '/' ? 1 : 0.7,
  }));

  if (!academyRequest) {
    const seenUrls = new Set(entries.map((entry) => entry.url));
    for (const blog of blogs) {
      if (blog?.status !== 'published' || typeof blog.slug !== 'string' || !blog.slug.trim()) {
        continue;
      }

      const url = new URL(`/blog/${encodeURIComponent(blog.slug)}`, origin).href;
      if (seenUrls.has(url)) continue;
      seenUrls.add(url);
      const entry = {
        url,
        changeFrequency: 'monthly',
        priority: 0.6,
      };
      const updatedAt = blog.updatedAt || blog.createdAt;
      if (updatedAt && Number.isFinite(Date.parse(updatedAt))) {
        entry.lastModified = new Date(updatedAt);
      }
      entries.push(entry);
    }

    for (const project of projects) {
      if (project?.status !== 'published' || typeof project.id !== 'string' || !project.id.trim()) {
        continue;
      }

      const url = new URL(`/portfolio/${encodeURIComponent(project.id)}`, origin).href;
      if (seenUrls.has(url)) continue;
      seenUrls.add(url);
      const entry = {
        url,
        changeFrequency: 'monthly',
        priority: 0.6,
      };
      if (project.updatedAt && Number.isFinite(Date.parse(project.updatedAt))) {
        entry.lastModified = new Date(project.updatedAt);
      }
      entries.push(entry);
    }
  }

  return entries;
}

function robotsConfig(hostname) {
  const academyRequest = isAcademyRequest(hostname);
  const disallow = ['/api/', '/admin', '/instructor', '/student'];

  disallow.push('/academy/admin', ...ACADEMY_PRIVATE_PATHS.map((path) => path.slice(0, -1)));

  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow,
    },
    sitemap: new URL('/sitemap.xml', academyRequest ? ACADEMY_SITE_URL : MAIN_SITE_URL).href,
  };
}

function breadcrumbStructuredData(items, origin = MAIN_SITE_URL) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: new URL(item.path, origin).href,
    })),
  };
}

function absolutePublicImageUrl(image, origin = MAIN_SITE_URL) {
  if (typeof image !== 'string' || !image) return undefined;
  if (/^https?:\/\//i.test(image)) return image;
  if (image.startsWith('/') && !image.startsWith('//')) {
    return new URL(image, origin).href;
  }
  return undefined;
}

function serializeJsonLd(data) {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

module.exports = {
  ACADEMY_SITE_PATHS,
  ACADEMY_SITE_URL,
  MAIN_SITE_PATHS,
  MAIN_SITE_URL,
  absolutePublicImageUrl,
  breadcrumbStructuredData,
  isAcademyRequest,
  robotsConfig,
  serializeJsonLd,
  sitemapEntries,
};
