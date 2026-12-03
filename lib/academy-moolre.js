const crypto = require('crypto');
const { normalizeGhanaRecipient } = require('./academy-sms');
const {
  MOOLRE_ATTEMPT_TIMEOUT_MS,
  isMoolreAttemptExpired,
} = require('./academy-payment-attempt');

const MOOLRE_API_BASE_URLS = Object.freeze({
  sandbox: 'https://sandbox.moolre.com',
  live: 'https://api.moolre.com',
});

const MOOLRE_NETWORKS = new Set(['MTN', 'TELECEL', 'AT']);
const SIGNATURE_TOLERANCE_SECONDS = 5 * 60;

function getAcademyMoolreConfigurationError(env = process.env) {
  const missing = [
    ['ACADEMY_MOOLRE_API_USER', env.ACADEMY_MOOLRE_API_USER],
    ['ACADEMY_MOOLRE_API_PUBKEY', env.ACADEMY_MOOLRE_API_PUBKEY],
    ['ACADEMY_MOOLRE_ACCOUNT_NUMBER', env.ACADEMY_MOOLRE_ACCOUNT_NUMBER],
    ['ACADEMY_MOOLRE_WALLET_SECRET', env.ACADEMY_MOOLRE_WALLET_SECRET],
  ].filter(([, value]) => !String(value || '').trim()).map(([name]) => name);
  if (missing.length) {
    return `Moolre is not configured. Set ${missing.join(', ')}.`;
  }
  const environment = String(env.ACADEMY_MOOLRE_ENV || 'sandbox').trim().toLowerCase();
  if (!Object.hasOwn(MOOLRE_API_BASE_URLS, environment)) {
    return 'ACADEMY_MOOLRE_ENV must be either "sandbox" or "live".';
  }
  return null;
}

function getAcademyMoolreCallbackConfigurationError(env = process.env) {
  const missing = [
    ['ACADEMY_MOOLRE_ACCOUNT_NUMBER', env.ACADEMY_MOOLRE_ACCOUNT_NUMBER],
    ['ACADEMY_MOOLRE_WALLET_SECRET', env.ACADEMY_MOOLRE_WALLET_SECRET],
  ].filter(([, value]) => !String(value || '').trim()).map(([name]) => name);
  return missing.length
    ? `Moolre callbacks are not configured. Set ${missing.join(', ')}.`
    : null;
}

function decimalToMinorUnits(value) {
  const text = String(value ?? '').trim();
  const match = /^(0|[1-9]\d*)(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) return null;
  const whole = Number(match[1]);
  const fraction = Number((match[2] || '').padEnd(2, '0'));
  if (!Number.isSafeInteger(whole)) return null;
  const minorUnits = whole * 100 + fraction;
  return Number.isSafeInteger(minorUnits) ? minorUnits : null;
}

function formatMinorUnits(minorUnits) {
  if (!Number.isSafeInteger(minorUnits) || minorUnits < 0) return null;
  return `${Math.floor(minorUnits / 100)}.${String(minorUnits % 100).padStart(2, '0')}`;
}

function isSuccessfulMoolrePrompt(response) {
  return Number(response?.status) === 1 && response?.code === 'TR099';
}

function isMoolreOtpRequired(response) {
  return Number(response?.status) === 1 && response?.code === 'TP14';
}

function isMoolrePhoneVerified(response) {
  const message = String(response?.message || '').toLowerCase();
  return Number(response?.status) === 1 && (
    response?.code === 'TP15' ||
    (message.includes('verification was successful') && message.includes('re-initiate'))
  );
}

function isMoolreDuplicateReference(response) {
  return response?.code === 'TP13';
}

function parseMoolreCallbackOutcome(payload) {
  const status = Number(payload?.status);
  const rawTxStatus = payload?.data?.txstatus;
  if (rawTxStatus === undefined || rawTxStatus === null || rawTxStatus === '') return null;
  const txstatus = Number(rawTxStatus);
  if (status === 1 && payload?.code === 'P01' && txstatus === 1) return 'succeeded';
  if (status === 0 && payload?.code === 'P02' && txstatus === 2) return 'failed';
  if (txstatus === 0 && (rawTxStatus === 0 || rawTxStatus === '0')) return 'pending';
  return null;
}

function normalizeMoolreNetwork(network) {
  if (typeof network !== 'string') return null;
  const normalized = String(network || '').trim().toUpperCase().replace(/[\s_-]+/g, '');
  if (normalized === 'MTN') return 'MTN';
  if (normalized === 'TELECEL' || normalized === 'TELECELCASH') return 'TELECEL';
  if (normalized === 'AT' || normalized === 'ATMONEY' || normalized === 'AIRTELTIGO' || normalized === 'AIRTELTIGOMONEY') return 'AT';
  return null;
}

