const test = require('node:test');
const assert = require('node:assert/strict');

const {
  ACADEMY_SITE_URL,
  MAIN_SITE_URL,
  absolutePublicImageUrl,
  robotsConfig,
  serializeJsonLd,
  sitemapEntries,
} = require('../lib/seo');

test('main sitemap contains only published blog posts and public site routes', () => {
  const entries = sitemapEntries(
    'menositconsult.com',
    [
      { slug: 'published-post', status: 'published', updatedAt: '2025-01-02T00:00:00.000Z' },
      { slug: 'draft-post', status: 'draft' },
      { slug: '', status: 'published' },
    ],
    [
      { id: 'published-project', status: 'published', updatedAt: '2025-01-03T00:00:00.000Z' },
      { id: 'draft-project', status: 'draft' },
    ]
  );
  const urls = entries.map((entry) => entry.url);

  assert.ok(urls.includes(`${MAIN_SITE_URL}/services`));
  assert.ok(urls.includes(`${MAIN_SITE_URL}/careers`));
  assert.ok(urls.includes(`${MAIN_SITE_URL}/blog/published-post`));
  assert.ok(urls.includes(`${MAIN_SITE_URL}/resources/ghana-small-business-it-checklist`));
  assert.ok(urls.includes(`${MAIN_SITE_URL}/portfolio/published-project`));
  assert.ok(!urls.includes(`${MAIN_SITE_URL}/blog/draft-post`));
  assert.ok(!urls.includes(`${MAIN_SITE_URL}/portfolio/draft-project`));
  assert.ok(!urls.some((url) => url.includes('/admin') || url.includes('/api/')));
});

test('main sitemap avoids duplicate article URLs and omits invalid image schemes', () => {
  const entries = sitemapEntries('menositconsult.com', [
    { slug: 'published-post', status: 'published' },
    { slug: 'published-post', status: 'published' },
  ]);
  const urls = entries.map((entry) => entry.url);

  assert.equal(urls.filter((url) => url.endsWith('/blog/published-post')).length, 1);
  assert.equal(
    absolutePublicImageUrl('/api/images/example'),
    `${MAIN_SITE_URL}/api/images/example`
  );
  assert.equal(absolutePublicImageUrl('javascript:alert(1)'), undefined);
});

test('Academy sitemap uses its canonical host and excludes admissions and portal routes', () => {
  const entries = sitemapEntries('academy.menositconsult.com', [
    { slug: 'company-post', status: 'published' },
  ]);
  const urls = entries.map((entry) => entry.url);

  assert.ok(urls.includes(`${ACADEMY_SITE_URL}/`));
  assert.ok(urls.includes(`${ACADEMY_SITE_URL}/academy/subjects/software-engineering`));
  assert.ok(urls.every((url) => url.startsWith(ACADEMY_SITE_URL)));
  assert.ok(!urls.some((url) => url.includes('/blog/') || url.includes('/register')));
});

test('robots config points to the host-specific sitemap and blocks private areas', () => {
  const mainRobots = robotsConfig('menositconsult.com');
  const academyRobots = robotsConfig('academy.menositconsult.com');

  assert.equal(mainRobots.sitemap, `${MAIN_SITE_URL}/sitemap.xml`);
  assert.ok(mainRobots.rules.disallow.includes('/api/'));
  assert.ok(mainRobots.rules.disallow.includes('/academy/dashboard'));
  assert.equal(academyRobots.sitemap, `${ACADEMY_SITE_URL}/sitemap.xml`);
  assert.equal(academyRobots.rules.allow, '/');
});

test('JSON-LD serialization prevents script-tag breakout and preserves JSON data', () => {
  const value = { name: '</script><script>alert("x")</script>', ampersand: 'A & B' };
  const serialized = serializeJsonLd(value);

  assert.ok(!serialized.includes('</script>'));
  assert.deepEqual(JSON.parse(serialized), value);
});
