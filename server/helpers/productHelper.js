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

function matchCategoryProduct(catName, catLink, prodCategory, prodCollectionId, collectionSlugToId) {
  let catL = String(catName || '').trim().toLowerCase();
  const prodCatL = String(prodCategory || '').trim().toLowerCase();

  if (catLink) {
    const catMatch = String(catLink).match(/[?&]category=([^&]+)/i);
    if (catMatch) {
      catL = decodeURIComponent(catMatch[1]).toLowerCase();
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
  if (catL.includes('co-ord') || catL.includes('coord')) {
    return prodCatL.includes('co-ord') || prodCatL.includes('coord') || prodCatL.includes('set');
  }
  if (catL.includes('hoodie') || catL.includes('sweatshirt')) {
    return prodCatL.includes('hoodie') || prodCatL.includes('sweatshirt');
  }
  return prodCatL === catL || prodCatL.includes(catL);
}

async function attachProductPreviewImages(db, collections, categories) {
  const activeDocs = await db
    .collection('products')
    .find({ status: 'active' })
    .sort({ is_new_arrival: -1, is_best_seller: -1, id: -1 })
    .toArray();

  const available = activeDocs
    .map((p) => {
      const imgs = Array.isArray(p.images) ? [...p.images].sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0)) : [];
      const vars = Array.isArray(p.variants) ? p.variants : [];
      const totalStock = vars.reduce((sum, v) => sum + Math.max(0, Number(v.stock_qty || 0)), 0);
      return {
        collection_id: p.collection_id ? Number(p.collection_id) : null,
        category: p.category || '',
        primary_image: imgs[0]?.image_url || '',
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
  attachProductPreviewImages,
  getSettingsMap,
};
