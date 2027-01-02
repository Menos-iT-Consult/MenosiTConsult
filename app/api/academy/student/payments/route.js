import { NextResponse } from 'next/server';
import crypto from 'node:crypto';

const academy = require('../../../../../backend/academy-db');
const auth = require('../../../../../lib/academy-auth');
const { normalizeGhanaRecipient } = require('../../../../../lib/academy-sms');
const {
  getAcademyMoolreConfigurationError,
  normalizeMoolreNetwork,
  isSuccessfulMoolrePrompt,
  isMoolreOtpRequired,
  isMoolrePhoneVerified,
  isMoolreDuplicateReference,
  requestMoolrePayment,
} = require('../../../../../lib/academy-moolre');
const { noDbErrorResponse } = require('../../../../../lib/api-helpers');
const academySettings = require('../../../../../lib/academy-site-settings');
const {
  getAcademyRushPayConfigurationError,
  createRushPayPayment,
  createRushPayWidgetSession,
} = require('../../../../../lib/academy-rushpay');

const UNKNOWN_OUTCOME_CODES = new Set([
  'PY01', 'PY02', 'TR01', 'TR02', 'TP11', 'TP18',
  'APY10', 'APY16', 'ASL06', 'IS30', 'SYS500',
]);

async function getActiveStudent(request) {
  const studentId = auth.getStudentId(request);
  if (!studentId) return null;
  const student = await academy.getStudent(studentId);
  return student?.status === 'active' ? student : null;
}

function providerMessage(response, fallback) {
  const message = typeof response?.message === 'string'
    ? response.message.replace(/[\r\n]/g, ' ').trim()
    : '';
  return message ? message.slice(0, 250) : fallback;
}

function createExternalReference() {
  return `MITA-${Date.now().toString(36)}-${crypto.randomBytes(12).toString('hex')}`;
}

