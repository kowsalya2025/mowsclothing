const path = require('path');
const { MongoClient } = require('mongodb');

// Load root .env locally; on Render/Vercel platform env vars are already set
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

let cachedClient = null;
let cachedDb = null;
let connectPromise = null;
let lastPingAt = 0;

function resetCache() {
  try {
    if (cachedClient) {
      cachedClient.removeAllListeners();
      cachedClient.close().catch(() => {});
    }
  } catch {}
  cachedClient = null;
  cachedDb = null;
  connectPromise = null;
  lastPingAt = 0;
}

async function createConnection() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('MONGODB_URI is not configured in environment variables.');
  }

  const client = new MongoClient(uri, {
    maxPoolSize: 5,
    minPoolSize: 0,
    maxIdleTimeMS: 30000,
    serverSelectionTimeoutMS: 8000,
    connectTimeoutMS: 8000,
    socketTimeoutMS: 20000,
  });

  client.on('close', resetCache);
  client.on('topologyClosed', resetCache);

  await client.connect();
  const dbName = process.env.MONGODB_DB_NAME || 'mows_clothing';
  const db = client.db(dbName);
  await db.command({ ping: 1 });

  // Prevent 32MB in-memory sort limit on Cloud Media Library queries
  Promise.all([
    db.collection('media').createIndex({ id: -1 }),
    db.collection('media').createIndex({ folder: 1, id: -1 }),
  ]).catch(() => {});

  cachedClient = client;
  cachedDb = db;
  lastPingAt = Date.now();
  return db;
}

async function getDb() {
  if (cachedClient && cachedDb) {
    const destroyed =
      typeof cachedClient.topology?.isDestroyed === 'function' &&
      cachedClient.topology.isDestroyed();
    if (destroyed) {
      resetCache();
    } else if (Date.now() - lastPingAt > 10000) {
      try {
        await cachedDb.command({ ping: 1 });
        lastPingAt = Date.now();
        return cachedDb;
      } catch {
        resetCache();
      }
    } else {
      return cachedDb;
    }
  }

  if (!connectPromise) {
    connectPromise = createConnection().catch((err) => {
      resetCache();
      throw err;
    });
  }

  return connectPromise;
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
  const rzpFlag = String(process.env.RAZORPAY_ENABLED ?? '').trim().toLowerCase();
  const hasRzpKeys = Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
  const rzpEnabled =
    rzpFlag === '0' || rzpFlag === 'false'
      ? false
      : rzpFlag === '1' || rzpFlag === 'true' || hasRzpKeys;

  return {
    env: process.env.APP_ENV || process.env.NODE_ENV || 'production',
    jwtSecret: process.env.JWT_SECRET || 'mows_local_dev_secret_change_before_godaddy_deploy_2026',
    jwtTtlSeconds: 60 * 60 * 24 * 7,
    razorpay: {
      enabled: rzpEnabled,
      keyId: process.env.RAZORPAY_KEY_ID || '',
      keySecret: process.env.RAZORPAY_KEY_SECRET || '',
      webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || process.env.RAZORPAY_KEY_SECRET || '',
    },
  };
}

module.exports = {
  getDb,
  resetCache,
  nextId,
  getConfig,
};
