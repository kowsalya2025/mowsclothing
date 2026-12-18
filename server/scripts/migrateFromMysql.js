/**
 * One-shot migration script:
 * Exports all data from local MySQL (`mows_clothing`) + local `uploads/` files
 * into MongoDB Atlas (`Cluster0`) cleanly, preserving numeric IDs, relationships,
 * uploaded media URLs (`/api/media/:id`), contact settings, and Admin accounts.
 */
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const { Binary } = require('mongodb');
const { getDb } = require('../db');

const ROOT_DIR = path.resolve(__dirname, '../..');

function guessMime(ext) {
  const e = ext.toLowerCase();
  if (e === '.png') return 'image/png';
  if (e === '.webp') return 'image/webp';
  if (e === '.gif') return 'image/gif';
  if (e === '.svg') return 'image/svg+xml';
  return 'image/jpeg';
}

function walkFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  let out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out = out.concat(walkFiles(full));
    else if (entry.isFile()) out.push(full);
  }
  return out;
}

function exportMysqlJson() {
  const phpScript = `
    require '${ROOT_DIR.replace(/\\/g, '/')}/api/config/database.php';
    $c = require '${ROOT_DIR.replace(/\\/g, '/')}/api/config/config.php';
    $pdo = Database::getConnection($c);
    $tables = ['users', 'collections', 'categories', 'products', 'product_images', 'product_variants', 'site_settings', 'orders', 'order_items', 'coupons', 'newsletter_subscribers', 'contact_messages'];
    $out = [];
    foreach ($tables as $t) {
      $out[$t] = $pdo->query("SELECT * FROM \`$t\`")->fetchAll(PDO::FETCH_ASSOC);
    }
    echo json_encode($out, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
  `;
  const tmpPhp = path.join(__dirname, '_tmp_export.php');
  fs.writeFileSync(tmpPhp, '<?php\n' + phpScript);
  try {
    const raw = execSync(`php "${tmpPhp}"`, { maxBuffer: 50 * 1024 * 1024 }).toString('utf8');
    return JSON.parse(raw);
  } finally {
    if (fs.existsSync(tmpPhp)) fs.unlinkSync(tmpPhp);
  }
}

function rewriteMediaRefs(str, urlMap) {
  if (typeof str !== 'string' || !str) return str;
  let updated = str;
  for (const [oldPath, newPath] of urlMap.entries()) {
    if (updated.includes(oldPath)) {
      updated = updated.split(oldPath).join(newPath);
    }
  }
  return updated;
}

