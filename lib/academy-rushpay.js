const crypto = require('node:crypto');

const RUSHPAY_API_BASE = 'https://core.rushpay.cash';

function getAcademyRushPayConfigurationError(env = process.env) {
  if (!String(env.RUSHPAY_API_KEY || '').trim()) {
    return 'RushPay is not configured. Set RUSHPAY_API_KEY.';
  }
  if (!String(env.RUSHPAY_APP_ID || '').trim()) {
    return 'RushPay is not configured. Set RUSHPAY_APP_ID.';
  }
  return null;
}

function extractPaymentReference(payload) {
  const candidates = [
    payload?.data?.payment_reference,
    payload?.data?.paymentReference,
    payload?.data?.reference,
    payload?.payment_reference,
    payload?.paymentReference,
  ];
  return candidates.find((value) => typeof value === 'string' && value.trim())?.trim() || '';
}

function extractWidgetSessionToken(payload) {
  const candidates = [
    payload?.data?.widget_session_token,
    payload?.data?.widgetSessionToken,
    payload?.data?.token,
  ];
  return candidates.find((value) => typeof value === 'string' && value.trim())?.trim() || '';
}

async function createRushPayPayment({ amount, externalRef, description, returnUrl, callbackUrl, env = process.env, fetchImpl = fetch }) {
  const configurationError = getAcademyRushPayConfigurationError(env);
  if (configurationError) throw Object.assign(new Error(configurationError), { code: 'RUSHPAY_NOT_CONFIGURED' });
  const response = await fetchImpl(`${RUSHPAY_API_BASE}/api/v1/merchant/payments/create`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-API-Key': String(env.RUSHPAY_API_KEY).trim(),
      'X-RushPay-App-ID': String(env.RUSHPAY_APP_ID).trim(),
      'Idempotency-Key': externalRef,
    },
    body: JSON.stringify({
      amount: String(amount),
      description: String(description || 'MITA Academy payment').slice(0, 250),
      metadata: { external_reference: externalRef, platform: 'MITA Academy' },
      return_url: returnUrl,
      callback_url: callbackUrl,
    }),
    signal: AbortSignal.timeout(15000),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.message || payload.error || `RushPay returned HTTP ${response.status}.`);
  }
  const paymentReference = extractPaymentReference(payload);
  if (!paymentReference) throw new Error('RushPay did not return a payment reference.');
  return { paymentReference, payload };
}

async function createRushPayWidgetSession({ paymentReference, env = process.env, fetchImpl = fetch }) {
  const configurationError = getAcademyRushPayConfigurationError(env);
  if (configurationError) throw Object.assign(new Error(configurationError), { code: 'RUSHPAY_NOT_CONFIGURED' });
  const response = await fetchImpl(`${RUSHPAY_API_BASE}/api/v1/merchant/payments/widget-session`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-API-Key': String(env.RUSHPAY_API_KEY).trim(),
      'X-RushPay-App-ID': String(env.RUSHPAY_APP_ID).trim(),
    },
    body: JSON.stringify({ payment_reference: paymentReference }),
    signal: AbortSignal.timeout(15000),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.message || payload.error || `RushPay returned HTTP ${response.status}.`);
  const widgetSessionToken = extractWidgetSessionToken(payload);
  if (!widgetSessionToken) throw new Error('RushPay did not return a widget session token.');
  return { widgetSessionToken, payload };
}

async function getRushPayPaymentStatus({ paymentReference, env = process.env, fetchImpl = fetch }) {
  const configurationError = getAcademyRushPayConfigurationError(env);
  if (configurationError) throw Object.assign(new Error(configurationError), { code: 'RUSHPAY_NOT_CONFIGURED' });
  const url = new URL(`${RUSHPAY_API_BASE}/api/v1/merchant/payments/status`);
  url.searchParams.set('payment_reference', paymentReference);
  const response = await fetchImpl(url, {
    headers: {
      'X-API-Key': String(env.RUSHPAY_API_KEY).trim(),
      'X-RushPay-App-ID': String(env.RUSHPAY_APP_ID).trim(),
    },
    signal: AbortSignal.timeout(15000),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.message || payload.error || `RushPay returned HTTP ${response.status}.`);
  return payload;
}

function verifyRushPayWebhook(rawBody, signatureHeader, secret) {
  if (!secret || !signatureHeader || !/^[\da-f]{64}$/i.test(signatureHeader)) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const supplied = Buffer.from(signatureHeader, 'hex');
  const actual = Buffer.from(expected, 'hex');
  return supplied.length === actual.length && crypto.timingSafeEqual(actual, supplied);
}

module.exports = {
  getAcademyRushPayConfigurationError,
  extractPaymentReference,
  extractWidgetSessionToken,
  createRushPayPayment,
  createRushPayWidgetSession,
  getRushPayPaymentStatus,
  verifyRushPayWebhook,
};
