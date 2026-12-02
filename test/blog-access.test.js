const test = require('node:test');
const assert = require('node:assert/strict');
const { filterBlogsForViewer, canReadBlog } = require('../lib/blog-access');

const blogs = [
  { id: 'published', status: 'published' },
  { id: 'draft', status: 'draft' },
];

test('public blog listings expose only published posts by default', () => {
  assert.deepEqual(filterBlogsForViewer(blogs, false), [blogs[0]]);
});

test('authenticated blog listings retain draft access and status filtering', () => {
  assert.deepEqual(filterBlogsForViewer(blogs, true), blogs);
  assert.deepEqual(filterBlogsForViewer(blogs, true, 'draft'), [blogs[1]]);
});

test('single-post visibility hides unpublished posts from public readers', () => {
  assert.equal(canReadBlog(blogs[0], false), true);
  assert.equal(canReadBlog(blogs[1], false), false);
  assert.equal(canReadBlog(blogs[1], true), true);
});
