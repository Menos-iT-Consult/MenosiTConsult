const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');

const {
  decimalToMinorUnits,
  formatMinorUnits,
  getAcademyMoolreConfigurationError,
  isMoolreOtpRequired,
  isMoolreAttemptExpired,
  isMoolrePhoneVerified,
  isSuccessfulMoolrePrompt,
  normalizeMoolreNetwork,
  parseMoolreCallbackOutcome,
  requestMoolrePayment,
  validateMoolreSuccess,
  verifyMoolreSignature,
} = require('../lib/academy-moolre');

const configuredEnv = {
  ACADEMY_MOOLRE_API_USER: 'academy-user',
  ACADEMY_MOOLRE_API_PUBKEY: 'public-key',
  ACADEMY_MOOLRE_ACCOUNT_NUMBER: '1000000000001',
  ACADEMY_MOOLRE_WALLET_SECRET: 'wallet-secret',
  ACADEMY_MOOLRE_ENV: 'sandbox',
};

test('Moolre amount conversion uses exact two-decimal minor units', () => {
  assert.equal(decimalToMinorUnits('125'), 12500);
  assert.equal(decimalToMinorUnits('125.5'), 12550);
  assert.equal(decimalToMinorUnits('125.05'), 12505);
  assert.equal(decimalToMinorUnits('1.001'), null);
  assert.equal(decimalToMinorUnits('1e2'), null);
  assert.equal(formatMinorUnits(12505), '125.05');
});

test('Moolre configuration explicitly requires server credentials and a known environment', () => {
  assert.match(getAcademyMoolreConfigurationError({}), /ACADEMY_MOOLRE_API_USER/);
  assert.match(
    getAcademyMoolreConfigurationError({ ...configuredEnv, ACADEMY_MOOLRE_ENV: 'custom' }),
    /sandbox.*live/
  );
  assert.equal(getAcademyMoolreConfigurationError(configuredEnv), null);
});

test('callback signature binds the raw body and rejects stale or modified requests', () => {
  const now = 1_800_000_000_000;
  const timestamp = String(Math.floor(now / 1000));
  const rawBody = Buffer.from('{"status":1}');
  const signature = crypto.createHmac('sha256', 'wallet-secret')
    .update(`${timestamp}.`)
    .update(rawBody)
    .digest('hex');
  const header = `t=${timestamp},v1=${signature}`;

  assert.equal(verifyMoolreSignature(rawBody, header, 'wallet-secret', now), true);
  assert.equal(verifyMoolreSignature(Buffer.from('{"status":0}'), header, 'wallet-secret', now), false);
  assert.equal(verifyMoolreSignature(rawBody, header, 'wrong-secret', now), false);
  assert.equal(verifyMoolreSignature(rawBody, header, 'wallet-secret', now + 301_000), false);
});

test('callback outcomes require the complete Moolre success or failure combination', () => {
  assert.equal(parseMoolreCallbackOutcome({ status: 1, code: 'P01', data: { txstatus: 1 } }), 'succeeded');
  assert.equal(parseMoolreCallbackOutcome({ status: 0, code: 'P02', data: { txstatus: 2 } }), 'failed');
  assert.equal(parseMoolreCallbackOutcome({ status: 1, code: 'P01', data: { txstatus: 0 } }), 'pending');
  assert.equal(parseMoolreCallbackOutcome({ status: 1, code: 'P01', data: { txstatus: 2 } }), null);
  assert.equal(parseMoolreCallbackOutcome({ status: 1, code: 'P01', data: { txstatus: null } }), null);
});

test('Moolre phone-verification response is recognized before prompting payment', () => {
  assert.equal(isMoolrePhoneVerified({
    status: 1,
    code: 'TP15',
    message: 'Phone number verification was successful.',
  }), true);
  assert.equal(isMoolrePhoneVerified({ status: 0, code: 'TP15' }), false);
});

test('unconfirmed Moolre attempts expire after ten minutes but completed attempts do not', () => {
  const now = Date.parse('2026-12-03T19:00:00.000Z');
  const attempt = {
    created_at: new Date(now - 10 * 60 * 1000).toISOString(),
    status: 'pending',
  };
  assert.equal(isMoolreAttemptExpired(attempt, now), true);
  assert.equal(isMoolreAttemptExpired({ ...attempt, status: 'failed' }, now), false);
  assert.equal(isMoolreAttemptExpired({ status: 'pending' }, now), false);
  assert.equal(isMoolreAttemptExpired({ ...attempt, created_at: new Date(now - 9 * 60 * 1000).toISOString() }, now), false);
});

test('prompt request sends the selected channel and reuses an OTP-specific idempotency key', async () => {
  const requests = [];
  const fetchImpl = async (url, options) => {
    requests.push({ url, options });
    return {
      ok: true,
      json: async () => ({ status: 1, code: requests.length === 1 ? 'TP14' : 'TR099' }),
    };
  };

  const initial = await requestMoolrePayment({
    network: 'MTN', payer: '0241234567', amount: '25.50', externalRef: 'MITA-test-ref',
    env: configuredEnv, fetchImpl,
  });
  const verified = await requestMoolrePayment({
    network: 'MTN', payer: '0241234567', amount: '25.50', externalRef: 'MITA-test-ref',
    otpCode: '123456', env: configuredEnv, fetchImpl,
  });
  await requestMoolrePayment({
    network: 'MTN', payer: '0241234567', amount: '25.50', externalRef: 'MITA-test-ref',
    idempotencyPhase: 'verified', env: configuredEnv, fetchImpl,
  });

  assert.equal(isMoolreOtpRequired(initial), true);
  assert.equal(isSuccessfulMoolrePrompt(verified), true);
  assert.equal(requests[0].url, 'https://sandbox.moolre.com/open/transact/payment');
  assert.equal(JSON.parse(requests[0].options.body).amount, '25.50');
  assert.equal(JSON.parse(requests[1].options.body).otpcode, '123456');
  assert.notEqual(
    requests[0].options.headers['Idempotency-Key'],
    requests[1].options.headers['Idempotency-Key']
  );
  assert.equal(requests[2].options.headers['Idempotency-Key'], 'MITA-test-ref:verified-prompt');
});

test('network names normalize to the supported Moolre channels', () => {
  assert.equal(normalizeMoolreNetwork('MTN'), 'MTN');
  assert.equal(normalizeMoolreNetwork('Telecel Cash'), 'TELECEL');
  assert.equal(normalizeMoolreNetwork('AirtelTigo Money'), 'AT');
  assert.equal(normalizeMoolreNetwork('Unknown'), null);
});

test('successful callback settlement requires matching amount, payer, and network', () => {
  const attempt = { amount: '25.50', payer: '0241234567', network: 'MTN' };
  const payment = {
    amount: '25.50',
    payer: '233241234567',
    payernetwork: 'MTN',
    transactionid: 'moolre-tx-1',
  };
  assert.deepEqual(validateMoolreSuccess(attempt, payment), {
    valid: true,
    transactionId: 'moolre-tx-1',
    payer: '0241234567',
    network: 'MTN',
  });
  assert.equal(validateMoolreSuccess(attempt, { ...payment, amount: '25.49' }).reason, 'amount_mismatch');
  assert.equal(validateMoolreSuccess(attempt, { ...payment, payer: '233201234567' }).reason, 'payer_mismatch');
  assert.equal(validateMoolreSuccess(attempt, { ...payment, payernetwork: 'TELECEL' }).reason, 'network_mismatch');
  assert.equal(validateMoolreSuccess(attempt, { ...payment, transactionid: null }).reason, 'missing_transaction_id');
});
