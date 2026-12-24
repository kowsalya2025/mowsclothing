const express = require('express');
const multer = require('multer');
const bcrypt = require('bcryptjs');
const { Binary } = require('mongodb');
const { getDb, nextId, getConfig } = require('../db');
const {
  cleanString,
  isValidEmail,
  logAudit,
  requireAdmin,
  requireOwner,
  requireFields,
  sendError,
  sendSuccess,
  slugify,
} = require('../helpers/auth');
const {
  hydrateProduct,
  getSettingsMap,
  resolveParentCategoryKey,
  PARENT_CATEGORY_LABELS,
  matchProductSubcategory,
} = require('../helpers/productHelper');
const { isSmtpConfigured, sendCampaignEmail } = require('../helpers/mailer');

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
});

router.use('/admin', requireAdmin);

router.get('/admin/dashboard', async (req, res) => {
  try {
    const db = await getDb();
    const [productsRaw, ordersRaw, subscribersCount, unreadCount, customersCount] = await Promise.all([
      db.collection('products').find({}).toArray(),
      db.collection('orders').find({}).sort({ id: -1 }).toArray(),
      db.collection('newsletter_subscribers').countDocuments(),
      db.collection('contact_messages').countDocuments({ status: 'new' }),
      db.collection('users').countDocuments({ role: 'customer' }),
    ]);

    const activeProducts = productsRaw.filter((p) => p.status === 'active');
    const draftProducts = productsRaw.filter((p) => p.status === 'draft');

    const stats = {
      active_products: activeProducts.length,
      draft_products: draftProducts.length,
      total_orders: ordersRaw.length,
      pending_orders: ordersRaw.filter((o) => ['placed', 'confirmed', 'packed', 'shipped'].includes(o.order_status)).length,
      delivered_orders: ordersRaw.filter((o) => o.order_status === 'delivered').length,
      cancelled_orders: ordersRaw.filter((o) => o.order_status === 'cancelled').length,
      total_revenue: ordersRaw
        .filter((o) => o.order_status !== 'cancelled')
        .reduce((sum, o) => sum + Number(o.total_amount || 0), 0),
      subscribers: subscribersCount,
      unread_messages: unreadCount,
      customers: customersCount,
    };

    const catCounts = new Map();
    for (const p of activeProducts) {
      if (p.category) catCounts.set(p.category, (catCounts.get(p.category) || 0) + 1);
    }
    const category_breakdown = Array.from(catCounts.entries())
      .map(([category, product_count]) => ({ category, product_count }))
      .sort((a, b) => b.product_count - a.product_count);

    const low_stock = [];
    for (const p of productsRaw) {
      for (const v of p.variants || []) {
        if (Number(v.stock_qty || 0) <= 5) {
          low_stock.push({
            id: Number(v.id),
            sku: v.sku,
            color_name: v.color_name,
            size: v.size,
            stock_qty: Number(v.stock_qty || 0),
            product_name: p.name,
          });
        }
      }
    }
    low_stock.sort((a, b) => a.stock_qty - b.stock_qty);

    const recent_orders = ordersRaw.slice(0, 8).map((o) => ({
      id: Number(o.id),
      order_number: o.order_number,
      customer_name: o.customer_name,
      total_amount: Number(o.total_amount || 0),
      payment_status: o.payment_status,
      order_status: o.order_status,
      created_at: o.created_at,
    }));

    return sendSuccess(res, {
      stats,
      low_stock: low_stock.slice(0, 10),
      recent_orders,
      category_breakdown,
    });
  } catch (err) {
    return sendError(res, err.message, 500);
  }
});

router.get('/admin/products', async (req, res) => {
  try {
    const db = await getDb();
    const [productsRaw, colsRaw] = await Promise.all([
      db.collection('products').find({}).sort({ id: -1 }).toArray(),
      db.collection('collections').find({}).toArray(),
    ]);
    const colMap = new Map(colsRaw.map((c) => [Number(c.id), c]));
    return sendSuccess(res, productsRaw.map((p) => hydrateProduct(p, colMap)));
  } catch (err) {
    return sendError(res, err.message, 500);
  }
});