export async function GET(request) {
  try {
    const student = await getActiveStudent(request);
    if (!student) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
    const [invoices, payments] = await Promise.all([
      academy.listInvoices({ studentId: student.id }),
      academy.listStudentPayments(student.id),
    ]);
    const gatewaySetting = await academy.getAcademySetting('site_contact');
    const gateway = academySettings.normalizeAcademySiteSettings(gatewaySetting).paymentGateway;
    return NextResponse.json({ invoices, ...payments, paymentGateway: gateway }, {
      headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Academy student payments error:', error);
    return NextResponse.json({ error: 'Could not load payment history.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const student = await getActiveStudent(request);
    if (!student) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Provide a valid payment request.' }, { status: 400 });
    }

    const gatewaySetting = await academy.getAcademySetting('site_contact');
    const gateway = academySettings.normalizeAcademySiteSettings(gatewaySetting).paymentGateway;
    if (gateway === 'rushpay') {
      const invoiceId = typeof body.invoiceId === 'string' ? body.invoiceId.trim() : '';
      const invoice = invoiceId ? await academy.getInvoice(invoiceId) : null;
      if (!invoice || invoice.student_id !== student.id || invoice.paid) {
        return NextResponse.json({ error: 'Invoice not found, already paid, or not assigned to your account.' }, { status: 404 });
      }
      const configurationError = getAcademyRushPayConfigurationError();
      if (configurationError) return NextResponse.json({ error: configurationError }, { status: 503 });
      const externalRef = createExternalReference();
      const origin = new URL(request.url).origin;
      try {
        const rushpay = await createRushPayPayment({
          amount: String(invoice.amount),
          externalRef,
          description: `MITA Academy: ${invoice.title || 'Invoice'}`,
          returnUrl: `${origin}/academy/fees?payment=rushpay&reference=${encodeURIComponent(externalRef)}`,
          callbackUrl: `${origin}/api/academy/payments/rushpay/callback`,
        });
        const widget = await createRushPayWidgetSession({ paymentReference: rushpay.paymentReference });
        await academy.createRushPayPaymentAttempt(student.id, invoiceId, {
          externalRef,
          paymentReference: rushpay.paymentReference,
          amount: invoice.amount,
        });
        return NextResponse.json({
          gateway: 'rushpay',
          paymentReference: rushpay.paymentReference,
          widgetSessionToken: widget.widgetSessionToken,
          message: 'RushPay checkout is ready.',
        });
      } catch (rushpayError) {
        if (rushpayError.code === 'RUSHPAY_NOT_CONFIGURED') {
          return NextResponse.json({ error: rushpayError.message }, { status: 503 });
        }
        console.error('RushPay checkout creation error:', rushpayError);
        return NextResponse.json({
          error: rushpayError.message || 'Could not start RushPay checkout.',
        }, { status: 502 });
      }
    }

    const configurationError = getAcademyMoolreConfigurationError();
    if (configurationError) return NextResponse.json({ error: configurationError }, { status: 503 });

    const otpAttempt = typeof body.attemptId === 'string' && body.attemptId.trim();
    let attempt;
    let otpCode = '';
    if (otpAttempt) {
      const attemptId = body.attemptId.trim();
      if (attemptId.length > 200) {
        return NextResponse.json({ error: 'Payment attempt not found.' }, { status: 404 });
      }
      otpCode = typeof body.otpCode === 'string' ? body.otpCode.trim() : '';
      if (!/^\d{1,12}$/.test(otpCode)) {
        return NextResponse.json({ error: 'Enter the verification code sent to your phone.' }, { status: 400 });
      }
      attempt = await academy.getStudentMoolrePaymentAttempt(student.id, attemptId);
      if (!attempt) return NextResponse.json({ error: 'Payment attempt not found.' }, { status: 404 });
      if (attempt.status !== 'otp_required') {
        return NextResponse.json({ error: 'This payment attempt is not waiting for a verification code.' }, { status: 409 });
      }
    } else {
      const invoiceId = typeof body.invoiceId === 'string' ? body.invoiceId.trim() : '';
      const network = normalizeMoolreNetwork(body.network);
      if (!invoiceId || invoiceId.length > 200 || !network) {
        return NextResponse.json({ error: 'Choose an invoice and a supported Mobile Money network.' }, { status: 400 });
      }
      const momoNumber = typeof body.momoNumber === 'string' ? body.momoNumber.trim() : '';
      const payer = momoNumber.length <= 30 ? normalizeGhanaRecipient(momoNumber) : null;
      if (!payer) {
        return NextResponse.json({
          error: 'Enter a valid Ghanaian Mobile Money number to receive the payment prompt.',
        }, { status: 400 });
      }
      const invoice = await academy.getInvoice(invoiceId);
      if (!invoice || invoice.student_id !== student.id || invoice.paid) {
        return NextResponse.json({ error: 'Invoice not found, already paid, or not assigned to your account.' }, { status: 404 });
      }
      const created = await academy.createMoolrePaymentAttempt(student.id, invoiceId, {
        externalRef: createExternalReference(),
        amount: invoice.amount,
        payer,
        network,
      });
      if (created.error === 'invoice_unavailable') {
        return NextResponse.json({ error: 'Invoice not found, already paid, or not assigned to your account.' }, { status: 404 });
      }
      if (created.error === 'invoice_amount_invalid') {
        return NextResponse.json({ error: 'The invoice amount is not a valid GHS payment amount.' }, { status: 400 });
      }
      if (created.error === 'payment_already_received') {
        return NextResponse.json({
          error: 'A payment was already received for this invoice, but it needs Academy reconciliation before another payment can be made.',
        }, { status: 409 });
      }
      attempt = created.attempt;
      if (!created.created && attempt.status !== 'initiating') {
        return NextResponse.json({
          attempt,
          message: attempt.status === 'otp_required'
            ? 'Enter the verification code sent to your phone to continue this payment.'
            : 'A payment request is already in progress for this invoice.',
        });
      }
    }

    let result;
    try {
      result = await requestMoolrePayment({
        network: attempt.network,
        payer: attempt.payer,
        amount: attempt.amount,
        externalRef: attempt.external_ref,
        otpCode,
      });
    } catch (error) {
      if (error.code === 'MOOLRE_NOT_CONFIGURED') {
        return NextResponse.json({ error: error.message }, { status: 503 });
      }
      console.error('Academy Moolre payment request failed:', error);
      const updatedAttempt = await academy.updateMoolrePaymentAttempt(attempt.external_ref, {
        status: 'pending',
        failureReason: 'The provider response could not be confirmed. Check for a prompt on your phone.',
      });
      return NextResponse.json({
        attempt: updatedAttempt || attempt,
        message: 'We could not confirm whether Moolre sent the request. Check your phone and wait for the payment status before trying again.',
      }, { status: 202 });
    }

    if (otpCode && isMoolrePhoneVerified(result)) {
      try {
        result = await requestMoolrePayment({
          network: attempt.network,
          payer: attempt.payer,
          amount: attempt.amount,
          externalRef: attempt.external_ref,
          idempotencyPhase: 'verified',
        });
      } catch (error) {
        console.error('Academy Moolre prompt after phone verification failed:', error);
        const updatedAttempt = await academy.updateMoolrePaymentAttempt(attempt.external_ref, {
          status: 'pending',
          failureReason: 'Phone verification succeeded, but the payment prompt response could not be confirmed.',
        });
        return NextResponse.json({
          attempt: updatedAttempt || attempt,
          message: 'Phone verification succeeded. Check your phone for the payment prompt and wait for confirmation before trying again.',
        }, { status: 202 });
      }
    }

    const requestId = typeof result?.meta?.requestid === 'string'
      ? result.meta.requestid.slice(0, 200)
      : null;
    if (isMoolreOtpRequired(result)) {
      const updatedAttempt = await academy.updateMoolrePaymentAttempt(attempt.external_ref, {
        status: 'otp_required',
        requestId,
        failureReason: null,
      });
      return NextResponse.json({
        attempt: updatedAttempt || attempt,
        message: 'Moolre sent a verification code to your Mobile Money number. Enter it to continue.',
      });
    }

    if (isSuccessfulMoolrePrompt(result) || isMoolreDuplicateReference(result)) {
      const updatedAttempt = await academy.updateMoolrePaymentAttempt(attempt.external_ref, {
        status: 'pending',
        requestId,
        failureReason: null,
      });
      return NextResponse.json({
        attempt: updatedAttempt || attempt,
        message: isSuccessfulMoolrePrompt(result)
          ? 'Approve the Mobile Money prompt on your phone. Your invoice will update after Moolre confirms payment.'
          : 'This payment request is already registered. Approve the prompt if it is on your phone; your invoice will update after confirmation.',
      });
    }

    const code = String(result?.code || '');
    const providerStatus = Number(result?.status);
    if (providerStatus === 1 || UNKNOWN_OUTCOME_CODES.has(code)) {
      const updatedAttempt = await academy.updateMoolrePaymentAttempt(attempt.external_ref, {
        status: 'pending',
        requestId,
        failureReason: null,
      });
      return NextResponse.json({
        attempt: updatedAttempt || attempt,
        message: 'Moolre is still processing this payment request. Wait for the prompt or payment result before trying again.',
      }, { status: 202 });
    }

    if (otpCode) {
      return NextResponse.json({
        attempt,
        error: providerMessage(result, 'The verification code was not accepted. Check it and try again.'),
      }, { status: 400 });
    }

    const failureReason = providerMessage(result, 'Moolre could not start this payment.');
    const updatedAttempt = await academy.updateMoolrePaymentAttempt(attempt.external_ref, {
      status: 'failed',
      requestId,
      failureReason,
    });
    return NextResponse.json({
      attempt: updatedAttempt || attempt,
      error: failureReason,
    }, { status: 400 });
  } catch (error) {
    const noDb = noDbErrorResponse(error);
    if (noDb) return noDb;
    console.error('Academy Moolre payment initiation error:', error);
    return NextResponse.json({ error: 'Could not start the Mobile Money payment.' }, { status: 500 });
  }
}
