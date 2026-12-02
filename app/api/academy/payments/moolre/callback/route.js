import { NextResponse } from 'next/server';

export const runtime = 'nodejs';

const academy = require('../../../../../../backend/academy-db');
const {
  getAcademyMoolreCallbackConfigurationError,
  parseMoolreCallbackOutcome,
  verifyMoolreSignature,
} = require('../../../../../../lib/academy-moolre');
const { noDbErrorResponse } = require('../../../../../../lib/api-helpers');

const MAX_CALLBACK_BYTES = 32 * 1024;

async function readRawBody(request) {
  if (!request.body) return Buffer.alloc(0);
  const reader = request.body.getReader();
  const chunks = [];
  let length = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > MAX_CALLBACK_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks, length);
}

export async function POST(request) {
  const configurationError = getAcademyMoolreCallbackConfigurationError();
  if (configurationError) {
    console.error(configurationError);
    return NextResponse.json({ error: 'Payment callback is not configured.' }, { status: 503 });
  }

  try {
    const rawBody = await readRawBody(request);
    if (rawBody === null) {
      return NextResponse.json({ error: 'Callback payload is too large.' }, { status: 413 });
    }
    const signature = request.headers.get('x-moolre-signature');
    if (!verifyMoolreSignature(
      rawBody,
      signature,
      process.env.ACADEMY_MOOLRE_WALLET_SECRET
    )) {
      return NextResponse.json({ error: 'Invalid Moolre callback signature.' }, { status: 400 });
    }

    let payload;
    try {
      payload = JSON.parse(rawBody.toString('utf8'));
    } catch {
      return NextResponse.json({ error: 'Invalid Moolre callback payload.' }, { status: 400 });
    }

    const externalRef = typeof payload?.data?.externalref === 'string'
      ? payload.data.externalref.trim()
      : '';
    if (!externalRef || externalRef.length > 200) {
      console.error('Signed Moolre callback has no valid external reference.');
      return NextResponse.json({ received: true, ignored: true });
    }
    const expectedAccount = String(process.env.ACADEMY_MOOLRE_ACCOUNT_NUMBER || '').trim();
    if (String(payload?.data?.accountnumber || '').trim() !== expectedAccount) {
      console.error('Signed Moolre callback account number did not match the Academy wallet.');
      return NextResponse.json({ received: true, ignored: true });
    }

    const outcome = parseMoolreCallbackOutcome(payload);
    if (!outcome) {
      console.error('Signed Moolre callback contained an unrecognized payment outcome.');
      return NextResponse.json({ received: true, ignored: true });
    }

    const eventId = typeof payload.event_id === 'string' && payload.event_id.trim()
      ? payload.event_id
      : request.headers.get('x-moolre-event-id');
    const result = await academy.processMoolrePaymentOutcome({
      eventId,
      externalRef,
      outcome,
      data: payload.data,
      message: payload.message,
    });

    if (['unknown_attempt', 'transaction_mismatch', 'invoice_missing', 'invalid_outcome'].includes(result.result)) {
      console.error(`Signed Moolre callback ignored: ${result.result}.`);
    }
    return NextResponse.json({ received: true, result: result.result }, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Academy Moolre callback processing error:', error);
    return NextResponse.json({ error: 'Could not process Moolre callback.' }, { status: 500 });
  }
}
