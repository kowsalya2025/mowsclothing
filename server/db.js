const path = require('path');
const { MongoClient } = require('mongodb');

// Load root .env locally; on Render/Vercel platform env vars are already set
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

let cachedClient = null;
let cachedDb = null;

async function getDb() {
  if (cachedDb) return cachedDb;

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('MONGODB_URI is not configured in environment variables.');
  }

  if (!cachedClient) {
    cachedClient = new MongoClient(uri, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 10000,
    });
    await cachedClient.connect();
  }

  const dbName = process.env.MONGODB_DB_NAME || 'mows_clothing';
  cachedDb = cachedClient.db(dbName);
  return cachedDb;
}

/**
 * Generates sequential integer IDs matching existing SQL schema conventions
 * so frontend/admin/API payloads remain 100% compatible.
 */
async function nextId(db, name) {
  const res = await db.collection('counters').findOneAndUpdate(
    { _id: name },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: 'after' }
  );
  return Number(res?.seq || res?.value?.seq || 1);
}

function getConfig() {
  return {
    env: process.env.APP_ENV || process.env.NODE_ENV || 'production',
    jwtSecret: process.env.JWT_SECRET || 'mows_local_dev_secret_change_before_godaddy_deploy_2026',
    jwtTtlSeconds: 60 * 60 * 24 * 7,
    razorpay: {
      enabled: process.env.RAZORPAY_ENABLED === '1' || process.env.RAZORPAY_ENABLED === 'true',
      keyId: process.env.RAZORPAY_KEY_ID || '',
      keySecret: process.env.RAZORPAY_KEY_SECRET || '',
      webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || process.env.RAZORPAY_KEY_SECRET || '',
    },
  };
}

module.exports = {
  getDb,
  nextId,
  getConfig,
};
