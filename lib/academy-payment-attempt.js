const MOOLRE_ATTEMPT_TIMEOUT_MS = 10 * 60 * 1000;

function isMoolreAttemptExpired(attempt, now = Date.now()) {
  if (!attempt?.created_at) return false;
  const createdAt = new Date(attempt.created_at).getTime();
  return Number.isFinite(createdAt) &&
    now - createdAt >= MOOLRE_ATTEMPT_TIMEOUT_MS &&
    ['initiating', 'otp_required', 'pending'].includes(attempt.status);
}

module.exports = { MOOLRE_ATTEMPT_TIMEOUT_MS, isMoolreAttemptExpired };