function validateMoolreSuccess(attempt, data) {
  const transactionId = typeof data?.transactionid === 'string'
    ? data.transactionid.trim()
    : '';
  const actualAmount = decimalToMinorUnits(data?.amount);
  const expectedAmount = decimalToMinorUnits(attempt?.amount);
  const payer = normalizeGhanaRecipient(data?.payer);
  const network = normalizeMoolreNetwork(data?.payernetwork);
  if (!transactionId || transactionId.length > 200) {
    return { valid: false, reason: 'missing_transaction_id' };
  }
  if (actualAmount === null || actualAmount !== expectedAmount) {
    return { valid: false, reason: 'amount_mismatch' };
  }
  if (!payer || payer !== attempt?.payer) {
    return { valid: false, reason: 'payer_mismatch' };
  }
  if (!network || network !== attempt?.network) {
    return { valid: false, reason: 'network_mismatch' };
  }
  return { valid: true, transactionId, payer, network };
}

function verifyMoolreSignature(rawBody, signatureHeader, secret, now = Date.now()) {
  const fields = new Map();
  for (const part of String(signatureHeader || '').split(',')) {
    const separator = part.indexOf('=');
    if (separator < 0) continue;
    const key = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();
    if (!fields.has(key)) fields.set(key, []);
    fields.get(key).push(value);
  }

  const timestamps = fields.get('t') || [];
  const signatures = fields.get('v1') || [];
  if (!/^\d+$/.test(timestamps[0] || '') || !secret) return false;
  const timestamp = Number(timestamps[0]);
  if (!Number.isSafeInteger(timestamp) ||
      Math.abs(Math.floor(now / 1000) - timestamp) > SIGNATURE_TOLERANCE_SECONDS) {
    return false;
  }

  const expected = crypto.createHmac('sha256', secret)
    .update(`${timestamps[0]}.`)
    .update(rawBody)
    .digest();
  return signatures.some((signature) => {
    if (!/^[\da-f]{64}$/i.test(signature)) return false;
    const supplied = Buffer.from(signature, 'hex');
    return supplied.length === expected.length && crypto.timingSafeEqual(expected, supplied);
  });
}

async function requestMoolrePayment({
  network,
  payer,
  amount,
  externalRef,
  otpCode = '',
  idempotencyPhase = 'prompt',
  env = process.env,
  fetchImpl = fetch,
}) {
  const configError = getAcademyMoolreConfigurationError(env);
  if (configError) {
    const error = new Error(configError);
    error.code = 'MOOLRE_NOT_CONFIGURED';
    throw error;
  }
  if (!MOOLRE_NETWORKS.has(network)) throw new Error('Unsupported Moolre Mobile Money network.');
  const minorUnits = decimalToMinorUnits(amount);
  if (minorUnits === null || minorUnits <= 0) throw new Error('Payment amount must be a positive GHS amount.');

  const environment = String(env.ACADEMY_MOOLRE_ENV || 'sandbox').trim().toLowerCase();
  const endpoint = `${MOOLRE_API_BASE_URLS[environment]}/open/transact/payment`;
  const body = {
    type: 1,
    channel: network,
    currency: 'GHS',
    payer,
    amount: formatMinorUnits(minorUnits),
    externalref: externalRef,
    reference: 'MITA Academy fee',
    accountnumber: String(env.ACADEMY_MOOLRE_ACCOUNT_NUMBER).trim(),
  };
  let idempotencyKey = `${externalRef}:${idempotencyPhase === 'verified' ? 'verified-prompt' : 'prompt'}`;
  if (otpCode) {
    body.otpcode = otpCode;
    const otpHash = crypto.createHash('sha256').update(otpCode).digest('hex').slice(0, 24);
    idempotencyKey = `${externalRef}:otp:${otpHash}`;
  }

  const response = await fetchImpl(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-API-USER': String(env.ACADEMY_MOOLRE_API_USER).trim(),
      'X-API-PUBKEY': String(env.ACADEMY_MOOLRE_API_PUBKEY).trim(),
      'Idempotency-Key': idempotencyKey,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error('Moolre returned an unreadable payment response.');
  }
  if (!response.ok && !result?.code) {
    throw new Error(`Moolre returned HTTP ${response.status} without a payment result.`);
  }
  return result;
}

module.exports = {
  getAcademyMoolreConfigurationError,
  getAcademyMoolreCallbackConfigurationError,
  MOOLRE_ATTEMPT_TIMEOUT_MS,
  isMoolreAttemptExpired,
  decimalToMinorUnits,
  formatMinorUnits,
  isSuccessfulMoolrePrompt,
  isMoolreOtpRequired,
  isMoolrePhoneVerified,
  isMoolreDuplicateReference,
  parseMoolreCallbackOutcome,
  normalizeMoolreNetwork,
  validateMoolreSuccess,
  verifyMoolreSignature,
  requestMoolrePayment,
};