async function handleSaveProduct(req, res, productId = null) {
  try {
    const db = await getDb();
    const data = req.body || {};
    requireFields(data, ['name', 'sku', 'category', 'price']);

    const name = cleanString(data.name, 200);
    const sku = cleanString(data.sku, 64).toUpperCase();
    const slug = slugify(data.slug || name);
    const collectionId = data.collection_id ? Number(data.collection_id) : null;

    let existing = null;
    if (productId !== null) {
      existing = await db.collection('products').findOne({ id: productId });
      if (!existing) return sendError(res, 'Product not found.', 404);
    }

    const finalId = productId !== null ? productId : await nextId(db, 'products');

    let images = existing?.images || [];
    if (Array.isArray(data.images)) {
      images = [];
      let order = 1;
      for (const img of data.images) {
        const url = cleanString(img?.image_url || '', 500);
        if (!url) continue;
        images.push({
          product_id: finalId,
          image_url: url,
          view_type: ['front', 'back', 'side', 'detail', 'model', 'lifestyle'].includes(img.view_type)
            ? img.view_type
            : 'front',
          alt_text: cleanString(img.alt_text || name, 220),
          sort_order: order++,
        });
      }
    }

    let variants = existing?.variants || [];
    if (Array.isArray(data.variants)) {
      variants = [];
      for (let idx = 0; idx < data.variants.length; idx++) {
        const v = data.variants[idx] || {};
        const varId = v.id && Number(v.id) > 0 ? Number(v.id) : await nextId(db, 'product_variants');
        variants.push({
          id: varId,
          product_id: finalId,
          sku: cleanString(v.sku || `${sku}-${idx + 1}`, 80).toUpperCase(),
          color_name: cleanString(v.color_name || 'Royal Navy', 60),
          color_hex: cleanString(v.color_hex || '#09226C', 20),
          size: cleanString(v.size || '6-7Y', 30),
          stock_qty: Math.max(0, Number(v.stock_qty || 0)),
          is_blocked: Boolean(v.is_blocked),
          price_override:
            v.price_override !== undefined && v.price_override !== null && v.price_override !== ''
              ? Number(v.price_override)
              : null,
        });
      }
    }

    let colorGalleries = existing?.color_galleries || [];
    if (Array.isArray(data.color_galleries)) {
      colorGalleries = [];
      for (const cg of data.color_galleries) {
        const cName = cleanString(cg?.color_name || '', 60);
        if (!cName) continue;
        const cHex = cleanString(cg?.color_hex || '#09226C', 20) || '#09226C';
        const cImgs = [];
        let cOrder = 1;
        for (const img of cg.images || []) {
          const url = cleanString(img?.image_url || '', 500);
          if (!url) continue;
          cImgs.push({
            image_url: url,
            view_type: ['front', 'back', 'side', 'detail', 'model', 'lifestyle'].includes(img.view_type)
              ? img.view_type
              : 'front',
            alt_text: cleanString(img.alt_text || `${name} (${cName})`, 220),
            sort_order: cOrder++,
          });
        }
        colorGalleries.push({ color_name: cName, color_hex: cHex, images: cImgs });
      }
    }

    const parentCategory = cleanString(data.parent_category || '', 80);
    const subcategory = cleanString(data.subcategory || '', 80);
    const resolvedCategory = cleanString(subcategory || data.category || parentCategory, 80);
    const resolvedParentKey = resolveParentCategoryKey(parentCategory || resolvedCategory);
    const resolvedParentLabel = parentCategory || PARENT_CATEGORY_LABELS[resolvedParentKey] || 'T-Shirts';

    const doc = {
      id: finalId,
      sku,
      slug,
      name,
      collection_id: collectionId,
      parent_category: resolvedParentLabel,
      subcategory: subcategory || resolvedCategory,
      category: resolvedCategory,
      short_description: cleanString(data.short_description || '', 300),
      description: String(data.description ?? name).trim(),
      price: Number(data.price),
      compare_at_price:
        data.compare_at_price !== undefined && data.compare_at_price !== null && data.compare_at_price !== ''
          ? Number(data.compare_at_price)
          : null,
      fabric_composition: cleanString(data.fabric_composition || 'To be confirmed', 180),
      gsm: cleanString(data.gsm || '', 60) || null,
      fit_type: cleanString(data.fit_type || '', 80) || null,
      neck_style: cleanString(data.neck_style || '', 80) || null,
      sleeve_type: cleanString(data.sleeve_type || '', 80) || null,
      print_technique: cleanString(data.print_technique || '', 100) || null,
      care_instructions: String(data.care_instructions || '').trim() || null,
      weight_grams: Math.max(50, Number(data.weight_grams || 250)),
      age_range: cleanString(data.age_range || '4–16 years', 60),
      gender: cleanString(data.gender || 'Boys', 60) || 'Boys',
      is_new_arrival: data.is_new_arrival ? 1 : 0,
      is_featured: data.is_featured ? 1 : 0,
      is_best_seller: data.is_best_seller ? 1 : 0,
      status: ['active', 'draft'].includes(data.status) ? data.status : 'active',
      images,
      color_galleries: colorGalleries,
      variants,
      created_at: existing?.created_at || new Date().toISOString(),
    };

    if (productId === null) {
      await db.collection('products').insertOne(doc);
      await logAudit(db, req.authUser, 'product.create', sku, name);
    } else {
      await db.collection('products').updateOne({ id: finalId }, { $set: doc });
      await logAudit(db, req.authUser, 'product.update', sku, name);
    }

    // Auto-create / sync subcategory showcase card if product has a subcategory under a parent category
    if (doc.subcategory && ['tshirts', 'bottoms', 'coords', 'hoodies'].includes(resolvedParentKey)) {
      try {
        const settRow = await db.collection('site_settings').findOne({ setting_key: 'subcategory_showcase_json' });
        let parsedSub = {};
        if (settRow?.setting_value) {
          const obj = JSON.parse(settRow.setting_value);
          if (obj && typeof obj === 'object') parsedSub = obj;
        }
        const curParent = parsedSub[resolvedParentKey] || {};
        const curList = Array.isArray(curParent.subcategories) ? [...curParent.subcategories] : [];
        const hasMatch = curList.some((sc) =>
          matchProductSubcategory({ subcategory: doc.subcategory, category: doc.category, name: doc.name }, sc?.sub || sc?.title || '')
        );
        if (!hasMatch && curList.length > 0) {
          const previewImg = images[0]?.image_url || colorGalleries[0]?.images?.[0]?.image_url || '/assets/products/mini-rebels-tee.jpg';
          curList.push({
            title: doc.subcategory,
            subtitle: `${resolvedParentLabel} Selection`,
            sub: doc.subcategory,
            img: previewImg,
            bg: '#FFFDF8',
            enabled: true,
          });
          parsedSub[resolvedParentKey] = { ...curParent, subcategories: curList };
          await db.collection('site_settings').updateOne(
            { setting_key: 'subcategory_showcase_json' },
            { $set: { setting_key: 'subcategory_showcase_json', setting_value: JSON.stringify(parsedSub) } },
            { upsert: true }
          );
        }
      } catch {}
    }

    return sendSuccess(res, { id: finalId, message: 'Product saved successfully.' });
  } catch (err) {
    return sendError(res, 'Could not save product: ' + err.message, err.statusCode || 422);
  }
}

function parseCsvRow(line) {
  const cols = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cols.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  cols.push(cur.trim());
  return cols;
}

function csvCell(val) {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

router.get('/admin/products/export', async (req, res) => {
  try {
    const db = await getDb();
    const [productsRaw, colsRaw] = await Promise.all([
      db.collection('products').find({}).sort({ id: -1 }).toArray(),
      db.collection('collections').find({}).toArray(),
    ]);
    const colMap = new Map(colsRaw.map((c) => [Number(c.id), c.slug || c.name]));

    const header = [
      'sku',
      'name',
      'category',
      'collection_slug',
      'mrp',
      'price',
      'status',
      'gender',
      'age_range',
      'is_new_arrival',
      'is_best_seller',
      'is_featured',
      'variant_sizes',
      'variant_stocks',
      'variant_prices',
      'colours',
      'short_description',
      'description',
      'fabric_composition',
      'care_instructions',
      'main_image',
      'hover_image',
      'detail_image',
    ];

    const lines = [header.join(',')];
    for (const p of productsRaw) {
      const imgs = Array.isArray(p.images) ? [...p.images].sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0)) : [];
      const vars = Array.isArray(p.variants) ? p.variants : [];
      const colSlug = colMap.get(Number(p.collection_id)) || '';
      const row = [
        p.sku || '',
        p.name || '',
        p.category || '',
        colSlug,
        p.compare_at_price ?? '',
        p.price ?? 0,
        p.status || 'active',
        p.gender || 'Boys',
        p.age_range || '4–16 years',
        p.is_new_arrival ? 1 : 0,
        p.is_best_seller ? 1 : 0,
        p.is_featured ? 1 : 0,
        vars.map((v) => v.size).join('|'),
        vars.map((v) => v.stock_qty ?? 0).join('|'),
        vars.map((v) => v.price_override ?? '').join('|'),
        Array.from(new Set(vars.map((v) => v.color_name).filter(Boolean))).join('|'),
        p.short_description || '',
        p.description || '',
        p.fabric_composition || '',
        p.care_instructions || '',
        imgs[0]?.image_url || '',
        imgs[1]?.image_url || '',
        imgs[2]?.image_url || '',
      ];
      lines.push(row.map(csvCell).join(','));
    }

    return sendSuccess(res, { csv: lines.join('\n'), count: productsRaw.length });
  } catch (err) {
    return sendError(res, err.message, 500);
  }
});

