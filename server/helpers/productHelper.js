const DEFAULT_AGE_CATEGORIES = [
  { id: '1-2y', label: '1–2 Years', size: '1-2Y', sizes: ['1-2Y'], enabled: false },
  { id: '2-3y', label: '2–3 Years', size: '2-3Y', sizes: ['2-3Y'], enabled: false },
  { id: '3-4y', label: '3–4 Years', size: '3-4Y', sizes: ['3-4Y'], enabled: false },
  { id: '4-6y', label: '4–6 Years', size: '4-5Y', sizes: ['4-5Y', '6-7Y', '4-8Y'], enabled: true },
  { id: '7-9y', label: '7–9 Years', size: '8-9Y', sizes: ['6-7Y', '8-9Y', '9-12Y'], enabled: true },
  { id: '10-12y', label: '10–12 Years', size: '10-11Y', sizes: ['10-11Y', '12-13Y', '9-12Y'], enabled: true },
  { id: '13-16y', label: '13–16 Years', size: '13-16Y', sizes: ['12-13Y', '13-16Y', '14-15Y', '15-16Y'], enabled: true },
];

const DEFAULT_GENDER_OPTIONS = [
  { id: 'boys', label: 'Boys', enabled: true },
  { id: 'girls', label: 'Girls', enabled: false },
  { id: 'unisex', label: 'Unisex', enabled: false },
];

function normSizeKey(val = '') {
  return String(val || '').replace(/\u00a0/g, ' ').replace(/\s+/g, '').toUpperCase();
}

function getCatalogRules(settings = {}, activeProductsRaw = []) {
  let ageList = DEFAULT_AGE_CATEGORIES;
  if (settings.age_categories_json) {
    try {
      const parsed = JSON.parse(settings.age_categories_json);
      if (Array.isArray(parsed) && parsed.length > 0) ageList = parsed;
    } catch {}
  }

  let genderList = DEFAULT_GENDER_OPTIONS;
  if (settings.gender_options_json) {
    try {
      const parsed = JSON.parse(settings.gender_options_json);
      if (Array.isArray(parsed) && parsed.length > 0) genderList = parsed;
    } catch {}
  }

  const autoBlockEmptyAges = String(settings.auto_block_empty_ages || '0') === '1';

  // Compute stock available per normalized size across active products (excluding per-variant is_blocked)
  const sizeStockMap = new Map();
  const genderStockMap = new Map();
  for (const p of activeProductsRaw) {
    const vars = Array.isArray(p.variants) ? p.variants : [];
    let prodAvail = 0;
    for (const v of vars) {
      if (v?.is_blocked) continue;
      const qty = Math.max(0, Number(v?.stock_qty || 0));
      prodAvail += qty;
      const sk = normSizeKey(v?.size || '');
      if (sk) sizeStockMap.set(sk, (sizeStockMap.get(sk) || 0) + qty);
    }
    const gKey = String(p.gender || 'Boys').trim().toLowerCase() || 'boys';
    if (prodAvail > 0) {
      genderStockMap.set(gKey, (genderStockMap.get(gKey) || 0) + 1);
    }
  }

  const ageCategories = ageList.map((a) => {
    const id = String(a?.id || a?.size || a?.label || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const rawSizes = Array.isArray(a?.sizes) && a.sizes.length > 0
      ? a.sizes
      : String(a?.size || id).split(/[,|]+/).map((s) => s.trim()).filter(Boolean);
    const normSizes = rawSizes.map(normSizeKey).filter(Boolean);
    let inStockCount = 0;
    for (const sz of normSizes) {
      inStockCount += sizeStockMap.get(sz) || 0;
    }
    const adminEnabled = a?.enabled !== false;
    const autoBlocked = autoBlockEmptyAges && inStockCount <= 0;
    return {
      id,
      label: String(a?.label || a?.size || id).trim(),
      size: String(a?.size || rawSizes[0] || '').trim(),
      sizes: rawSizes,
      enabled: adminEnabled,
      auto_blocked: autoBlocked,
      effective_blocked: !adminEnabled || autoBlocked,
      in_stock_count: inStockCount,
    };
  });

  // A size is globally blocked only if at least one blocked age category contains it AND no active unblocked age category includes it
  const activeSizesSet = new Set();
  const candidateBlockedSizes = new Set();
  for (const a of ageCategories) {
    const targets = a.sizes.map(normSizeKey);
    if (a.effective_blocked) {
      targets.forEach((s) => candidateBlockedSizes.add(s));
    } else {
      targets.forEach((s) => activeSizesSet.add(s));
    }
  }
  const blockedSizesSet = new Set(
    Array.from(candidateBlockedSizes).filter((s) => !activeSizesSet.has(s))
  );

  const genders = genderList.map((g) => {
    const label = String(g?.label || g?.id || 'Boys').trim();
    const id = String(g?.id || label).trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const enabled = g?.enabled !== false;
    return {
      id,
      label,
      enabled,
      effective_blocked: !enabled,
      product_count: genderStockMap.get(label.toLowerCase()) || 0,
    };
  });

  const blockedGendersSet = new Set(
    genders.filter((g) => g.effective_blocked).map((g) => g.label.toLowerCase())
  );

  return {
    age_categories: ageCategories,
    genders,
    auto_block_empty_ages: autoBlockEmptyAges,
    blockedSizesSet,
    blockedGendersSet,
  };
}

function hydrateProduct(doc, collectionMap = new Map(), catalogRules = null) {
  if (!doc) return null;
  const col = doc.collection_id ? collectionMap.get(Number(doc.collection_id)) : null;
  const imgs = Array.isArray(doc.images) ? [...doc.images].sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0)) : [];
  const vars = Array.isArray(doc.variants)
    ? [...doc.variants]
        .sort((a, b) => (a.id || 0) - (b.id || 0))
        .map((v) => {
          const rawQty = Math.max(0, Number(v.stock_qty || 0));
          const varBlocked = Boolean(v.is_blocked);
          const ageBlocked = catalogRules?.blockedSizesSet?.has(normSizeKey(v.size || '')) || false;
          const effectiveQty = catalogRules ? (varBlocked || ageBlocked ? 0 : rawQty) : rawQty;
          return {
            ...v,
            is_blocked: varBlocked,
            is_age_blocked: ageBlocked,
            raw_stock_qty: rawQty,
            stock_qty: effectiveQty,
            price_override:
              v.price_override !== null &&
              v.price_override !== undefined &&
              String(v.price_override).trim() !== '' &&
              Number(v.price_override) > 0
                ? Number(v.price_override)
                : null,
          };
        })
    : [];

  const price = Number(doc.price || 0);
  const compareAt = doc.compare_at_price !== null && doc.compare_at_price !== undefined && doc.compare_at_price !== ''
    ? Number(doc.compare_at_price)
    : null;

  const colorsMap = new Map();
  const sizes = [];
  let totalStock = 0;
  let defaultVariant = null;

  for (const v of vars) {
    const cName = v.color_name || 'Royal Navy';
    if (!colorsMap.has(cName)) {
      colorsMap.set(cName, { name: cName, hex: v.color_hex || '#09226C' });
    }
    if (v.size && (!catalogRules || (!v.is_blocked && !v.is_age_blocked)) && !sizes.includes(v.size)) {
      sizes.push(v.size);
    }
    const qty = Math.max(0, Number(v.stock_qty || 0));
    totalStock += qty;
    if (!defaultVariant || (defaultVariant.stock_qty <= 0 && qty > 0)) {
      defaultVariant = {
        id: Number(v.id),
        sku: v.sku || doc.sku,
        color_name: cName,
        color_hex: v.color_hex || '#09226C',
        size: v.size,
        stock_qty: qty,
        price: v.price_override !== null && v.price_override !== undefined ? Number(v.price_override) : price,
      };
    }
  }

  return {
    ...doc,
    _id: undefined,
    id: Number(doc.id),
    gender: String(doc.gender || 'Boys').trim() || 'Boys',
    collection_id: doc.collection_id ? Number(doc.collection_id) : null,
    collection_name: doc.collection_name || col?.name || null,
    collection_slug: doc.collection_slug || col?.slug || null,
    price,
    compare_at_price: compareAt,
    primary_image: imgs[0]?.image_url || '/assets/products/mini-rebels-tee.jpg',
    images: imgs,
    colors: Array.from(colorsMap.values()),
    sizes,
    total_stock: totalStock,
    default_variant: defaultVariant,
    variants: vars,
  };
}

