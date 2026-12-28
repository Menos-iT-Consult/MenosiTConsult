import { NextResponse } from 'next/server';

const db = require('../../../../../backend/db');
const { requireAuth } = require('../../../../../lib/require-auth');
const { noDbErrorResponse } = require('../../../../../lib/api-helpers');
const { validateStaffKnowledgeArticle } = require('../../../../../lib/staff-portal-tools');
const { newId } = require('../../../../../lib/manage-helpers');

export async function GET(request) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    return NextResponse.json(await db.listStaffKnowledgeArticles(true));
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Admin knowledge base load error:', error);
    return NextResponse.json({ error: 'Could not load knowledge articles.' }, { status: 500 });
  }
}

export async function POST(request) {
  if (!(await requireAuth(request))) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  try {
    const body = await request.json().catch(() => null);
    const validated = validateStaffKnowledgeArticle(body);
    if (validated.error) return NextResponse.json({ error: validated.error }, { status: 400 });
    const article = await db.saveStaffKnowledgeArticle({
      id: String(body?.id || newId('staff-knowledge')),
      ...validated.article,
      updatedBy: 'Administrator',
    });
    await db.recordStaffAuditLog({
      actorType: 'admin', actorName: 'Administrator',
      action: body?.id ? 'knowledge.updated' : 'knowledge.created',
      entityType: 'knowledge_article', entityId: article.id,
      summary: `${body?.id ? 'Updated' : 'Created'} knowledge article “${article.title}”.`,
      metadata: { version: article.version },
    });
    return NextResponse.json(article, { status: body?.id ? 200 : 201 });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Knowledge article save error:', error);
    return NextResponse.json({ error: 'Could not save the knowledge article.' }, { status: 500 });
  }
}