router.post('/admin/products/import', async (req, res) => {
  try {
    const db = await getDb();
    const csvText = String(req.body?.csv || '').replace(/^\uFEFF/, '');
    if (!csvText.trim()) return sendError(res, 'CSV content is empty.', 400);

    const rawLines = csvText.split(/\r?\n/).filter((l) => l.trim() !== '');
    if (rawLines.length < 2) return sendError(res, 'CSV must include header row and at least 1 product row.', 400);

    const headers = parseCsvRow(rawLines[0]).map((h) => h.toLowerCase());
    const idxMap = new Map(headers.map((h, i) => [h, i]));
    for (const reqCol of ['sku', 'name', 'category', 'price']) {
      if (!idxMap.has(reqCol)) {
        return sendError(res, `Missing required CSV column: ${reqCol}`, 400);
      }
    }

    const colsRaw = await db.collection('collections').find({}).toArray();
    const colSlugMap = new Map(colsRaw.map((c) => [String(c.slug || '').toLowerCase(), Number(c.id)]));

    let created = 0;
    let updated = 0;
    const errors = [];

    for (let r = 1; r < rawLines.length; r++) {
      const cells = parseCsvRow(rawLines[r]);
      const getVal = (col) => (idxMap.has(col) ? (cells[idxMap.get(col)] ?? '').trim() : '');

      const sku = cleanString(getVal('sku'), 64).toUpperCase();
      const name = cleanString(getVal('name'), 200);
      const category = cleanString(getVal('category'), 80);
      const price = Number(getVal('price'));

      if (!sku || !name || !category || !Number.isFinite(price) || price <= 0) {
        errors.push({ row: r + 1, sku: sku || 'N/A', message: 'Missing or invalid sku, name, category, or price.' });
        continue;
      }

      const existing = await db.collection('products').findOne({ sku });
      const finalId = existing ? Number(existing.id) : await nextId(db, 'products');
      const colSlug = getVal('collection_slug').toLowerCase();
      const collectionId = colSlugMap.get(colSlug) || existing?.collection_id || null;
      const mrpRaw = getVal('mrp');
      const mrp = mrpRaw !== '' && Number.isFinite(Number(mrpRaw)) ? Number(mrpRaw) : null;

      const sizes = (getVal('variant_sizes') || '4-8Y|9-12Y|13-16Y').split('|').map((s) => s.trim()).filter(Boolean);
      const stocks = (getVal('variant_stocks') || '').split('|').map((s) => Number(s.trim()));
      const varPrices = (getVal('variant_prices') || '').split('|').map((s) => s.trim());
      const colorName = (getVal('colours') || '').split('|')[0]?.trim() || existing?.variants?.[0]?.color_name || 'Royal Navy';
      const colorHex = existing?.variants?.[0]?.color_hex || '#09226C';

      const variants = [];
      for (let vi = 0; vi < sizes.length; vi++) {
        const prevVar = existing?.variants?.find((pv) => pv.size === sizes[vi]);
        const varId = prevVar?.id ? Number(prevVar.id) : await nextId(db, 'product_variants');
        const stockVal = Number.isFinite(stocks[vi]) ? Math.max(0, stocks[vi]) : 10;
        const pOverride = varPrices[vi] && Number.isFinite(Number(varPrices[vi])) ? Number(varPrices[vi]) : null;
        variants.push({
          id: varId,
          product_id: finalId,
          sku: `${sku}-${vi + 1}`,
          color_name: colorName,
          color_hex: colorHex,
          size: sizes[vi],
          stock_qty: stockVal,
          price_override: pOverride,
        });
      }

      const imgs = [];
      const candidates = [
        [getVal('main_image'), 'model'],
        [getVal('hover_image'), 'front'],
        [getVal('detail_image'), 'detail'],
      ];
      let sortOrd = 1;
      for (const [imgUrl, viewType] of candidates) {
        if (imgUrl) {
          imgs.push({ product_id: finalId, image_url: imgUrl, view_type: viewType, alt_text: name, sort_order: sortOrd++ });
        }
      }

      const doc = {
        id: finalId,
        sku,
        slug: existing?.slug || slugify(name),
        name,
        collection_id: collectionId,
        category,
        short_description: cleanString(getVal('short_description') || existing?.short_description || '', 300),
        description: String(getVal('description') || existing?.description || name).trim(),
        price,
        compare_at_price: mrp,
        fabric_composition: cleanString(getVal('fabric_composition') || existing?.fabric_composition || 'Soft Breathable Cotton', 180),
        care_instructions: cleanString(getVal('care_instructions') || existing?.care_instructions || '', 300) || null,
        gender: cleanString(getVal('gender') || existing?.gender || 'Boys', 60) || 'Boys',
        age_range: cleanString(getVal('age_range') || existing?.age_range || '4–16 years', 60),
        is_new_arrival: getVal('is_new_arrival') !== '' ? (Number(getVal('is_new_arrival')) ? 1 : 0) : existing?.is_new_arrival ?? 1,
        is_best_seller: getVal('is_best_seller') !== '' ? (Number(getVal('is_best_seller')) ? 1 : 0) : existing?.is_best_seller ?? 0,
        is_featured: getVal('is_featured') !== '' ? (Number(getVal('is_featured')) ? 1 : 0) : existing?.is_featured ?? 0,
        status: ['active', 'draft'].includes(getVal('status').toLowerCase()) ? getVal('status').toLowerCase() : existing?.status || 'active',
        images: imgs.length > 0 ? imgs : existing?.images || [],
        variants,
        created_at: existing?.created_at || new Date().toISOString(),
      };

      if (existing) {
        await db.collection('products').updateOne({ id: finalId }, { $set: doc });
        updated++;
      } else {
        await db.collection('products').insertOne(doc);
        created++;
      }
    }

    await logAudit(db, req.authUser, 'product.bulk_import', 'CSV', `Created ${created}, Updated ${updated}, Errors ${errors.length}`);
    return sendSuccess(res, { created, updated, errors });
  } catch (err) {
    return sendError(res, err.message, 500);
  }
});