async function run() {
  console.log('Exporting local MySQL data...');
  const dump = exportMysqlJson();

  console.log('Connecting to MongoDB Atlas...');
  const db = await getDb();

  // 1. Migrate local uploads/ binary files into MongoDB `media` collection
  const uploadsDir = path.join(ROOT_DIR, 'uploads');
  const uploadFiles = walkFiles(uploadsDir);
  const urlMap = new Map();

  await db.collection('media').deleteMany({});
  let mediaId = 1;
  for (const filePath of uploadFiles) {
    const rel = '/' + path.relative(ROOT_DIR, filePath).replace(/\\/g, '/');
    const folder = rel.split('/')[2] || 'uploads';
    const buf = fs.readFileSync(filePath);
    await db.collection('media').insertOne({
      id: mediaId,
      folder,
      legacy_path: rel,
      legacy_name: path.basename(filePath),
      mime_type: guessMime(path.extname(filePath)),
      size: buf.length,
      data: new Binary(buf),
      created_at: new Date().toISOString(),
    });
    urlMap.set(rel, `/api/media/${mediaId}`);
    mediaId++;
  }
  console.log(`Uploaded ${uploadFiles.length} local media files to MongoDB media collection.`);

  // 2. Clear & migrate core collections
  const simpleCollections = [
    'users',
    'collections',
    'categories',
    'site_settings',
    'coupons',
    'newsletter_subscribers',
    'contact_messages',
  ];

  for (const name of simpleCollections) {
    await db.collection(name).deleteMany({});
    const rows = (dump[name] || []).map((row) => {
      const next = { ...row };
      if (next.id !== undefined) next.id = Number(next.id);
      if (next.sort_order !== undefined) next.sort_order = Number(next.sort_order);
      if (next.is_active !== undefined) next.is_active = Number(next.is_active);
      if (next.email_verified !== undefined) next.email_verified = Number(next.email_verified);
      if (next.discount_value !== undefined) next.discount_value = Number(next.discount_value);
      if (next.min_order_amount !== undefined) next.min_order_amount = Number(next.min_order_amount);

      for (const field of ['image_url', 'banner_image_url', 'banner_images_json', 'setting_value']) {
        if (typeof next[field] === 'string') {
          next[field] = rewriteMediaRefs(next[field], urlMap);
        }
      }
      return next;
    });
    if (rows.length > 0) {
      await db.collection(name).insertMany(rows);
    }
    console.log(`Migrated ${rows.length} docs -> ${name}`);
  }

  // 3. Migrate products with embedded images & variants
  const imgsByProd = new Map();
  for (const img of dump.product_images || []) {
    const pid = Number(img.product_id);
    if (!imgsByProd.has(pid)) imgsByProd.set(pid, []);
    imgsByProd.get(pid).push({
      product_id: pid,
      image_url: rewriteMediaRefs(img.image_url, urlMap),
      view_type: img.view_type || 'front',
      alt_text: img.alt_text || '',
      sort_order: Number(img.sort_order || 1),
    });
  }

  const varsByProd = new Map();
  let maxVarId = 0;
  for (const v of dump.product_variants || []) {
    const pid = Number(v.product_id);
    const vid = Number(v.id);
    if (vid > maxVarId) maxVarId = vid;
    if (!varsByProd.has(pid)) varsByProd.set(pid, []);
    varsByProd.get(pid).push({
      id: vid,
      product_id: pid,
      sku: v.sku,
      color_name: v.color_name,
      color_hex: v.color_hex,
      size: v.size,
      stock_qty: Number(v.stock_qty || 0),
      price_override: v.price_override !== null ? Number(v.price_override) : null,
    });
  }

  await db.collection('products').deleteMany({});
  const productDocs = (dump.products || []).map((p) => {
    const pid = Number(p.id);
    return {
      ...p,
      id: pid,
      collection_id: p.collection_id ? Number(p.collection_id) : null,
      price: Number(p.price),
      compare_at_price: p.compare_at_price !== null ? Number(p.compare_at_price) : null,
      weight_grams: Number(p.weight_grams || 250),
      is_new_arrival: Number(p.is_new_arrival || 0),
      is_featured: Number(p.is_featured || 0),
      is_best_seller: Number(p.is_best_seller || 0),
      images: imgsByProd.get(pid) || [],
      variants: varsByProd.get(pid) || [],
    };
  });
  if (productDocs.length > 0) {
    await db.collection('products').insertMany(productDocs);
  }
  console.log(`Migrated ${productDocs.length} products (with embedded images & variants).`);

  // 4. Migrate orders with embedded items
  const itemsByOrder = new Map();
  for (const it of dump.order_items || []) {
    const oid = Number(it.order_id);
    if (!itemsByOrder.has(oid)) itemsByOrder.set(oid, []);
    itemsByOrder.get(oid).push({
      id: Number(it.id),
      order_id: oid,
      product_id: it.product_id ? Number(it.product_id) : null,
      variant_id: it.variant_id ? Number(it.variant_id) : null,
      product_name: it.product_name,
      sku: it.sku,
      color_name: it.color_name,
      size: it.size,
      unit_price: Number(it.unit_price),
      quantity: Number(it.quantity),
      line_total: Number(it.line_total),
    });
  }

  await db.collection('orders').deleteMany({});
  const orderDocs = (dump.orders || []).map((o) => {
    const oid = Number(o.id);
    return {
      ...o,
      id: oid,
      user_id: o.user_id ? Number(o.user_id) : null,
      subtotal: Number(o.subtotal),
      discount_amount: Number(o.discount_amount || 0),
      shipping_amount: Number(o.shipping_amount || 0),
      total_amount: Number(o.total_amount),
      items: itemsByOrder.get(oid) || [],
    };
  });
  if (orderDocs.length > 0) {
    await db.collection('orders').insertMany(orderDocs);
  }
  console.log(`Migrated ${orderDocs.length} orders.`);

  // 5. Initialize auto-increment sequence counters + indexes
  const maxOf = (arr, field = 'id') => arr.reduce((m, x) => Math.max(m, Number(x[field] || 0)), 0);
  const counterEntries = [
    ['media', Math.max(0, mediaId - 1)],
    ['users', maxOf(dump.users || [])],
    ['collections', maxOf(dump.collections || [])],
    ['categories', maxOf(dump.categories || [])],
    ['products', maxOf(dump.products || [])],
    ['product_variants', maxVarId],
    ['orders', maxOf(dump.orders || [])],
    ['coupons', maxOf(dump.coupons || [])],
    ['newsletter_subscribers', maxOf(dump.newsletter_subscribers || [])],
    ['contact_messages', maxOf(dump.contact_messages || [])],
    ['email_otps', 0],
  ];

  for (const [name, seq] of counterEntries) {
    await db.collection('counters').updateOne({ _id: name }, { $set: { seq } }, { upsert: true });
  }

  await Promise.all([
    db.collection('users').createIndex({ email: 1 }, { unique: true }),
    db.collection('products').createIndex({ slug: 1 }),
    db.collection('products').createIndex({ id: 1 }, { unique: true }),
    db.collection('orders').createIndex({ order_number: 1 }),
    db.collection('site_settings').createIndex({ setting_key: 1 }, { unique: true }),
  ]);

  console.log('MongoDB Atlas migration completed successfully!');
  process.exit(0);
}

run().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
