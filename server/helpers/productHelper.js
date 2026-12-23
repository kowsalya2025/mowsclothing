function hydrateProduct(doc, collectionMap = new Map()) {
  if (!doc) return null;
  const col = doc.collection_id ? collectionMap.get(Number(doc.collection_id)) : null;
  const imgs = Array.isArray(doc.images) ? [...doc.images].sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0)) : [];
  const vars = Array.isArray(doc.variants)
    ? [...doc.variants]
        .sort((a, b) => (a.id || 0) - (b.id || 0))
        .map((v) => ({
          ...v,
          price_override:
            v.price_override !== null &&
            v.price_override !== undefined &&
            String(v.price_override).trim() !== '' &&
            Number(v.price_override) > 0
              ? Number(v.price_override)
              : null,
        }))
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
    if (v.size && !sizes.includes(v.size)) {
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
  hydrateProduct,
  matchCategoryProduct,
  getPreviewImagesForLink,
  attachProductPreviewImages,
  getSettingsMap,
};