router.post('/admin/products', (req, res) => handleSaveProduct(req, res, null));
router.put('/admin/products/:id', (req, res) => handleSaveProduct(req, res, Number(req.params.id)));

router.delete('/admin/products/:id', async (req, res) => {
  try {
    const db = await getDb();
    await db.collection('products').deleteOne({ id: Number(req.params.id) });
    await logAudit(db, req.authUser, 'product.delete', `product#${req.params.id}`);
    return sendSuccess(res, { deleted: true });
  } catch (err) {
    return sendError(res, err.message, 500);
  }
});

router.get('/admin/collections', async (req, res) => {
  try {
    const db = await getDb();
    const rows = await db.collection('collections').find({}).sort({ sort_order: 1, id: 1 }).toArray();
    return sendSuccess(res, rows.map((r) => ({ ...r, _id: undefined, id: Number(r.id) })));
  } catch (err) {
    return sendError(res, err.message, 500);
  }
});

async function handleSaveCollection(req, res, id = null) {
  try {
    const db = await getDb();
    const data = req.body || {};
    requireFields(data, ['name', 'tagline']);

    const name = cleanString(data.name, 120);
    const slugSource = cleanString(data.slug || '', 120) || name;
    const finalId = id !== null ? id : await nextId(db, 'collections');
    const bannerList =
      data.banner_images_json !== undefined
        ? typeof data.banner_images_json === 'string'
          ? data.banner_images_json
          : JSON.stringify((data.banner_images_json || []).slice(0, 15))
        : null;

    let colBanner = cleanString(data.banner_image_url || '', 500) || null;
    if (bannerList) {
      try {
        const parsed = JSON.parse(bannerList);
        if (Array.isArray(parsed)) {
          const activeSlide = parsed.find((item) =>
            typeof item === 'string' ? Boolean(item) : item?.enabled !== false && Boolean(item?.desktop_image || item?.url)
          );
          const candidate =
            typeof activeSlide === 'string' ? activeSlide : activeSlide?.desktop_image || activeSlide?.url || '';
          if (candidate) colBanner = cleanString(candidate, 500);
        }
      } catch {}
    }

    const doc = {
      id: finalId,
      slug: slugify(slugSource),
      name,
      tagline: cleanString(data.tagline, 180),
      description: String(data.description || '').trim(),
      bg_color: cleanString(data.bg_color || '#FFF9EB', 20),
      accent_color: cleanString(data.accent_color || '#FEB50D', 20),
      image_url: cleanString(data.image_url || '', 500) || null,
      banner_image_url: colBanner,
      banner_images_json: bannerList,
      sort_order: Number(data.sort_order || 0),
      is_active: data.is_active === undefined || Boolean(Number(data.is_active)) ? 1 : 0,
    };

    if (id === null) {
      await db.collection('collections').insertOne(doc);
    } else {
      await db.collection('collections').updateOne({ id: finalId }, { $set: doc });
    }
    return sendSuccess(res, { id: finalId, message: 'Collection saved.' });
  } catch (err) {
    return sendError(res, err.message, err.statusCode || 422);
  }
}

router.post('/admin/collections', (req, res) => handleSaveCollection(req, res, null));
router.put('/admin/collections/:id', (req, res) => handleSaveCollection(req, res, Number(req.params.id)));

router.delete('/admin/collections/:id', async (req, res) => {
  try {
    const db = await getDb();
    await db.collection('collections').deleteOne({ id: Number(req.params.id) });
    return sendSuccess(res, { deleted: true });
  } catch (err) {
    return sendError(res, err.message, 500);
  }
});

router.get('/admin/categories', async (req, res) => {
  try {
    const db = await getDb();
    const rows = await db.collection('categories').find({}).sort({ sort_order: 1, id: 1 }).toArray();
    return sendSuccess(res, rows.map((r) => ({ ...r, _id: undefined, id: Number(r.id) })));
  } catch (err) {
    return sendError(res, err.message, 500);
  }
});

async function handleSaveCategory(req, res, id = null) {
  try {
    const db = await getDb();
    const data = req.body || {};
    requireFields(data, ['name']);

    const name = cleanString(data.name, 120);
    const slugSource = cleanString(data.slug || '', 120) || name;
    const finalId = id !== null ? id : await nextId(db, 'categories');
    let banner = cleanString(data.banner_image_url || '', 500) || null;
    const bannerList =
      data.banner_images_json !== undefined
        ? typeof data.banner_images_json === 'string'
          ? data.banner_images_json
          : JSON.stringify((data.banner_images_json || []).slice(0, 15))
        : null;

    if (bannerList) {
      try {
        const parsed = JSON.parse(bannerList);
        if (Array.isArray(parsed)) {
          let firstActive = '';
          for (const item of parsed) {
            const candidate =
              typeof item === 'string'
                ? item
                : item?.enabled !== false
                ? item?.desktop_image || item?.url || ''
                : '';
            if (candidate) {
              firstActive = cleanString(candidate, 500);
              break;
            }
          }
          banner = firstActive || banner || null;
        }
      } catch {}
    }

    const doc = {
      id: finalId,
      slug: slugify(slugSource),
      name,
      tagline: cleanString(data.tagline || '', 180) || null,
      image_url: cleanString(data.image_url || '', 500) || null,
      banner_image_url: banner,
      banner_images_json: bannerList,
      bg_color: cleanString(data.bg_color || '#EAF1FB', 20),
      link_url: cleanString(data.link_url || `/shop?category=${encodeURIComponent(name)}`, 255),
      sort_order: Number(data.sort_order || 0),
      is_active: data.is_active === undefined || Boolean(Number(data.is_active)) ? 1 : 0,
    };

    if (id === null) {
      await db.collection('categories').insertOne(doc);
    } else {
      await db.collection('categories').updateOne({ id: finalId }, { $set: doc });
    }
    return sendSuccess(res, { id: finalId, message: 'Category saved.' });
  } catch (err) {
    return sendError(res, err.message, err.statusCode || 422);
  }
}

router.post('/admin/categories', (req, res) => handleSaveCategory(req, res, null));
router.put('/admin/categories/:id', (req, res) => handleSaveCategory(req, res, Number(req.params.id)));

router.delete('/admin/categories/:id', async (req, res) => {
  try {
    const db = await getDb();
    await db.collection('categories').deleteOne({ id: Number(req.params.id) });
    return sendSuccess(res, { deleted: true });
  } catch (err) {
    return sendError(res, err.message, 500);
  }
});

