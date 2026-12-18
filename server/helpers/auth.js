const jwt = require('jsonwebtoken');
const { getConfig } = require('../db');

function sendSuccess(res, data, status = 200) {
  return res.status(status).json({ ok: true, data });
}

function sendError(res, message, status = 400) {
  return res.status(status).json({ ok: false, error: message });
}

function cleanString(val, maxLen = 255) {
  if (val === null || val === undefined) return '';
  return String(val).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '').trim().slice(0, maxLen);
}

function slugify(val) {
  const s = cleanString(val, 160)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return s || 'item-' + Date.now();
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
}

function isValidIndianPhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  const trimmed = digits.length > 10 && digits.startsWith('91') ? digits.slice(2) : digits;
  return /^[6-9]\d{9}$/.test(trimmed);
}

function requireFields(obj, fields) {
  for (const f of fields) {
    const val = obj?.[f];
    if (val === undefined || val === null || String(val).trim() === '') {
      const err = new Error(`Missing required field: ${f}`);
      err.statusCode = 422;
      throw err;
    }
  }
}

function signToken(user) {
  const { jwtSecret, jwtTtlSeconds } = getConfig();
  return jwt.sign(
    {
      sub: Number(user.id),
      email: user.email,
      role: user.role || 'customer',
      name: user.name || '',
    },
    jwtSecret,
    { expiresIn: jwtTtlSeconds }
  );
}

function extractBearer(req) {
  const header = req.headers.authorization || '';
  const m = header.match(/^Bearer\s+(.+)$/i);
  return m ? m[1].trim() : '';
}

function currentUser(req) {
  const token = extractBearer(req);
  if (!token) return null;
  try {
    return jwt.verify(token, getConfig().jwtSecret);
  } catch {
    return null;
  }
}

function requireUser(req, res, next) {
  const user = currentUser(req);
  if (!user) {
    return sendError(res, 'Authentication required. Please sign in to continue.', 401);
  }
  req.authUser = user;
  return next();
}

function requireAdmin(req, res, next) {
  const user = currentUser(req);
  if (!user || user.role !== 'admin') {
    return sendError(res, 'Admin authentication required.', 403);
  }
  req.authUser = user;
  return next();
}

module.exports = {
  sendSuccess,
  sendError,
  cleanString,
  slugify,
  isValidEmail,
  isValidIndianPhone,
  requireFields,
  signToken,
  currentUser,
  requireUser,
  requireAdmin,
};
