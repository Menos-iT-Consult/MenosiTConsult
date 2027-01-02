import { NextResponse } from 'next/server';

const academy = require('../../../../../../backend/academy-db');
const { noDbErrorResponse } = require('../../../../../../lib/api-helpers');
const { getRushPayPaymentStatus, verifyRushPayWebhook } = require('../../../../../../lib/academy-rushpay');

export async function POST(request) {
  try {
    const rawBody = await request.text();
    const secret = process.env.RUSHPAY_WEBHOOK_SECRET;
    const signature = request.headers.get('x-rushpay-signature');
    if (secret && !verifyRushPayWebhook(rawBody, signature, secret)) {
      return NextResponse.json({ error: 'Invalid webhook signature.' }, { status: 401 });
    }
    const payload = JSON.parse(rawBody || '{}');
    const paymentReference = String(payload?.data?.payment_reference || payload?.data?.reference || payload?.payment_reference || '');
    const externalRef = String(payload?.data?.metadata?.external_reference || payload?.metadata?.external_reference || '');
    if (!paymentReference && !externalRef) return NextResponse.json({ error: 'Payment reference is required.' }, { status: 400 });

    const statusPayload = await getRushPayPaymentStatus({ paymentReference });
    const data = statusPayload?.data || statusPayload || {};
    const completed = data.status === 'completed' && data.paid === true && data.verified === true;
    const failed = data.status === 'failed';
    if (completed) {
      await academy.completeRushPayPayment({
        externalRef: externalRef || paymentReference,
        paymentReference,
        transactionId: String(data.transaction_id || data.provider_reference || paymentReference),
        amount: data.amount,
        payerName: data.customer_name || data.payer_name || '',
      });
      return NextResponse.json({ success: true });
    }
    if (failed) return NextResponse.json({ success: true, failed: true });
    return NextResponse.json({ success: true, pending: true });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('RushPay callback error:', error);
    return NextResponse.json({ error: 'Could not process RushPay callback.' }, { status: 500 });
  }
}
