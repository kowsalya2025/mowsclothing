const express = require('express');
const { getDb, nextId } = require('../db');
const { cleanString, isValidEmail, requireFields, sendError, sendSuccess } = require('../helpers/auth');
const { processChatMessage } = require('../helpers/chatEngine');

const router = express.Router();

router.post('/newsletter', async (req, res) => {
  try {
    const db = await getDb();
    requireFields(req.body, ['email']);
    const email = cleanString(req.body.email, 180).toLowerCase();
    if (!isValidEmail(email)) return sendError(res, 'Please enter a valid email address.', 422);

    const consent = req.body.consent === undefined || Boolean(req.body.consent);
    if (!consent) return sendError(res, 'Please confirm consent to join the MOWS Style Club.', 422);

    const exists = await db.collection('newsletter_subscribers').findOne({ email });
    if (exists) {
      return sendSuccess(res, { message: 'You are already subscribed to the MOWS Style Club!' });
    }

    await db.collection('newsletter_subscribers').insertOne({
      id: await nextId(db, 'newsletter_subscribers'),
      email,
      consent_given: 1,
      created_at: new Date().toISOString(),
    });

    return sendSuccess(res, { message: 'Welcome to the MOWS Style Club! Watch your inbox for new drops.' }, 201);
  } catch (err) {
    return sendError(res, err.message, err.statusCode || 500);
  }
});

router.post('/contact', async (req, res) => {
  try {
    const db = await getDb();
    requireFields(req.body, ['name', 'email', 'message']);
    const email = cleanString(req.body.email, 180).toLowerCase();
    if (!isValidEmail(email)) return sendError(res, 'Please provide a valid email address.', 422);

    await db.collection('contact_messages').insertOne({
      id: await nextId(db, 'contact_messages'),
      name: cleanString(req.body.name, 120),
      email,
      phone: cleanString(req.body.phone || '', 20) || null,
      subject: cleanString(req.body.subject || 'General Enquiry', 180),
      message: cleanString(req.body.message, 2000),
      status: 'new',
      created_at: new Date().toISOString(),
    });

    return sendSuccess(
      res,
      { message: 'Thank you for reaching out! Our customer care team will reply shortly.' },
      201
    );
  } catch (err) {
    return sendError(res, err.message, err.statusCode || 500);
  }
});

router.post('/chat', async (req, res) => {
  try {
    const msg = String(req.body?.message || '').trim();
    if (!msg) return sendError(res, 'Please enter a message for the MOWS shopping assistant.', 422);
    const db = await getDb();
    const result = await processChatMessage(db, req);
    return sendSuccess(res, result);
  } catch (err) {
    return sendError(res, err.message, 500);
  }
});

module.exports = router;
