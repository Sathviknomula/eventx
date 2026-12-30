const express = require('express');
const db = require('../db');
const { hashPassword, verifyPassword } = require('../utils/crypto');
const { normalizeEmail, isValidEmail, cleanString } = require('../utils/validation');
const { signToken, setAuthCookie, clearAuthCookie, requireAuth } = require('../middleware/auth');

const router = express.Router();

// POST /api/auth/signup
router.post('/signup', async (req, res, next) => {
  try {
    const fullName = cleanString(req.body.full_name || req.body.name, 120);
    const email = normalizeEmail(req.body.email);
    const password = String(req.body.password || '');
    const organization = cleanString(req.body.organization, 120);

    if (!fullName || fullName.length < 2) {
      return res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    }

    const existing = await db.users.findByEmail(email);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const passwordHash = hashPassword(password);
    const user = await db.users.create({
      full_name: fullName,
      email,
      password_hash: passwordHash,
      organization,
    });

    const token = signToken(user);
    setAuthCookie(res, token);

    return res.status(201).json({
      user,
      token,
      message: 'Account created successfully.',
    });
  } catch (err) {
    if (err.code === 'DUPLICATE_EMAIL') {
      return res.status(409).json({ error: err.message });
    }
    next(err);
  }
});

// POST /api/auth/login
router.post('/login', async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body.email);
    const password = String(req.body.password || '');

    if (!isValidEmail(email) || !password) {
      return res.status(400).json({ error: 'Please enter both a valid email and password.' });
    }

    const userRow = await db.users.findByEmail(email);
    if (!userRow || !verifyPassword(password, userRow.password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const { password_hash, ...user } = userRow;
    const token = signToken(user);
    setAuthCookie(res, token);

    return res.json({
      user,
      token,
      message: 'Logged in successfully.',
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/logout
router.post('/logout', (_req, res) => {
  clearAuthCookie(res);
  return res.json({ message: 'Logged out successfully.' });
});

// GET /api/auth/me
router.get('/me', requireAuth, (req, res) => {
  return res.json({ user: req.user });
});

// PATCH /api/auth/me
router.patch('/me', requireAuth, async (req, res, next) => {
  try {
    const fullName =
      req.body.full_name !== undefined
        ? cleanString(req.body.full_name, 120)
        : req.user.full_name;
    const organization =
      req.body.organization !== undefined
        ? cleanString(req.body.organization, 120)
        : req.user.organization || '';

    if (!fullName || fullName.length < 2) {
      return res.status(400).json({ error: 'Full name must be at least 2 characters.' });
    }

    const updated = await db.users.update(req.user.id, {
      full_name: fullName,
      organization,
    });

    return res.json({ user: updated, message: 'Profile updated.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
