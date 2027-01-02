import { NextResponse } from 'next/server';

const academy = require('../../../../../../backend/academy-db');
const auth = require('../../../../../../lib/academy-auth');
const { noDbErrorResponse } = require('../../../../../../lib/api-helpers');
const { getRushPayPaymentStatus } = require('../../../../../../lib/academy-rushpay');

export async function GET(request) {
  try {
    const studentId = auth.getStudentId(request);
    if (!studentId) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
    const paymentReference = new URL(request.url).searchParams.get('payment_reference') || '';
    if (!paymentReference) return NextResponse.json({ error: 'Payment reference is required.' }, { status: 400 });
    const attempt = await academy.getStudentRushPayPaymentAttempt(studentId, paymentReference);
    if (!attempt) return NextResponse.json({ error: 'Payment not found.' }, { status: 404 });
    const payload = await getRushPayPaymentStatus({ paymentReference });
    const data = payload?.data || payload || {};
    if (data.status === 'completed' && data.paid === true && data.verified === true) {
      await academy.completeRushPayPayment({
        externalRef: attempt.external_ref,
        paymentReference,
        transactionId: String(data.transaction_id || data.provider_reference || paymentReference),
        amount: data.amount,
        payerName: data.customer_name || data.payer_name || '',
      });
    }
    return NextResponse.json({ status: data.status || attempt.status, paid: data.paid === true, verified: data.verified === true });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('RushPay status check error:', error);
    return NextResponse.json({ error: 'Could not check RushPay payment status.' }, { status: 500 });
  }
}
