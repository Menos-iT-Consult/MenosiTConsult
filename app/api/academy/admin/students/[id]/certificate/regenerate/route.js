import { NextResponse } from 'next/server';
import fs from 'node:fs/promises';
import path from 'node:path';

const academy = require('../../../../../../../../backend/academy-db');
const staffAuth = require('../../../../../../../../lib/academy-staff');
const storage = require('../../../../../../../../backend/academy-r2');
const {
  BUNDLED_TEMPLATE_KEY,
  createCertificatePdf,
} = require('../../../../../../../../lib/academy-certificates');
const { createCertificateVerificationToken } = require('../../../../../../../../lib/academy-certificate-verification');
const { getAcademySiteUrl } = require('../../../../../../../../lib/academy-site-url');
const { noDbErrorResponse } = require('../../../../../../../../lib/api-helpers');

async function removeGeneratedDocument(key) {
  try {
    await storage.deletePrivatePdf(key);
  } catch (error) {
    console.error('Academy regenerated certificate cleanup failed:', error);
  }
}

export async function POST(request, { params }) {
  let newDocumentKey = '';
  try {
    const gate = await staffAuth.requireAdministrator(request);
    if (gate.error) return NextResponse.json({ error: gate.error }, { status: gate.status });
    if (!storage.certificateStorageEnabled()) {
      return NextResponse.json({ error: 'Private Academy certificate storage is not configured.' }, { status: 503 });
    }

    const { id } = await params;
    const student = await academy.getStudent(id);
    if (!student) return NextResponse.json({ error: 'Student not found.' }, { status: 404 });
    if (student.status !== 'active' || !student.studentId || !student.programId) {
      return NextResponse.json({ error: 'Only active students with an assigned Student ID and program can receive a certificate.' }, { status: 409 });
    }

    const certificate = await academy.getStudentCertificate(student.id);
    if (!certificate) {
      return NextResponse.json({ error: 'No certificate has been issued to this student.' }, { status: 404 });
    }
    const completedCourses = await academy.listStudentCompletedCourses(student.id, student.programId);
    if (completedCourses.length === 0) {
      return NextResponse.json({ error: 'The student must pass at least one course before the certificate can be refreshed.' }, { status: 409 });
    }

    const verification = createCertificateVerificationToken();
    const verificationUrl = `${getAcademySiteUrl(request)}/academy/certificate/verify/${verification.token}`;
    const templateBytes = await fs.readFile(path.join(process.cwd(), ...BUNDLED_TEMPLATE_KEY.split('/')));
    const displayIssueDate = new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(`${certificate.issueDate}T00:00:00.000Z`));
    const pdfBytes = await createCertificatePdf(templateBytes, {
      studentName: certificate.studentName,
      programName: certificate.programName,
      issueDate: displayIssueDate,
      completedCourses,
      verificationUrl,
    });

    const stored = await storage.putPrivatePdf(pdfBytes, 'issued');
    newDocumentKey = stored.key;
    const updated = await academy.updateStudentCertificateDocument({
      studentId: student.id,
      previousDocumentKey: certificate.documentKey,
      templateKey: BUNDLED_TEMPLATE_KEY,
      documentKey: newDocumentKey,
      verificationTokenHash: verification.tokenHash,
    });
    if (!updated) {
      await removeGeneratedDocument(newDocumentKey);
      newDocumentKey = '';
      return NextResponse.json({ error: 'The certificate changed while it was being refreshed. Reload and try again.' }, { status: 409 });
    }

    newDocumentKey = '';
    await removeGeneratedDocument(certificate.documentKey);
    return NextResponse.json({
      certificate: {
        certificateNumber: updated.certificateNumber,
        studentName: updated.studentName,
        programName: updated.programName,
        issueDate: updated.issueDate,
        issuedAt: updated.issuedAt,
      },
    }, { status: 200 });
  } catch (error) {
    if (newDocumentKey) await removeGeneratedDocument(newDocumentKey);
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Academy certificate regeneration error:', error);
    return NextResponse.json({ error: 'Could not refresh the certificate.' }, { status: 500 });
  }
}