router.get('/admin/customers', async (req, res) => {
  try {
    const db = await getDb();
    const [customers, orders] = await Promise.all([
      db.collection('users').find({ role: 'customer' }).sort({ id: -1 }).toArray(),
      db.collection('orders').find({}).toArray(),
    ]);

    const result = customers.map((u) => {
      const uid = Number(u.id);
      const uEmail = String(u.email || '').toLowerCase();
      const matchingOrders = orders.filter(
        (o) => Number(o.user_id || 0) === uid || String(o.customer_email || '').toLowerCase() === uEmail
      );
      return {
        id: uid,
        name: u.name,
        email: u.email,
        phone: u.phone || null,
        email_verified: Number(u.email_verified ?? 1),
        created_at: u.created_at,
        order_count: matchingOrders.length,
        total_spent: matchingOrders.reduce((s, o) => s + Number(o.total_amount || 0), 0),
      };
    });

    return sendSuccess(res, result);
  } catch (err) {
    return sendError(res, err.message, 500);
  }
});

router.get('/admin/orders', async (req, res) => {
  try {
    const db = await getDb();
    const orders = await db.collection('orders').find({}).sort({ id: -1 }).limit(100).toArray();
    return sendSuccess(res, orders.map((o) => ({ ...o, _id: undefined, id: Number(o.id) })));
  } catch (err) {
    return sendError(res, err.message, 500);
  }
});

async function restoreOrderStock(db, order) {
  for (const item of order.items || []) {
    if (item.variant_id) {
      await db.collection('products').updateOne(
        { 'variants.id': Number(item.variant_id) },
        { $inc: { 'variants.$.stock_qty': Number(item.quantity || 0) } }
      );
    }
  }
}

