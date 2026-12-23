const crypto = require('crypto');
const express = require('express');
const bcrypt = require('bcryptjs');
const { getDb, nextId, getConfig } = require('../db');
const {
  cleanString,
  isValidEmail,
  requireFields,
  requireUser,
  sendError,
  sendSuccess,
  signToken,
} = require('../helpers/auth');
const { sendOtpEmail } = require('../helpers/mailer');

const router = express.Router();

function sanitizePasswordVerify(plain, hash) {
  // PHP password_hash(BCRYPT) uses $2y$ prefix while bcryptjs uses $2a$/$2b$
  const normalizedHash = String(hash || '').replace(/^\$2y\$/, '$2a$');
  return bcrypt.compare(plain, normalizedHash);
}

router.post('/auth/send-otp', async (req, res) => {
  try {
    const db = await getDb();
    const config = getConfig();
    requireFields(req.body, ['name', 'email', 'password']);

    const name = cleanString(req.body.name, 120);
    const email = cleanString(req.body.email, 180).toLowerCase();
    const password = String(req.body.password || '');

    if (!isValidEmail(email)) return sendError(res, 'Please enter a valid email address.', 422);
    if (password.length < 6) return sendError(res, 'Password must be at least 6 characters.', 422);

    const existing = await db.collection('users').findOne({ email });
    if (existing) {
      return sendError(res, 'An account with this email already exists. Please Sign In instead.', 409);
    }

    const otp = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
    const otpHash = await bcrypt.hash(otp, 10);

    await db.collection('email_otps').deleteMany({ email, purpose: 'register' });
    await db.collection('email_otps').insertOne({
      id: await nextId(db, 'email_otps'),
      email,
      otp_hash: otpHash,
      purpose: 'register',
      attempts: 0,
      expires_at: new Date(Date.now() + 10 * 60 * 1000),
      created_at: new Date(),
    });

    const mailResult = await sendOtpEmail(email, name, otp);
    const isLocal = config.env === 'local';

    if (!mailResult.sent && !isLocal) {
      return sendError(res, 'Email OTP service is not configured on the server yet. Please configure SMTP settings.', 500);
    }

    const resp = {
      sent: true,
      email,
      expires_in_minutes: 10,
      channel: mailResult.channel,
      message: mailResult.sent
        ? `6-digit verification OTP sent to ${email}.`
        : 'OTP generated in local staging mode (configure SMTP_* in .env for real email delivery).',
    };

    if (isLocal && !mailResult.sent) {
      resp.dev_otp = otp;
    }

    return sendSuccess(res, resp);
  } catch (err) {
    return sendError(res, err.message, err.statusCode || 500);
  }
});

async function handleVerifyRegister(req, res) {
  try {
    const db = await getDb();
    requireFields(req.body, ['name', 'email', 'password', 'otp']);

    const name = cleanString(req.body.name, 120);
    const email = cleanString(req.body.email, 180).toLowerCase();
    const phone = cleanString(req.body.phone || '', 20);
    const password = String(req.body.password || '');
    const otp = String(req.body.otp || '').replace(/\D/g, '');

    if (!isValidEmail(email)) return sendError(res, 'Please enter a valid email address.', 422);
    if (password.length < 6) return sendError(res, 'Password must be at least 6 characters.', 422);
    if (otp.length !== 6) return sendError(res, 'Please enter the 6-digit OTP sent to your email.', 422);

    const existing = await db.collection('users').findOne({ email });
    if (existing) {
      return sendError(res, 'An account with this email already exists. Please Sign In.', 409);
    }

    const otpRow = await db.collection('email_otps').findOne(
      { email, purpose: 'register' },
      { sort: { id: -1 } }
    );
    if (!otpRow) return sendError(res, 'No OTP request found for this email. Please click Send OTP again.', 422);
    if (new Date(otpRow.expires_at).getTime() < Date.now()) {
      return sendError(res, 'OTP has expired. Please request a new OTP.', 422);
    }
    if (Number(otpRow.attempts || 0) >= 5) {
      return sendError(res, 'Too many invalid OTP attempts. Please request a new OTP.', 429);
    }

    const matched = await sanitizePasswordVerify(otp, otpRow.otp_hash);
    if (!matched) {
      await db.collection('email_otps').updateOne({ _id: otpRow._id }, { $inc: { attempts: 1 } });
      return sendError(res, 'Invalid OTP code. Please check your email and try again.', 422);
    }

    const hash = await bcrypt.hash(password, 10);
    const userId = await nextId(db, 'users');
    await db.collection('email_otps').deleteMany({ email, purpose: 'register' });
    await db.collection('users').insertOne({
      id: userId,
      name,
      email,
      phone: phone || null,
      password_hash: hash,
      role: 'customer',
      email_verified: 1,
      created_at: new Date().toISOString(),
    });

    const user = { id: userId, name, email, phone: phone || null, role: 'customer', email_verified: 1 };
    const token = signToken(user);
    return sendSuccess(res, { token, user, verified: true }, 201);
  } catch (err) {
    return sendError(res, err.message, err.statusCode || 500);
  }
}

