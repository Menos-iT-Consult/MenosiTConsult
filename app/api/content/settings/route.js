import { NextResponse } from 'next/server';

const db = require('../../../../backend/db');
const { requireDbResponse, noDbErrorResponse } = require('../../../../lib/api-helpers');

const DEFAULT_SETTINGS = {
  contact: {
    email: 'minnahmat50@gmail.com',
    phone: '',
    whatsapp: '',
    location: 'Accra, Greater Accra Region, Ghana',
  },
};

export async function GET() {
  if (!db.pool) return requireDbResponse();
  try {
    const rows = await db.getSettings();
    const stored = {};
    for (const r of rows) stored[r.key] = r.value;
    return NextResponse.json({
      contact: stored.contact || DEFAULT_SETTINGS.contact,
      trustedLogos:
        stored.trustedLogosReviewed === true && Array.isArray(stored.trustedLogos)
          ? stored.trustedLogos
          : [],
    });
  } catch (err) {
    console.error('[content] settings error:', err.message);
    const noDb = noDbErrorResponse(err);
    if (noDb) return noDb;
    return NextResponse.json({ error: 'Failed to load settings.' }, { status: 500 });
  }
}
