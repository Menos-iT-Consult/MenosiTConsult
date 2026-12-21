import { NextResponse } from 'next/server';

const db = require('../../../../../../../backend/db');
const { requireAuth } = require('../../../../../../../lib/require-auth');
const { noDbErrorResponse } = require('../../../../../../../lib/api-helpers');

function safeFilename(value) {
  const filename = String(value || 'resume')
    .replace(/[\r\n"]/g, '')
    .replace(/[^\x20-\x7e]/g, '_')
    .slice(0, 180);
  return filename || 'resume';
}

export async function GET(request, { params }) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const { id } = await params;
    const resume = await db.getCareerApplicationResume(id);
    if (!resume) return NextResponse.json({ error: 'Resume not found.' }, { status: 404 });
    return new Response(resume.bytes, {
      headers: {
        'Content-Type': resume.contentType,
        'Content-Disposition': `attachment; filename="${safeFilename(resume.filename)}"`,
        'Content-Length': String(resume.bytes.length),
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Admin career resume download error:', error);
    return NextResponse.json({ error: 'Could not download the resume.' }, { status: 500 });
  }
}