router.post('/auth/verify-otp', handleVerifyRegister);
router.post('/auth/register', handleVerifyRegister);

router.post('/auth/login', async (req, res) => {
  try {
    const db = await getDb();
    requireFields(req.body, ['email', 'password']);

    const email = cleanString(req.body.email, 180).toLowerCase();
    const password = String(req.body.password || '');
    const clientIp = cleanString(req.headers['x-forwarded-for'] || req.ip || 'unknown', 64);
    const attemptKey = `${email}::${clientIp}`;
    const lockWindowMs = 10 * 60 * 1000;

    const lockRec = await db.collection('login_attempts').findOne({ key: attemptKey });
    if (lockRec && Number(lockRec.count || 0) >= 5 && Date.now() - Number(lockRec.last_at || 0) < lockWindowMs) {
      const waitMins = Math.max(1, Math.ceil((lockWindowMs - (Date.now() - Number(lockRec.last_at))) / 60000));
      return sendError(res, `Too many failed login attempts. Try again in ${waitMins} minute(s) or use Forgot Password.`, 429);
    }

    const row = await db.collection('users').findOne({ email });
    if (!row || !(await sanitizePasswordVerify(password, row.password_hash))) {
      await db.collection('login_attempts').updateOne(
        { key: attemptKey },
        {
          $set: { key: attemptKey, last_at: Date.now() },
          $inc: { count: 1 },
        },
        { upsert: true }
      );
      return sendError(res, 'Invalid email or password.', 401);
    }

    await db.collection('login_attempts').deleteOne({ key: attemptKey });

    const user = {
      id: Number(row.id),
      name: row.name,
      email: row.email,
      phone: row.phone || null,
      role: row.role || 'customer',
      email_verified: Number(row.email_verified ?? 1),
    };
    const token = signToken(user);
    return sendSuccess(res, { token, user });
  } catch (err) {
    return sendError(res, err.message, err.statusCode || 500);
  }
});

