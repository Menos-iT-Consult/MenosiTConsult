import { NextResponse } from 'next/server';

const db = require('../../../../../../backend/db');
const { requireAuth } = require('../../../../../../lib/require-auth');
const { noDbErrorResponse } = require('../../../../../../lib/api-helpers');

export async function GET(request, { params }) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const { id } = await params;
    return NextResponse.json(await db.listStaffKnowledgeRevisions(id));
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Knowledge article revisions load error:', error);
    return NextResponse.json({ error: 'Could not load article history.' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const { id } = await params;
    if (!await db.deleteStaffKnowledgeArticle(id)) return NextResponse.json({ error: 'Article not found.' }, { status: 404 });
    await db.recordStaffAuditLog({
      actorType: 'admin', actorName: 'Administrator',
      action: 'knowledge.deleted', entityType: 'knowledge_article',
      entityId: id, summary: 'Deleted a staff knowledge article.',
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Knowledge article delete error:', error);
    return NextResponse.json({ error: 'Could not delete the article.' }, { status: 500 });
  }
}