router.patch('/admin/orders/:id', async (req, res) => {
  try {
    const db = await getDb();
    const orderId = Number(req.params.id);
    const data = req.body || {};

    const existing = await db.collection('orders').findOne({ id: orderId });
    if (!existing) return sendError(res, 'Order not found.', 404);

    const updates = {};
    const allowedStatuses = ['placed', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled'];
    const allowedPayment = ['pending', 'paid', 'failed', 'cod_pending', 'refunded'];

    if (data.order_status && allowedStatuses.includes(data.order_status)) {
      updates.order_status = data.order_status;
    }
    if (data.payment_status && allowedPayment.includes(data.payment_status)) {
      updates.payment_status = data.payment_status;
    }
    if (Object.prototype.hasOwnProperty.call(data, 'tracking_number')) {
      updates.tracking_number = cleanString(data.tracking_number, 120) || null;
    }
    if (Object.prototype.hasOwnProperty.call(data, 'courier_name')) {
      updates.courier_name = cleanString(data.courier_name, 100) || null;
    }

    if (Object.keys(updates).length === 0) {
      return sendError(res, 'No valid order fields provided to update.', 422);
    }

    await db.collection('orders').updateOne({ id: orderId }, { $set: updates });
    let restored = false;
    if (updates.order_status === 'cancelled' && existing.order_status !== 'cancelled') {
      await restoreOrderStock(db, existing);
      restored = true;
    }

    return sendSuccess(res, { updated: true, stock_restored: restored });
  } catch (err) {
    return sendError(res, err.message, 500);
  }
});

router.post('/admin/orders/:id/refund', async (req, res) => {
  try {
    const db = await getDb();
    const config = getConfig();
    const orderId = Number(req.params.id);
    const reason = cleanString(req.body?.reason || 'Customer requested refund / cancellation', 200);

    const order = await db.collection('orders').findOne({ id: orderId });
    if (!order) return sendError(res, 'Order not found.', 404);
    if (order.payment_status === 'refunded') {
      return sendError(res, 'This order is already marked refunded.', 422);
    }

    let gatewayRefundId = null;
    if (
      order.payment_method === 'razorpay' &&
      order.payment_status === 'paid' &&
      order.razorpay_payment_id &&
      config.razorpay.enabled &&
      config.razorpay.keyId
    ) {
      const authHeader = 'Basic ' + Buffer.from(`${config.razorpay.keyId}:${config.razorpay.keySecret}`).toString('base64');
      const r = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(order.razorpay_payment_id)}/refund`, {
        method: 'POST',
        headers: {
          Authorization: authHeader,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: Math.round(Number(order.total_amount || 0) * 100),
          notes: { order_number: order.order_number, reason },
        }),
      });
      const decoded = await r.json();
      if (!r.ok || !decoded?.id) {
        return sendError(res, 'Razorpay refund failed: ' + (decoded?.error?.description || 'Gateway error'), 502);
      }
      gatewayRefundId = decoded.id;
    }

    const nextPaymentStatus = order.payment_status === 'paid' ? 'refunded' : 'failed';
    const noteAppend = `${order.notes || ''} | Refund/Cancel: ${reason}${gatewayRefundId ? ` (RZP Refund: ${gatewayRefundId})` : ''}`.trim();

    await db.collection('orders').updateOne(
      { id: orderId },
      {
        $set: {
          order_status: 'cancelled',
          payment_status: nextPaymentStatus,
          notes: noteAppend.slice(0, 500),
        },
      }
    );

    let restored = false;
    if (order.order_status !== 'cancelled') {
      await restoreOrderStock(db, order);
      restored = true;
    }

    return sendSuccess(res, {
      refunded: true,
      order_status: 'cancelled',
      payment_status: nextPaymentStatus,
      stock_restored: restored,
      gateway_refund_id: gatewayRefundId,
    });
  } catch (err) {
    return sendError(res, err.message, 500);
  }
});

router.get('/admin/settings', async (req, res) => {
  try {
    const db = await getDb();
    return sendSuccess(res, await getSettingsMap(db));
  } catch (err) {
    return sendError(res, err.message, 500);
  }
});

router.put('/admin/settings', requireOwner, async (req, res) => {
  try {
    const db = await getDb();
    const data = req.body || {};
    const ops = [];
    for (const [key, value] of Object.entries(data)) {
      const cleanKey = String(key).replace(/[^a-z0-9_]/gi, '');
      if (!cleanKey) continue;
      ops.push({
        updateOne: {
          filter: { setting_key: cleanKey },
          update: { $set: { setting_key: cleanKey, setting_value: String(value ?? '') } },
          upsert: true,
        },
      });
    }
    if (ops.length > 0) {
      await db.collection('site_settings').bulkWrite(ops);
    }
    await logAudit(db, req.authUser, 'settings.update', 'site_settings', `Updated ${ops.length} setting keys`);
    return sendSuccess(res, { updated: true, settings: await getSettingsMap(db) });
  } catch (err) {
    return sendError(res, err.message, 500);
  }
});

router.get('/admin/coupons', async (req, res) => {
  try {
    const db = await getDb();
    const rows = await db.collection('coupons').find({}).sort({ id: -1 }).toArray();
    return sendSuccess(res, rows.map((c) => ({ ...c, _id: undefined, id: Number(c.id) })));
  } catch (err) {
    return sendError(res, err.message, 500);
  }
});

router.post('/admin/coupons', async (req, res) => {
  try {
    const db = await getDb();
    const data = req.body || {};
    requireFields(data, ['code', 'discount_type', 'discount_value']);

    const code = cleanString(data.code, 50).toUpperCase();
    const discountType = data.discount_type === 'fixed' ? 'fixed' : 'percent';
    const discountValue = Number(data.discount_value);
    const minOrderAmount = Math.max(0, Number(data.min_order_amount || 0));

    const existing = await db.collection('coupons').findOne({ code });
    if (existing) {
      await db.collection('coupons').updateOne(
        { id: existing.id },
        { $set: { discount_type: discountType, discount_value: discountValue, min_order_amount: minOrderAmount, is_active: 1 } }
      );
    } else {
      await db.collection('coupons').insertOne({
        id: await nextId(db, 'coupons'),
        code,
        discount_type: discountType,
        discount_value: discountValue,
        min_order_amount: minOrderAmount,
        expires_at: null,
        is_active: 1,
      });
    }
    return sendSuccess(res, { saved: true });
  } catch (err) {
    return sendError(res, err.message, err.statusCode || 422);
  }
});

router.delete('/admin/coupons/:id', async (req, res) => {
  try {
    const db = await getDb();
    await db.collection('coupons').deleteOne({ id: Number(req.params.id) });
    return sendSuccess(res, { deleted: true });
  } catch (err) {
    return sendError(res, err.message, 500);
  }
});

router.patch('/admin/coupons/:id', async (req, res) => {
  try {
    const db = await getDb();
    const id = Number(req.params.id);
    const cur = await db.collection('coupons').findOne({ id });
    if (cur) {
      await db.collection('coupons').updateOne({ id }, { $set: { is_active: Number(cur.is_active) === 1 ? 0 : 1 } });
    }
    return sendSuccess(res, { toggled: true });
  } catch (err) {
    return sendError(res, err.message, 500);
  }
});

router.get('/admin/engagement', async (req, res) => {
  try {
    const db = await getDb();
    const [subs, msgs] = await Promise.all([
      db.collection('newsletter_subscribers').find({}).sort({ id: -1 }).limit(200).toArray(),
      db.collection('contact_messages').find({}).sort({ id: -1 }).limit(200).toArray(),
    ]);
    return sendSuccess(res, {
      subscribers: subs.map((s) => ({ ...s, _id: undefined, id: Number(s.id) })),
      messages: msgs.map((m) => ({ ...m, _id: undefined, id: Number(m.id) })),
    });
  } catch (err) {
    return sendError(res, err.message, 500);
  }
});

router.patch('/admin/messages/:id', async (req, res) => {
  try {
    const db = await getDb();
    const status = ['new', 'read', 'replied'].includes(req.body?.status) ? req.body.status : 'read';
    await db.collection('contact_messages').updateOne({ id: Number(req.params.id) }, { $set: { status } });
    return sendSuccess(res, { updated: true });
  } catch (err) {
    return sendError(res, err.message, 500);
  }
});

/**
 * Permanent cloud image upload stored directly in MongoDB `media` collection
 * and served via GET /api/media/:id so uploads survive Render & Vercel redeploys.
 */
router.post('/admin/upload', upload.single('image'), async (req, res) => {
  try {
    if (!req.file || !req.file.buffer) {
      return sendError(res, 'No image file provided.', 400);
    }
    const allowedMimes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml'];
    if (!allowedMimes.includes(req.file.mimetype)) {
      return sendError(res, 'Unsupported image type. Allowed: JPG, PNG, WebP, GIF, SVG.', 422);
    }

    const db = await getDb();
    const id = await nextId(db, 'media');
    const folder = cleanString(req.body?.folder || 'products', 40);

    await db.collection('media').insertOne({
      id,
      folder,
      original_name: req.file.originalname,
      mime_type: req.file.mimetype,
      size: req.file.size,
      data: new Binary(req.file.buffer),
      created_at: new Date().toISOString(),
    });

    return sendSuccess(res, { url: `/api/media/${id}` }, 201);
  } catch (err) {
    return sendError(res, err.message, 500);
  }
});

// Media Library listing & safe delete (Owner only)
router.get('/admin/media', async (req, res) => {
  try {
    const db = await getDb();
    // Ensure index exists so MongoDB never exceeds 32MB in-memory sort limit
    await db.collection('media').createIndex({ id: -1 }).catch(() => {});

    const filter = {};
    const folder = cleanString(req.query?.folder || '', 40).toLowerCase();
    const q = cleanString(req.query?.q || '', 100).toLowerCase();
    if (folder && folder !== 'all') {
      filter.folder = folder;
    }

    let docs;
    try {
      docs = await db
        .collection('media')
        .find(filter, { projection: { data: 0 } })
        .sort({ id: -1 })
        .allowDiskUse(true)
        .limit(400)
        .toArray();
    } catch {
      docs = await db
        .collection('media')
        .find(filter, { projection: { data: 0 } })
        .sort({ _id: -1 })
        .limit(400)
        .toArray();
    }

    if (q) {
      docs = docs.filter((m) => {
        const name = String(m.original_name || '').toLowerCase();
        const url = `/api/media/${m.id}`;
        const f = String(m.folder || '').toLowerCase();
        return name.includes(q) || url.includes(q) || f.includes(q);
      });
    }

    // Build light usage map so Admin can see where each uploaded asset is referenced
    const [productsRaw, categoriesRaw, collectionsRaw, settingsRows] = await Promise.all([
      db.collection('products').find({}, { projection: { name: 1, images: 1, color_galleries: 1 } }).toArray(),
      db.collection('categories').find({}, { projection: { name: 1, image_url: 1, banner_image_url: 1, banner_images_json: 1 } }).toArray(),
      db.collection('collections').find({}, { projection: { name: 1, image_url: 1, banner_image_url: 1, banner_images_json: 1 } }).toArray(),
      db.collection('site_settings').find({}).toArray(),
    ]);

    const usageMap = new Map();
    const trackUsage = (strOrUrl, label) => {
      if (!strOrUrl) return;
      const matches = String(strOrUrl).match(/\/api\/media\/\d+/g);
      if (!matches) return;
      for (const mUrl of matches) {
        if (!usageMap.has(mUrl)) usageMap.set(mUrl, new Set());
        usageMap.get(mUrl).add(label);
      }
    };

    for (const p of productsRaw) {
      for (const im of p.images || []) trackUsage(im?.image_url, `Product: ${p.name}`);
      for (const cg of p.color_galleries || []) {
        for (const im of cg?.images || []) trackUsage(im?.image_url, `Product (${cg.color_name}): ${p.name}`);
      }
    }
    for (const c of categoriesRaw) {
      trackUsage(c.image_url, `Category: ${c.name}`);
      trackUsage(c.banner_image_url, `Category Banner: ${c.name}`);
      trackUsage(c.banner_images_json, `Category Banner: ${c.name}`);
    }
    for (const c of collectionsRaw) {
      trackUsage(c.image_url, `Style: ${c.name}`);
      trackUsage(c.banner_image_url, `Style Banner: ${c.name}`);
      trackUsage(c.banner_images_json, `Style Banner: ${c.name}`);
    }
    for (const s of settingsRows) {
      if (String(s.setting_value || '').includes('/api/media/')) {
        const prettyKey = String(s.setting_key || 'Setting').replace(/_json$/, '').replace(/_/g, ' ');
        trackUsage(s.setting_value, `Setting: ${prettyKey}`);
      }
    }

    return sendSuccess(
      res,
      docs.map((m) => {
        const url = `/api/media/${m.id}`;
        const used = Array.from(usageMap.get(url) || []).slice(0, 5);
        return {
          id: Number(m.id),
          url,
          folder: m.folder || 'uploads',
          original_name: m.original_name || '',
          mime_type: m.mime_type || 'image/webp',
          size: Number(m.size || 0),
          created_at: m.created_at,
          used_in: used,
        };
      })
    );
  } catch (err) {
    return sendError(res, 'Could not load Media Library right now. Please try again.', 500);
  }
});

router.delete('/admin/media/:id', requireOwner, async (req, res) => {
  try {
    const db = await getDb();
    const id = Number(req.params.id);
    await db.collection('media').deleteOne({ id });
    await logAudit(db, req.authUser, 'media.delete', `/api/media/${id}`);
    return sendSuccess(res, { deleted: true });
  } catch (err) {
    return sendError(res, err.message, 500);
  }
});

// Audit Log & Staff Role Management (Owner Only)
router.get('/admin/audit-logs', requireOwner, async (req, res) => {
  try {
    const db = await getDb();
    const logs = await db.collection('audit_logs').find({}).sort({ created_at: -1 }).limit(100).toArray();
    return sendSuccess(res, logs.map((l) => ({ ...l, _id: undefined })));
  } catch (err) {
    return sendError(res, err.message, 500);
  }
});

router.get('/admin/staff', requireOwner, async (req, res) => {
  try {
    const db = await getDb();
    const rows = await db
      .collection('users')
      .find({ role: { $in: ['admin', 'owner', 'staff'] } }, { projection: { password_hash: 0 } })
      .sort({ id: 1 })
      .toArray();
    return sendSuccess(res, rows.map((u) => ({ ...u, _id: undefined, id: Number(u.id) })));
  } catch (err) {
    return sendError(res, err.message, 500);
  }
});

router.post('/admin/staff', requireOwner, async (req, res) => {
  try {
    const db = await getDb();
    requireFields(req.body, ['name', 'email', 'password', 'role']);
    const name = cleanString(req.body.name, 120);
    const email = cleanString(req.body.email, 180).toLowerCase();
    const password = String(req.body.password || '');
    const role = ['staff', 'owner'].includes(String(req.body.role || '').toLowerCase())
      ? String(req.body.role).toLowerCase()
      : 'staff';

    if (!isValidEmail(email)) return sendError(res, 'Valid email required.', 422);
    if (password.length < 8) return sendError(res, 'Password must be at least 8 characters.', 422);

    const dup = await db.collection('users').findOne({ email });
    if (dup) return sendError(res, 'An account with this email already exists.', 409);

    const userId = await nextId(db, 'users');
    const hash = await bcrypt.hash(password, 10);
    await db.collection('users').insertOne({
      id: userId,
      name,
      email,
      password_hash: hash,
      role,
      email_verified: 1,
      created_at: new Date().toISOString(),
    });
    await logAudit(db, req.authUser, 'staff.create', email, `Role: ${role}`);
    return sendSuccess(res, { id: userId, email, role }, 201);
  } catch (err) {
    return sendError(res, err.message, 500);
  }
});

// Product Reviews Moderation (Admin)
router.get('/admin/reviews', async (req, res) => {
  try {
    const db = await getDb();
    const [reviewsRaw, productsRaw] = await Promise.all([
      db.collection('reviews').find({}).sort({ id: -1 }).limit(200).toArray(),
      db.collection('products').find({}, { projection: { id: 1, name: 1, slug: 1, sku: 1 } }).toArray(),
    ]);
    const prodMap = new Map(productsRaw.map((p) => [Number(p.id), p]));
    return sendSuccess(
      res,
      reviewsRaw.map((r) => {
        const prod = prodMap.get(Number(r.product_id));
        return {
          ...r,
          _id: undefined,
          id: Number(r.id),
          images: Array.isArray(r.images) ? r.images : [],
          product_name: r.product_name || prod?.name || `Product #${r.product_id}`,
          product_slug: r.product_slug || prod?.slug || '',
          product_sku: prod?.sku || '',
        };
      })
    );
  } catch (err) {
    return sendError(res, err.message, 500);
  }
});

