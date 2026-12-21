import { NextResponse } from 'next/server';

const db = require('../../../backend/db');
const { requireAuth } = require('../../../lib/require-auth');
const { requireDbResponse, noDbErrorResponse } = require('../../../lib/api-helpers');
const { filterBlogsForViewer } = require('../../../lib/blog-access');

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

export async function GET(request) {
  if (!db.pool) return requireDbResponse();
  try {
    const authenticated = await requireAuth(request);
    const requestedStatus = new URL(request.url).searchParams.get('status');
    if (!authenticated && requestedStatus && requestedStatus !== 'published') {
      return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
    }
    let blogs = await db.getBlogs();
    blogs = filterBlogsForViewer(blogs, authenticated, requestedStatus);
    return NextResponse.json(blogs);
  } catch (err) {
    console.error(err);
    const noDb = noDbErrorResponse(err);
    if (noDb) return noDb;
    return NextResponse.json({ error: 'Database error.' }, { status: 500 });
  }
}

export async function POST(request) {
  if (!db.pool) return requireDbResponse();
  if (!(await requireAuth(request))) {
    return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  }
  try {
    const body = await request.json().catch(() => ({}));
    const now = new Date().toISOString();
    const newBlog = {
      id: generateId(),
      title: body.title || '',
      slug: body.slug || '',
      category: body.category || '',
      readTime: body.readTime || '',
      excerpt: body.excerpt || '',
      content: body.content || '',
      image: body.image || '',
      featured: !!body.featured,
      status: 'draft',
      createdAt: now,
      updatedAt: now,
    };
    return NextResponse.json(await db.createBlog(newBlog), { status: 201 });
  } catch (err) {
    console.error(err);
    const noDb = noDbErrorResponse(err);
    if (noDb) return noDb;
    return NextResponse.json({ error: 'Database error.' }, { status: 500 });
  }
}
