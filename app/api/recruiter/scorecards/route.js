import { NextResponse } from 'next/server';

const db = require('../../../../backend/db');
const { noDbErrorResponse } = require('../../../../lib/api-helpers');
const { requireRecruiterSession } = require('../../../../lib/recruiter-portal-auth');
const { newId } = require('../../../../lib/manage-helpers');

export async function GET(request) {
  try {
    const session = await requireRecruiterSession(request, db);
    if (session.error) return NextResponse.json({ error: session.error }, { status: session.status });
    return NextResponse.json(await db.listApplicantScorecards(session.recruiter.id));
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    return NextResponse.json({ error: 'Could not load scorecards.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const session = await requireRecruiterSession(request, db);
    if (session.error) return NextResponse.json({ error: session.error }, { status: session.status });
    const body = await request.json().catch(() => ({}));
    const applicationId = String(body.applicationId || '');
    if (!applicationId || !await db.recruiterCanAccessApplication(session.recruiter.id, applicationId)) {
      return NextResponse.json({ error: 'Applicant not assigned to you.' }, { status: 404 });
    }
    const scores = ['overallScore', 'communicationScore', 'technicalScore', 'cultureScore']
      .map((key) => Number(body[key]));
    if (scores.some((score) => !Number.isInteger(score) || score < 1 || score > 5)) {
      return NextResponse.json({ error: 'Each score must be a whole number from 1 to 5.' }, { status: 400 });
    }
    const recommendation = String(body.recommendation || '');
    if (!['strong_hire', 'hire', 'hold', 'no_hire'].includes(recommendation)) {
      return NextResponse.json({ error: 'Choose a valid recommendation.' }, { status: 400 });
    }
    const scorecard = await db.saveApplicantScorecard({
      id: newId('recruiter-scorecard'),
      applicationId,
      recruiterId: session.recruiter.id,
      overallScore: scores[0],
      communicationScore: scores[1],
      technicalScore: scores[2],
      cultureScore: scores[3],
      recommendation,
      feedback: String(body.feedback || '').trim().slice(0, 5000),
    });
    return NextResponse.json(scorecard, { status: 201 });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    return NextResponse.json({ error: 'Could not save the scorecard.' }, { status: 500 });
  }
}