router.post('/admin/reviews', async (req, res) => {
  try {
    const db = await getDb();
    const productId = Number(req.body?.product_id || 0);
    if (!productId) return sendError(res, 'Please select a product.', 422);

    const prod = await db.collection('products').findOne({ id: productId });
    if (!prod) return sendError(res, 'Selected product not found.', 404);

    const userName = cleanString(req.body?.user_name || '', 100);
    if (userName.length < 2) {
      return sendError(res, 'Please enter the customer name (minimum 2 characters).', 422);
    }
    const userEmail = cleanString(req.body?.user_email || '', 180).toLowerCase();
    const rating = Math.round(Number(req.body?.rating || 5));
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      return sendError(res, 'Rating must be between 1 and 5.', 422);
    }
    const title = cleanString(req.body?.title || '', 120);
    const comment = cleanString(req.body?.comment || '', 1000);
    if (comment.length < 3) {
      return sendError(res, 'Please enter a review comment (minimum 3 characters).', 422);
    }

    const images = Array.isArray(req.body?.images)
      ? req.body.images
          .map((u) => cleanString(u, 500))
          .filter((u) => u && /^(\/api\/media\/|\/assets\/|https?:\/\/)/i.test(u))
          .slice(0, 6)
      : [];

    const verifiedPurchase = req.body?.verified_purchase !== false;
    const status = ['approved', 'pending', 'rejected'].includes(req.body?.status)
      ? req.body.status
      : 'approved';
    const rawDate = cleanString(req.body?.created_at || '', 40);
    const parsedDate = rawDate && !Number.isNaN(Date.parse(rawDate)) ? new Date(rawDate).toISOString() : new Date().toISOString();

    const doc = {
      id: await nextId(db, 'reviews'),
      product_id: Number(prod.id),
      product_name: prod.name,
      product_slug: prod.slug,
      user_id: 0,
      user_name: userName,
      user_email: userEmail,
      order_id: 0,
      order_number: cleanString(req.body?.order_number || '', 60) || (verifiedPurchase ? 'Verified Store Buyer' : 'Customer Feedback'),
      rating,
      title,
      comment,
      images,
      status,
      verified_purchase: verifiedPurchase,
      created_by_admin: true,
      created_at: parsedDate,
    };

    await db.collection('reviews').insertOne(doc);
    await logAudit(db, req.authUser, 'review.create', `${prod.name} (${userName})`, `${rating} stars, ${images.length} images`);
    return sendSuccess(res, { review: { ...doc, _id: undefined } }, 201);
  } catch (err) {
    return sendError(res, err.message, 500);
  }
});

