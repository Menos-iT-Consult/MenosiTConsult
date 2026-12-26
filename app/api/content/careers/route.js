import { NextResponse } from 'next/server';

const db = require('../../../../backend/db');
const mailer = require('../../../../backend/mailer');
const { noDbErrorResponse, requireDbResponse } = require('../../../../lib/api-helpers');
const {
  MAX_RESUME_BYTES,
  validateCareerApplication,
  validateCareerResume,
} = require('../../../../lib/careers');
const { newId } = require('../../../../lib/manage-helpers');

export async function GET() {
  if (!db.pool) return requireDbResponse();
  try {
    await db.purgeExpiredCareerApplications();
    const postings = await db.listCareerPostings({ publicOnly: true });
    return NextResponse.json(postings, {
      headers: { 'Cache-Control': 'public, max-age=60, s-maxage=300' },
    });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Public careers listing error:', error);
    return NextResponse.json({ error: 'Could not load career opportunities.' }, { status: 500 });
  }
}

export async function POST(request) {
  if (!db.pool) return requireDbResponse();
  const contentLength = Number(request.headers.get('content-length'));
  if (Number.isFinite(contentLength) && contentLength > MAX_RESUME_BYTES + 64 * 1024) {
    return NextResponse.json({ error: 'Application uploads must be 4 MB or smaller.' }, { status: 413 });
  }

  try {
    if (!request.headers.get('content-type')?.toLowerCase().startsWith('multipart/form-data;')) {
      return NextResponse.json({ error: 'Submit the application using the provided form.' }, { status: 415 });
    }
    const form = await request.formData();
    const raw = {
      postingId: form.get('postingId'),
      name: form.get('name'),
      email: form.get('email'),
      phone: form.get('phone'),
      coverLetter: form.get('coverLetter'),
      consent: form.get('consent') === 'true',
    };
    const validated = validateCareerApplication(raw);
    if (validated.error) return NextResponse.json({ error: validated.error }, { status: 400 });

    const resume = form.get('resume');
    let resumeFilename = '';
    let resumeContentType = '';
    let resumeBytes = null;
    if (resume && typeof resume !== 'string' && resume.name) {
      if (!resume.size || resume.size > MAX_RESUME_BYTES) {
        return NextResponse.json({ error: 'Resume files must be between 1 byte and 4 MB.' }, { status: 400 });
      }
      const bytes = Buffer.from(await resume.arrayBuffer());
      const checked = validateCareerResume(resume.name, bytes);
      if (checked.error) return NextResponse.json({ error: checked.error }, { status: 400 });
      resumeFilename = checked.filename;
      resumeContentType = checked.contentType;
      resumeBytes = bytes;
    }

    const created = await db.createCareerApplication({
      ...validated.application,
      id: newId('career-app'),
      resumeFilename,
      resumeContentType,
      resumeBytes,
    });
    if (!created) {
      return NextResponse.json({ error: 'This opportunity is no longer accepting applications.' }, { status: 409 });
    }

    const confirmation = await mailer.sendCareerApplicationConfirmation({
      name: validated.application.name,
      email: validated.application.email,
      postingTitle: created.postingTitle,
    });
    if (!confirmation.ok) {
      console.warn(
        '[careers] application saved but confirmation email was not sent:',
        confirmation.error
      );
    }

    return NextResponse.json({
      success: true,
      message: confirmation.ok
        ? 'Your application has been submitted. A confirmation email has been sent.'
        : 'Your application has been submitted, but we could not send a confirmation email. Please check your email address and contact us if needed.',
      confirmationEmailSent: confirmation.ok,
    }, { status: 201 });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Career application submission error:', error);
    return NextResponse.json({ error: 'Could not submit your application.' }, { status: 500 });
  }
}
