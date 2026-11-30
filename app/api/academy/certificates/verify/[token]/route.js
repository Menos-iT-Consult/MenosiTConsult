import { NextResponse } from 'next/server';

const academy = require('../../../../../../backend/academy-db');
const { hashCertificateVerificationToken } = require('../../../../../../lib/academy-certificate-verification');
const { noDbErrorResponse } = require('../../../../../../lib/api-helpers');

export async function GET(request, { params }) {
  try {
    const { token } = await params;
    const tokenHash = hashCertificateVerificationToken(token);
    if (!tokenHash) {
      return NextResponse.json({ valid: false }, { headers: { 'Cache-Control': 'no-store' } });
    }

    const certificate = await academy.getStudentCertificateByVerificationTokenHash(tokenHash);
    if (!certificate) {
      return NextResponse.json({ valid: false }, { headers: { 'Cache-Control': 'no-store' } });
    }

    return NextResponse.json(
      { valid: true, certificate },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Academy certificate verification error:', error);
    return NextResponse.json({ error: 'Could not verify this certificate.' }, { status: 500 });
  }
}