router.patch('/admin/reviews/:id', async (req, res) => {
  try {
    const db = await getDb();
    const id = Number(req.params.id);
    const status = ['approved', 'pending', 'rejected'].includes(req.body?.status) ? req.body.status : 'approved';
    await db.collection('reviews').updateOne({ id }, { $set: { status } });
    await logAudit(db, req.authUser, 'review.moderate', `review#${id}`, `Status: ${status}`);
    return sendSuccess(res, { id, status });
  } catch (err) {
    return sendError(res, err.message, 500);
  }
});

router.delete('/admin/reviews/:id', async (req, res) => {
  try {
    const db = await getDb();
    const id = Number(req.params.id);
    await db.collection('reviews').deleteOne({ id });
    await logAudit(db, req.authUser, 'review.delete', `review#${id}`);
    return sendSuccess(res, { deleted: true });
  } catch (err) {
    return sendError(res, err.message, 500);
  }
});

// Offer & New Arrival Broadcast Campaigns (Admin)
router.get('/admin/campaigns', async (req, res) => {
  try {
    const db = await getDb();
    const rows = await db.collection('campaigns').find({}).sort({ id: -1 }).limit(25).toArray();
    return sendSuccess(res, {
      smtp_configured: isSmtpConfigured(),
      campaigns: rows.map((c) => ({ ...c, _id: undefined, id: Number(c.id) })),
    });
  } catch (err) {
    return sendError(res, err.message, 500);
  }
});

router.post('/admin/campaigns/send', async (req, res) => {
  try {
    const db = await getDb();
    requireFields(req.body, ['subject', 'message']);
    const subject = cleanString(req.body.subject, 160);
    const heading = cleanString(req.body.heading || subject, 180);
    const message = String(req.body.message || '').trim().slice(0, 3000);
    const campaignType = req.body.campaign_type === 'new_arrival' ? 'new_arrival' : 'offer';
    const audience = ['subscribers', 'customers', 'all'].includes(req.body.audience) ? req.body.audience : 'all';
    const couponCode = cleanString(req.body.coupon_code || '', 40).toUpperCase();
    const ctaLabel = cleanString(req.body.cta_label || (campaignType === 'new_arrival' ? 'Shop New Arrivals' : 'Claim Offer Now'), 60);
    const ctaUrl = cleanString(req.body.cta_url || (campaignType === 'new_arrival' ? '/new-arrivals' : '/shop?on_sale=1'), 300);

    const recipientsMap = new Map();
    if (audience === 'subscribers' || audience === 'all') {
      const subs = await db.collection('newsletter_subscribers').find({}).toArray();
      for (const s of subs) {
        const em = String(s.email || '').trim().toLowerCase();
        if (isValidEmail(em) && !recipientsMap.has(em)) {
          recipientsMap.set(em, { email: em, name: 'MOWS Style Club Member' });
        }
      }
    }
    if (audience === 'customers' || audience === 'all') {
      const custs = await db.collection('users').find({ role: 'customer' }).toArray();
      for (const u of custs) {
        const em = String(u.email || '').trim().toLowerCase();
        if (isValidEmail(em)) {
          recipientsMap.set(em, { email: em, name: u.name || 'MOWS Customer' });
        }
      }
    }

    const recipients = Array.from(recipientsMap.values());
    let sentCount = 0;
    let failedCount = 0;
    const smtpConfigured = isSmtpConfigured();

    if (smtpConfigured) {
      for (const r of recipients) {
        const resMail = await sendCampaignEmail({
          toEmail: r.email,
          name: r.name,
          subject,
          heading,
          message,
          campaignType,
          couponCode,
          ctaLabel,
          ctaUrl,
        });
        if (resMail.sent) sentCount++;
        else failedCount++;
      }
    }

    const campDoc = {
      id: await nextId(db, 'campaigns'),
      subject,
      heading,
      message,
      campaign_type: campaignType,
      audience,
      coupon_code: couponCode,
      cta_label: ctaLabel,
      cta_url: ctaUrl,
      total_recipients: recipients.length,
      sent_count: sentCount,
      failed_count: failedCount,
      delivery_mode: smtpConfigured ? 'smtp' : 'staging_logged',
      sent_by: req.authUser?.email || 'admin',
      created_at: new Date().toISOString(),
    };

    await db.collection('campaigns').insertOne(campDoc);
    await logAudit(
      db,
      req.authUser,
      'campaign.send',
      `${campaignType}:${audience}`,
      `${subject} (${recipients.length} recipients, sent=${sentCount})`
    );

    return sendSuccess(res, {
      campaign: { ...campDoc, _id: undefined },
      smtp_configured: smtpConfigured,
      total_recipients: recipients.length,
      sent_count: sentCount,
      failed_count: failedCount,
      message: smtpConfigured
        ? `Sent "${subject}" to ${sentCount} of ${recipients.length} recipients.`
        : `Campaign logged in staging mode for ${recipients.length} recipients (configure SMTP_* in .env for live email delivery).`,
    });
  } catch (err) {
    return sendError(res, err.message, 500);
  }
});

module.exports = router;