router.get('/auth/me', requireUser, async (req, res) => {
  try {
    const db = await getDb();
    const row = await db.collection('users').findOne({ id: Number(req.authUser.sub) });
    if (!row) return sendError(res, 'Account not found.', 404);

    const user = {
      id: Number(row.id),
      name: row.name,
      email: row.email,
      phone: row.phone || null,
      role: row.role || 'customer',
      email_verified: Number(row.email_verified ?? 1),
      created_at: row.created_at,
    };

    const emailRegex = new RegExp(`^${String(user.email).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
    const ordersRaw = await db
      .collection('orders')
      .find({ $or: [{ user_id: user.id }, { customer_email: emailRegex }] })
      .sort({ id: -1 })
      .limit(30)
      .toArray();

    const prodIds = Array.from(
      new Set(
        ordersRaw.flatMap((o) => (o.items || []).map((it) => Number(it.product_id || 0)).filter((n) => n > 0))
      )
    );
    const prods = prodIds.length
      ? await db.collection('products').find({ id: { $in: prodIds } }, { projection: { id: 1, slug: 1 } }).toArray()
      : [];
    const prodSlugMap = new Map(prods.map((p) => [Number(p.id), p.slug]));

    const orders = ordersRaw.map((o) => ({
      ...o,
      _id: undefined,
      id: Number(o.id),
      items: (o.items || []).map((it) => ({
        ...it,
        product_slug: it.product_slug || prodSlugMap.get(Number(it.product_id)) || '',
      })),
    }));
    return sendSuccess(res, { user, orders });
  } catch (err) {
    return sendError(res, err.message, 500);
  }
});

router.post('/auth/change-password', requireUser, async (req, res) => {
  try {
    const db = await getDb();
    requireFields(req.body, ['current_password', 'new_password']);

    const current = String(req.body.current_password || '');
    const newPass = String(req.body.new_password || '');
    const newEmail = req.body.new_email ? cleanString(req.body.new_email, 180).toLowerCase() : '';

    if (newPass.length < 8) return sendError(res, 'New password must be at least 8 characters long.', 422);
    if (newEmail && !isValidEmail(newEmail)) return sendError(res, 'Please enter a valid email address.', 422);

    const row = await db.collection('users').findOne({ id: Number(req.authUser.sub) });
    if (!row || !(await sanitizePasswordVerify(current, row.password_hash))) {
      return sendError(res, 'Current password is incorrect.', 401);
    }

    const finalEmail = newEmail || row.email;
    if (finalEmail !== row.email) {
      const dup = await db.collection('users').findOne({ email: finalEmail, id: { $ne: Number(row.id) } });
      if (dup) return sendError(res, 'Another account already uses that email address.', 409);
    }

    const newHash = await bcrypt.hash(newPass, 10);
    await db.collection('users').updateOne(
      { id: Number(row.id) },
      { $set: { email: finalEmail, password_hash: newHash } }
    );

    const updatedUser = {
      id: Number(row.id),
      name: row.name,
      email: finalEmail,
      phone: row.phone || null,
      role: row.role || 'customer',
      email_verified: Number(row.email_verified ?? 1),
    };
    const token = signToken(updatedUser);

    return sendSuccess(res, {
      message: 'Login credentials updated successfully.',
      user: updatedUser,
      token,
    });
  } catch (err) {
    return sendError(res, err.message, err.statusCode || 500);
  }
});

router.post('/auth/forgot-password', async (req, res) => {
  try {
    const db = await getDb();
    const config = getConfig();
    requireFields(req.body, ['email']);
    const email = cleanString(req.body.email, 180).toLowerCase();
    if (!isValidEmail(email)) return sendError(res, 'Please enter a valid email address.', 422);

    const row = await db.collection('users').findOne({ email });
    if (!row) {
      return sendSuccess(res, { sent: true, message: 'If that email exists, a reset OTP has been sent.' });
    }

    const otp = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
    const otpHash = await bcrypt.hash(otp, 10);
    await db.collection('email_otps').deleteMany({ email, purpose: 'reset' });
    await db.collection('email_otps').insertOne({
      id: await nextId(db, 'email_otps'),
      email,
      otp_hash: otpHash,
      purpose: 'reset',
      attempts: 0,
      expires_at: new Date(Date.now() + 10 * 60 * 1000),
      created_at: new Date(),
    });

    const mailResult = await sendOtpEmail(email, row.name || 'MOWS User', otp);
    const isLocal = config.env === 'local';
    if (!mailResult.sent && !isLocal) {
      return sendError(res, 'Email service not configured for password resets.', 500);
    }

    const resp = {
      sent: true,
      expires_in_minutes: 10,
      message: `Password reset OTP sent to ${email}.`,
    };
    if (isLocal && !mailResult.sent) resp.dev_otp = otp;
    return sendSuccess(res, resp);
  } catch (err) {
    return sendError(res, err.message, err.statusCode || 500);
  }
});

router.post('/auth/reset-password', async (req, res) => {
  try {
    const db = await getDb();
    requireFields(req.body, ['email', 'otp', 'new_password']);
    const email = cleanString(req.body.email, 180).toLowerCase();
    const otp = String(req.body.otp || '').replace(/\D/g, '');
    const newPass = String(req.body.new_password || '');

    if (!isValidEmail(email)) return sendError(res, 'Invalid email address.', 422);
    if (otp.length !== 6) return sendError(res, 'Enter the 6-digit OTP sent to your email.', 422);
    if (newPass.length < 8) return sendError(res, 'New password must be at least 8 characters.', 422);

    const otpRow = await db.collection('email_otps').findOne({ email, purpose: 'reset' }, { sort: { id: -1 } });
    if (!otpRow) return sendError(res, 'No password reset OTP found. Request a new one.', 422);
    if (new Date(otpRow.expires_at).getTime() < Date.now()) {
      return sendError(res, 'Reset OTP expired. Please request a new one.', 422);
    }
    if (Number(otpRow.attempts || 0) >= 5) {
      return sendError(res, 'Too many wrong attempts. Request a new reset OTP.', 429);
    }

    const matched = await sanitizePasswordVerify(otp, otpRow.otp_hash);
    if (!matched) {
      await db.collection('email_otps').updateOne({ _id: otpRow._id }, { $inc: { attempts: 1 } });
      return sendError(res, 'Invalid reset OTP.', 422);
    }

    const newHash = await bcrypt.hash(newPass, 10);
    await db.collection('email_otps').deleteMany({ email, purpose: 'reset' });
    await db.collection('login_attempts').deleteMany({ key: new RegExp(`^${email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}::`) });
    await db.collection('users').updateOne({ email }, { $set: { password_hash: newHash } });

    return sendSuccess(res, { reset: true, message: 'Password updated cleanly! Please sign in now.' });
  } catch (err) {
    return sendError(res, err.message, err.statusCode || 500);
  }
});

module.exports = router;