function normalizeSpace(val = '') {
  return String(val || '')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function matchCategoryProduct(catName, catLink, prodCategory, prodCollectionId, collectionSlugToId) {
  let catL = normalizeSpace(catName).toLowerCase();
  const prodCatL = normalizeSpace(prodCategory).toLowerCase();

  if (catLink) {
    const catMatch = String(catLink).match(/[?&]category=([^&]+)/i);
    if (catMatch) {
      catL = normalizeSpace(decodeURIComponent(catMatch[1].replace(/\+/g, ' '))).toLowerCase();
    } else {
      const colMatch = String(catLink).match(/\/collections\/([a-z0-9-]+)/i);
      if (colMatch) {
        const slug = colMatch[1].toLowerCase();
        if (collectionSlugToId.has(slug) && Number(prodCollectionId) === Number(collectionSlugToId.get(slug))) {
          return true;
        }
      }
    }
  }

  if (!catL || !prodCatL) return false;
  if (catL === 't-shirts' || catL === 'tshirts') {
    return prodCatL.includes('t-shirt') || prodCatL === catL;
  }
  if (catL === 'bottoms') {
    return ['cargo pants', 'joggers', 'shorts', 'relaxed pants'].includes(prodCatL) || prodCatL.includes('bottom');
  }
  if (catL.includes('co-ord') || catL.includes('coord') || catL.includes('co-ordinated')) {
    return prodCatL.includes('co-ord') || prodCatL.includes('coord') || prodCatL.includes('set');
  }
  if (catL.includes('hoodie') || catL.includes('sweatshirt')) {
    return prodCatL.includes('hoodie') || prodCatL.includes('sweatshirt');
  }
  return prodCatL === catL || prodCatL.includes(catL);
}

function getPreviewImagesForLink(inStockProducts = [], collectionSlugToId = new Map(), linkUrl = '', offerProductIds = [], limit = 8) {
  const seen = [];
  const addImg = (p) => {
    const img = p?.primary_image || '';
    if (img && !seen.includes(img)) seen.push(img);
  };

  if (Array.isArray(offerProductIds) && offerProductIds.length > 0) {
    const byId = new Map(inStockProducts.map((p) => [Number(p.id), p]));
    for (const rawId of offerProductIds) {
      const p = byId.get(Number(rawId));
      if (p) addImg(p);
    }
    if (seen.length > 0) return seen.slice(0, limit);
  }

  const target = normalizeSpace(linkUrl);
  if (!target) return [];

  let filtered = [...inStockProducts];
  const colPathMatch = target.match(/\/collections\/([a-z0-9-]+)/i);
  const queryStr = target.includes('?') ? target.slice(target.indexOf('?') + 1) : '';
  const params = new URLSearchParams(queryStr);

  const colSlug = (params.get('collection') || (colPathMatch ? colPathMatch[1] : '') || '').trim().toLowerCase();
  if (colSlug) {
    const cid = collectionSlugToId.get(colSlug);
    filtered = filtered.filter((p) =>
      cid ? Number(p.collection_id) === Number(cid) : String(p.collection_slug || '').toLowerCase() === colSlug
    );
  }

  const catParam = params.get('category');
  if (catParam) {
    filtered = filtered.filter((p) =>
      matchCategoryProduct(catParam, '', p.category, p.collection_id, collectionSlugToId)
    );
  }

  const subParam = normalizeSpace(params.get('sub') || '').toLowerCase();
  if (subParam) {
    filtered = filtered.filter(
      (p) =>
        normalizeSpace(p.category).toLowerCase().includes(subParam) ||
        normalizeSpace(p.fit_type).toLowerCase().includes(subParam) ||
        normalizeSpace(p.name).toLowerCase().includes(subParam) ||
        normalizeSpace(p.short_description).toLowerCase().includes(subParam)
    );
  }

  if (params.get('on_sale') === '1') {
    filtered = filtered.filter((p) => p.compare_at_price && Number(p.compare_at_price) > Number(p.price));
  }
  if (target.startsWith('/new-arrivals') || params.get('new_arrivals') === '1') {
    filtered = filtered.filter((p) => Number(p.is_new_arrival) === 1);
  }
  if (target.startsWith('/best-sellers') || params.get('best_sellers') === '1') {
    filtered = filtered.filter((p) => Number(p.is_best_seller) === 1 || Number(p.is_featured) === 1);
  }

  for (const p of filtered) {
    addImg(p);
    if (seen.length >= limit) break;
  }
  return seen;
}

async function attachProductPreviewImages(db, collections, categories, preloadedActiveDocs = null) {
  const activeDocs = preloadedActiveDocs
    ? preloadedActiveDocs
    : await db
        .collection('products')
        .find({ status: 'active' })
        .sort({ id: -1 })
        .toArray();

  const available = activeDocs
    .map((p) => {
      const imgs = Array.isArray(p.images) ? [...p.images].sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0)) : [];
      const vars = Array.isArray(p.variants) ? p.variants : [];
      const totalStock =
        typeof p.total_stock === 'number'
          ? p.total_stock
          : vars.reduce((sum, v) => sum + Math.max(0, Number(v.stock_qty || 0)), 0);
      return {
        collection_id: p.collection_id ? Number(p.collection_id) : null,
        category: p.category || '',
        primary_image: p.primary_image || imgs[0]?.image_url || '',
        total_stock: totalStock,
      };
    })
    .filter((p) => p.primary_image && p.total_stock > 0);

  const slugMap = new Map();
  for (const c of collections) {
    if (c.slug && c.id) slugMap.set(String(c.slug).toLowerCase(), Number(c.id));
  }

  for (const col of collections) {
    const colId = Number(col.id || 0);
    const seen = [];
    for (const prod of available) {
      if (prod.collection_id === colId && !seen.includes(prod.primary_image)) {
        seen.push(prod.primary_image);
      }
    }
    col.preview_images = seen.slice(0, 8);
  }

  for (const cat of categories) {
    const seen = [];
    for (const prod of available) {
      if (
        matchCategoryProduct(cat.name, cat.link_url, prod.category, prod.collection_id, slugMap) &&
        !seen.includes(prod.primary_image)
      ) {
        seen.push(prod.primary_image);
      }
    }
    cat.preview_images = seen.slice(0, 8);
  }
}

async function getSettingsMap(db) {
  const rows = await db.collection('site_settings').find({}).toArray();
  const map = {};
  for (const r of rows) {
    map[r.setting_key] = r.setting_value;
  }
  return map;
}

module.exports = {
  DEFAULT_AGE_CATEGORIES,
  DEFAULT_GENDER_OPTIONS,
  normSizeKey,
  getCatalogRules,
  hydrateProduct,
  matchCategoryProduct,
  getPreviewImagesForLink,
  attachProductPreviewImages,
  getSettingsMap,
};
