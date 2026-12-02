const express = require('express');
const bcrypt  = require('bcryptjs');
const db      = require('../db');
const academy = require('../academy-db');
const { verifyDatabaseAdmin } = require('../../lib/admin-bootstrap');
const {
  createLoginProtectionKeys,
  getClientIp,
  loginProtectionResponse,
} = require('../../lib/academy-login-rate-limit');
const router  = express.Router();

const PROD        = process.env.NODE_ENV === 'production';
const COOKIE_OPTS = { httpOnly: true, sameSite: 'lax', secure: PROD, maxAge: 8 * 60 * 60 * 1000 };
const CLEAR_OPTS  = { httpOnly: true, sameSite: 'lax', secure: PROD };

async function verifyAdmin(username, password) {
  return verifyDatabaseAdmin(username, password, db.getAdmin);
}

// POST /api/auth/login
router.post('/login', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required.' });
  }
  try {
    if (!process.env.SESSION_SECRET) {
      return res.status(503).json({ error: 'Sign-in is temporarily unavailable.' });
    }

    const protectionKeys = createLoginProtectionKeys({
      accountType: 'admin',
      account: String(username),
      clientIp: getClientIp(req),
      secret: process.env.SESSION_SECRET,
    });
    let protection = null;
    try {
      protection = await academy.reserveAcademyLoginAttempts(protectionKeys);
    } catch (limitError) {
      if (!limitError.noDb) throw limitError;
    }
    if (protection && !protection.allowed) {
      const blocked = loginProtectionResponse(protection.retryAfterSeconds);
      res.set('Retry-After', String(blocked.seconds));
      return res.status(429).json({ error: blocked.message });
    }

    const ok = await verifyAdmin(String(username), password);
    if (!ok) {
      return res.status(401).json({ error: 'Invalid username or password.' });
    }
    res.cookie('admin_auth', 'true', { signed: true, ...COOKIE_OPTS });
    if (protection) await academy.clearAcademyLoginAttempts(protectionKeys);
    res.json({ success: true });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Login failed.' });
  }
});

// POST /api/auth/logout
router.post('/logout', (req, res) => {
  res.clearCookie('admin_auth', CLEAR_OPTS);
  res.json({ success: true });
});

// GET /api/auth/me
router.get('/me', (req, res) => {
  const loggedIn = !!(req.signedCookies && req.signedCookies.admin_auth === 'true');
  res.json({ loggedIn });
});

// PUT /api/auth/password
router.put('/password', async (req, res) => {
  if (!req.signedCookies || req.signedCookies.admin_auth !== 'true') {
    return res.status(401).json({ error: 'Unauthorised' });
  }
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: 'Both current and new passwords are required.' });
  }
  if (newPassword.length < 12) {
    return res.status(400).json({ error: 'New password must be at least 12 characters.' });
  }
  try {
    const admin = await db.getAdmin();
    const match = await bcrypt.compare(currentPassword, admin.passwordHash);
    if (!match) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }
    const newHash = await bcrypt.hash(newPassword, 12);
    await db.updateAdminPassword(newHash);
    res.json({ success: true });
  } catch (err) {
    console.error('Password update error:', err);
    if (err.noDb) {
      return res.status(503).json({ error: err.message });
    }
    res.status(500).json({ error: 'Password update failed.' });
  }
});

module.exports = router;