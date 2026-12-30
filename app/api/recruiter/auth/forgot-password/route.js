import { NextResponse } from 'next/server';

const crypto = require('node:crypto');
const db = require('../../../../../backend/db');
const mailer = require('../../../../../backend/mailer');
const { noDbErrorResponse } = require('../../../../../lib/api-helpers');
const { getRecruiterSiteUrl } = require('../../../../../lib/recruiter-site-url');
const { newId } = require('../../../../../lib/manage-helpers');

export async function POST(request) {
  try {
    const email = String((await request.json().catch(() => ({}))).email || '').trim().toLowerCase();
    if (email) {
      const token = crypto.randomBytes(32).toString('hex');
      const account = await db.createPortalPasswordReset({
        accountType: 'recruiter', email, id: newId('recruiter-password-reset'),
        tokenHash: crypto.createHash('sha256').update(token).digest('hex'),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      });
      if (account) {
        const resetUrl = new URL(`/recruiter/reset-password?token=${encodeURIComponent(token)}`, getRecruiterSiteUrl(request)).toString();
        await mailer.sendPortalPasswordResetEmail({ to: account.email, name: account.name, resetUrl, portalLabel: 'recruiter' });
      }
    }
    return NextResponse.json({ success: true, message: 'If an active account exists for that email, a reset link has been sent.' });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    return NextResponse.json({ error: 'Could not process the password reset request.' }, { status: 500 });
  }
}
