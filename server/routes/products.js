const express = require('express');
const multer = require('multer');
const { Binary } = require('mongodb');
const { getDb, nextId } = require('../db');
const { cleanString, currentUser, requireUser, sendSuccess, sendError } = require('../helpers/auth');
const { hydrateProduct, getCatalogRules, getSettingsMap, matchProductSubcategory } = require('../helpers/productHelper');

const reviewUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 6 * 1024 * 1024 },
});

function sanitizeReviewImages(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((u) => cleanString(u, 500))
    .filter((u) => u && (/^(\/api\/media\/|\/assets\/|https?:\/\/)/i.test(u)))
    .slice(0, 4);
}

async function findDeliveredOrderForProduct(db, authUser, productId) {
  if (!authUser || !productId) return null;
  const uid = Number(authUser.sub || 0);
  const email = String(authUser.email || '').trim().toLowerCase();
  const userFilters = [];
  if (uid > 0) userFilters.push({ user_id: uid });
  if (email) userFilters.push({ customer_email: email });
  if (userFilters.length === 0) return null;

  return db.collection('orders').findOne({
    order_status: 'delivered',
    $or: userFilters,
    'items.product_id': Number(productId),
  });
}

const router = express.Router();

const SIZE_ORDER = ['1-2Y', '2-3Y', '3-4Y', '4-5Y', '5-6Y', '6-7Y', '8-9Y', '10-11Y', '12-13Y', '14-15Y', '15-16Y'];

const FALLBACK_AGE_GROUP_SIZES = {
  '1-2y': ['1-2Y'],
  '2-3y': ['2-3Y'],
  '3-4y': ['3-4Y'],
  '4-5y': ['4-5Y'],
  '4-6y': ['4-5Y', '6-7Y', '4-8Y'],
  '7-9y': ['6-7Y', '8-9Y', '9-12Y'],
  '10-12y': ['10-11Y', '12-13Y', '9-12Y'],
  '13-16y': ['12-13Y', '13-16Y', '14-15Y', '15-16Y'],
};

function normalizeCategoryLabel(val = '') {
  const clean = cleanString(val, 100).replace(/\s+/g, ' ');
  if (!clean) return '';
  const l = clean.toLowerCase();
  if (l === 'co-ordinated sets' || l === 'coordinated sets' || l === 'co-ord sets' || l === 'co-ords & sets') {
    return 'Co-ords & Sets';
  }
  if (l === 'hoodies' || l === 'hoodie' || l === 'hoodies & sweatshirts') {
    return 'Hoodies & Sweatshirts';
  }
  if (l === 'cargo pant' || l === 'cargo pants') return 'Cargo Pants';
  if (l === 'oversized t-shirt' || l === 'oversized t-shirts') return 'Oversized T-Shirts';
  if (l === 'graphic t-shirt' || l === 'graphic t-shirts') return 'Graphic T-Shirts';
  if (l === 'printed t-shirt' || l === 'printed t-shirts') return 'Printed T-Shirts';
  return clean;
}

function normalizeSizeLabel(val = '') {
  return cleanString(val, 30).replace(/\s+/g, '').toUpperCase();
}

const SEARCH_SYNONYM_GROUPS = [
  ['cargo', 'cargos', 'jogger', 'joggers', 'pant', 'pants', 'trousers', 'bottom', 'bottoms'],
  ['tee', 'tees', 't-shirt', 't-shirts', 'tshirt', 'tshirts'],
  ['coord', 'coords', 'co-ord', 'co-ords', 'co-ordinated', 'coordinated', 'set', 'sets'],
  ['hoodie', 'hoodies', 'sweatshirt', 'sweatshirts', 'fleece', 'pullover'],
  ['short', 'shorts', 'chino'],
  ['oversize', 'oversized', 'relaxed', 'baggy'],
];

function getExpandedTokens(tok = '') {
  const clean = tok.toLowerCase().trim();
  if (!clean) return [];
  for (const grp of SEARCH_SYNONYM_GROUPS) {
    if (grp.includes(clean)) return grp;
  }
  return [clean];
}

function splitColorTokens(raw = '') {
  return String(raw || '')
    .split(/[,/&|+]+/)
    .map((part) => cleanString(part, 50).replace(/\s+/g, ' '))
    .filter(Boolean);
}

function addDeduped(map, value, normalizer = (v) => cleanString(v, 120)) {
  const clean = normalizer(value || '');
  if (!clean) return;
  const key = clean.toLowerCase();
  if (!map.has(key)) map.set(key, clean);
}

router.get('/products', async (req, res) => {
  try {
    const db = await getDb();
    const [allActive, collectionsRaw, recentOrders, settings] = await Promise.all([
      db.collection('products').find({ status: 'active' }).toArray(),
      db.collection('collections').find({}).toArray(),
      db.collection('orders').find({ order_status: { $ne: 'cancelled' } }).sort({ id: -1 }).limit(20).toArray(),
      getSettingsMap(db),
    ]);

    const colMap = new Map(collectionsRaw.map((c) => [Number(c.id), c]));
    const catalogRules = getCatalogRules(settings, allActive);
    const hydratedAll = allActive
      .map((p) => hydrateProduct(p, colMap, catalogRules))
      .filter((p) => !catalogRules.blockedGendersSet.has(String(p.gender || 'Boys').toLowerCase()));

    const matchesCollectionSlug = (p, slug) => {
      if (!slug) return true;
      return (p.collection_slug || '') === slug;
    };

    const matchesCatQuery = (p, catRaw) => {
      if (!catRaw) return true;
      const catL = normalizeCategoryLabel(catRaw).toLowerCase();
      const pc = normalizeCategoryLabel(p.category || '').toLowerCase();
      if (catL === 't-shirts' || catL === 'tshirts') return pc.includes('t-shirt') || pc === catL;
      if (catL === 'bottoms') return ['cargo pants', 'joggers', 'shorts', 'relaxed pants'].includes(pc) || pc === catL;
      if (catL.includes('hoodie') || catL.includes('sweatshirt')) return pc.includes('hoodie') || pc.includes('sweatshirt') || pc === catL;
      if (catL.includes('co-ord') || catL.includes('coord') || catL.includes('co-ordinated')) return pc.includes('co-ord') || pc.includes('coord') || pc.includes('set');
      return pc === catL;
    };

    const matchesGenderQuery = (p, genderRaw) => {
      if (!genderRaw) return true;
      const g = cleanString(genderRaw, 60).toLowerCase();
      if (!g) return true;
      if (catalogRules.blockedGendersSet.has(g)) return false;
      const pg = String(p.gender || 'Boys').toLowerCase();
      if (g === 'boys' || g === 'girls') return pg === g || pg === 'unisex';
      return pg === g;
    };

    const colSlug = cleanString(req.query.collection || '', 100);
    const cat = cleanString(req.query.category || '', 100);
    const genderQuery = cleanString(req.query.gender || '', 60);

    // Base availability pool: active products with in-stock variants (respecting top-level merchandising scopes)
    let availableContextPool = hydratedAll.filter((p) => Number(p.total_stock || 0) > 0);
    if (req.query.offer_ids) {
      const idSet = new Set(
        String(req.query.offer_ids)
          .split(',')
          .map((n) => Number(n.trim()))
          .filter((n) => n > 0)
      );
      availableContextPool = availableContextPool.filter((p) => idSet.has(Number(p.id)));
    }
    const calcDiscountPct = (p) => {
      const cap = Number(p.compare_at_price || 0);
      const price = Number(p.price || 0);
      if (!cap || cap <= price) return 0;
      return Math.round(((cap - price) / cap) * 100);
    };
    const minDiscount =
      req.query.min_discount !== undefined && req.query.min_discount !== '' && !Number.isNaN(Number(req.query.min_discount))
        ? Number(req.query.min_discount)
        : null;
    const maxDiscount =
      req.query.max_discount !== undefined && req.query.max_discount !== '' && !Number.isNaN(Number(req.query.max_discount))
        ? Number(req.query.max_discount)
        : null;

    if (req.query.on_sale === '1') {
      availableContextPool = availableContextPool.filter((p) => p.compare_at_price && p.compare_at_price > p.price);
    }
    if (minDiscount !== null && minDiscount > 0) {
      availableContextPool = availableContextPool.filter((p) => calcDiscountPct(p) >= minDiscount);
    }
    if (maxDiscount !== null && maxDiscount > 0) {
      availableContextPool = availableContextPool.filter((p) => {
        const pct = calcDiscountPct(p);
        return pct > 0 && pct <= maxDiscount;
      });
    }
    if (req.query.new_arrivals === '1') {
      availableContextPool = availableContextPool.filter((p) => Number(p.is_new_arrival) === 1);
    }
    if (req.query.best_sellers === '1') {
      availableContextPool = availableContextPool.filter((p) => Number(p.is_best_seller) === 1 || Number(p.is_featured) === 1);
    }
    if (req.query.sub) {
      const subClean = cleanString(req.query.sub, 100);
      availableContextPool = availableContextPool.filter((p) => matchProductSubcategory(p, subClean));
    }
    if (req.query.min_price !== undefined && req.query.min_price !== '' && !Number.isNaN(Number(req.query.min_price))) {
      const minP = Number(req.query.min_price);
      availableContextPool = availableContextPool.filter((p) => p.price >= minP);
    }
    if (req.query.max_price !== undefined && req.query.max_price !== '' && !Number.isNaN(Number(req.query.max_price))) {
      const maxP = Number(req.query.max_price);
      availableContextPool = availableContextPool.filter((p) => p.price <= maxP);
    }
    let searchQueryLowerFacet = '';
    if (req.query.search) {
      searchQueryLowerFacet = cleanString(req.query.search, 120).toLowerCase();
      const tokens = searchQueryLowerFacet.split(/\s+/).filter(Boolean);
      availableContextPool = availableContextPool.filter((p) => {
        const colorNames = (p.colors || []).map((c) => String(c.name || '').toLowerCase()).join(' ');
        const haystack = [
          p.name || '',
          p.sku || '',
          p.category || '',
          p.collection_name || '',
          p.short_description || '',
          colorNames,
        ]
          .join(' ')
          .toLowerCase();
        return tokens.every((tok) => {
          const synonyms = getExpandedTokens(tok);
          return synonyms.some((syn) => {
            if (syn.length <= 2) {
              const escaped = syn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
              return new RegExp(`\\b${escaped}`, 'i').test(haystack);
            }
            return haystack.includes(syn);
          });
        });
      });
    }

    // Cross-scoped pools so selecting Gender (e.g. Girls) narrows Categories/Styles/Ages/Colors strictly to Girls availability,
    // while keeping sibling Genders / Categories / Collections selectable cleanly
    const genderPool = genderQuery
      ? availableContextPool.filter((p) => matchesGenderQuery(p, genderQuery))
      : availableContextPool;
    const catAndGenderPool = cat ? genderPool.filter((p) => matchesCatQuery(p, cat)) : genderPool;
    const colAndGenderPool = colSlug ? genderPool.filter((p) => matchesCollectionSlug(p, colSlug)) : genderPool;
    const fullFacetPool = catAndGenderPool.filter((p) => matchesCollectionSlug(p, colSlug));
    const beforeGenderPool = availableContextPool
      .filter((p) => matchesCatQuery(p, cat))
      .filter((p) => matchesCollectionSlug(p, colSlug));

    // Derive categories available in current gender + collection scope
    const catMap = new Map();
    for (const p of colAndGenderPool) {
      addDeduped(catMap, p.category, normalizeCategoryLabel);
    }

    // Derive styles/collections available in current gender + category scope
    const colFacetMap = new Map();
    for (const p of catAndGenderPool) {
      const cId = Number(p.collection_id || 0);
      const colObj = colMap.get(cId);
      const cSlug = String(p.collection_slug || colObj?.slug || '').trim();
      const cName = String(p.collection_name || colObj?.name || '').trim();
      if (!cSlug || !cName) continue;
      if (colObj && Number(colObj.is_active) === 0) continue;
      const existing = colFacetMap.get(cSlug);
      if (existing) {
        existing.count += 1;
      } else {
        colFacetMap.set(cSlug, {
          id: cId || null,
          slug: cSlug,
          name: cName,
          display_order: Number(colObj?.display_order || 999),
          count: 1,
        });
      }
    }

    // Collect attribute facets strictly from in-stock variants & products in fullFacetPool
    const sizeMap = new Map();
    const colorMap = new Map();
    const fitMap = new Map();
    const sleeveMap = new Map();
    const neckMap = new Map();

    for (const p of fullFacetPool) {
      addDeduped(fitMap, p.fit_type, (v) => cleanString(v, 80).replace(/\s+/g, ' '));
      addDeduped(sleeveMap, p.sleeve_type, (v) => cleanString(v, 80).replace(/\s+/g, ' '));
      addDeduped(neckMap, p.neck_style, (v) => cleanString(v, 80).replace(/\s+/g, ' '));
      const vars = Array.isArray(p.variants) ? p.variants : [];
      if (vars.length > 0) {
        for (const v of vars) {
          if (v.is_blocked || v.is_age_blocked || Number(v.stock_qty || 0) <= 0) continue;
          const cleanSz = normalizeSizeLabel(v.size || '');
          if (cleanSz && !sizeMap.has(cleanSz.toLowerCase())) sizeMap.set(cleanSz.toLowerCase(), cleanSz);
          for (const token of splitColorTokens(v.color_name || '')) {
            const cKey = token.toLowerCase();
            if (cKey && !colorMap.has(cKey)) {
              colorMap.set(cKey, { name: token, hex: v.color_hex || '#09226C' });
            }
          }
        }
      } else {
        for (const sz of p.sizes || []) {
          const cleanSz = normalizeSizeLabel(sz);
          if (cleanSz && !sizeMap.has(cleanSz.toLowerCase())) sizeMap.set(cleanSz.toLowerCase(), cleanSz);
        }
        for (const c of p.colors || []) {
          for (const token of splitColorTokens(c.name)) {
            const cKey = token.toLowerCase();
            if (cKey && !colorMap.has(cKey)) colorMap.set(cKey, { name: token, hex: c.hex });
          }
        }
      }
    }

    // Gender facets derived strictly from available matching products
    const availableGenders = catalogRules.genders
      .filter((g) => !g.effective_blocked && g.enabled !== false)
      .map((g) => {
        const count = beforeGenderPool.filter((p) => matchesGenderQuery(p, g.label)).length;
        return { ...g, product_count: count };
      })
      .filter((g) => g.product_count > 0);

    // Age group facets derived strictly from in-stock sizes inside fullFacetPool
    const availableAgeCategories = catalogRules.age_categories
      .filter((a) => !a.effective_blocked && a.enabled !== false)
      .map((a) => {
        const targetSizes = (a.sizes || FALLBACK_AGE_GROUP_SIZES[a.id] || []).map((s) =>
          String(s).toUpperCase().replace(/\s+/g, '')
        );
        const count = targetSizes.length
          ? fullFacetPool.filter((p) =>
              (p.variants || []).some(
                (v) =>
                  !v.is_blocked &&
                  !v.is_age_blocked &&
                  Number(v.stock_qty || 0) > 0 &&
                  targetSizes.includes(String(v.size || '').toUpperCase().replace(/\s+/g, ''))
              )
            ).length
          : 0;
        return { ...a, in_stock_count: count };
      })
      .filter((a) => a.in_stock_count > 0);

    let items = [...hydratedAll];

    if (colSlug) {
      items = items.filter((p) => matchesCollectionSlug(p, colSlug));
    }

    if (cat) {
      items = items.filter((p) => matchesCatQuery(p, cat));
    }

    if (req.query.offer_ids) {
      const idSet = new Set(
        String(req.query.offer_ids)
          .split(',')
          .map((n) => Number(n.trim()))
          .filter((n) => n > 0)
      );
      items = items.filter((p) => idSet.has(Number(p.id)));
    }

    if (req.query.on_sale === '1') {
      items = items.filter((p) => p.compare_at_price && p.compare_at_price > p.price);
    }
    if (minDiscount !== null && minDiscount > 0) {
      items = items.filter((p) => calcDiscountPct(p) >= minDiscount);
    }
    if (maxDiscount !== null && maxDiscount > 0) {
      items = items.filter((p) => {
        const pct = calcDiscountPct(p);
        return pct > 0 && pct <= maxDiscount;
      });
    }

    if (req.query.sub) {
      const subClean = cleanString(req.query.sub, 100);
      items = items.filter((p) => matchProductSubcategory(p, subClean));
    }

    if (req.query.fit_type) {
      const f = cleanString(req.query.fit_type, 80);
      items = items.filter((p) => p.fit_type === f);
    }
    if (req.query.sleeve_type) {
      const sl = cleanString(req.query.sleeve_type, 80);
      items = items.filter((p) => p.sleeve_type === sl);
    }
    if (req.query.neck_style) {
      const nk = cleanString(req.query.neck_style, 80);
      items = items.filter((p) => p.neck_style === nk);
    }
    if (req.query.new_arrivals === '1') {
      items = items.filter((p) => Number(p.is_new_arrival) === 1);
    }
    if (req.query.best_sellers === '1') {
      items = items.filter((p) => Number(p.is_best_seller) === 1 || Number(p.is_featured) === 1);
    }
    if (req.query.min_price !== undefined && req.query.min_price !== '' && !Number.isNaN(Number(req.query.min_price))) {
      const minP = Number(req.query.min_price);
      items = items.filter((p) => p.price >= minP);
    }
    if (req.query.max_price !== undefined && req.query.max_price !== '' && !Number.isNaN(Number(req.query.max_price))) {
      const maxP = Number(req.query.max_price);
      items = items.filter((p) => p.price <= maxP);
    }
    if (req.query.in_stock === '1') {
      items = items.filter((p) => Number(p.total_stock || 0) > 0);
    }
    if (req.query.gender) {
      const g = cleanString(req.query.gender, 60).toLowerCase();
      if (catalogRules.blockedGendersSet.has(g)) {
        items = [];
      } else {
        items = items.filter((p) => {
          const pg = String(p.gender || 'Boys').toLowerCase();
          if (g === 'boys' || g === 'girls') return pg === g || pg === 'unisex';
          return pg === g;
        });
      }
    }
    if (req.query.age_group) {
      const ageKey = cleanString(req.query.age_group, 30).toLowerCase();
      const matchedAgeCat = catalogRules.age_categories.find((a) => a.id === ageKey);
      if (matchedAgeCat?.effective_blocked) {
        items = [];
      } else {
        const targetSizes = (matchedAgeCat?.sizes || FALLBACK_AGE_GROUP_SIZES[ageKey] || []).map((s) =>
          String(s).toUpperCase().replace(/\s+/g, '')
        );
        if (targetSizes.length > 0) {
          items = items.filter((p) =>
            (p.variants || []).some(
              (v) =>
                targetSizes.includes(String(v.size || '').toUpperCase().replace(/\s+/g, '')) &&
                Number(v.stock_qty) > 0
            )
          );
        }
      }
    }
    let searchQueryLower = '';
    if (req.query.search) {
      searchQueryLower = cleanString(req.query.search, 120).toLowerCase();
      const tokens = searchQueryLower.split(/\s+/).filter(Boolean);
      items = items.filter((p) => {
        const colorNames = (p.colors || []).map((c) => String(c.name || '').toLowerCase()).join(' ');
        const haystack = [
          p.name || '',
          p.sku || '',
          p.category || '',
          p.collection_name || '',
          p.short_description || '',
          colorNames,
        ]
          .join(' ')
          .toLowerCase();
        return tokens.every((tok) => {
          const synonyms = getExpandedTokens(tok);
          return synonyms.some((syn) => {
            if (syn.length <= 2) {
              const escaped = syn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
              return new RegExp(`\\b${escaped}`, 'i').test(haystack);
            }
            return haystack.includes(syn);
          });
        });
      });
    }
    if (req.query.size) {
      const sz = normalizeSizeLabel(req.query.size).toLowerCase();
      items = items.filter((p) =>
        (p.variants || []).some((v) => normalizeSizeLabel(v.size || '').toLowerCase() === sz && Number(v.stock_qty) > 0)
      );
    }
    if (req.query.color) {
      const clr = cleanString(req.query.color, 60).toLowerCase();
      items = items.filter((p) =>
        (p.variants || []).some(
          (v) =>
            Number(v.stock_qty) > 0 &&
            (String(v.color_name || '').toLowerCase() === clr ||
              splitColorTokens(v.color_name || '').some((tok) => tok.toLowerCase() === clr))
        )
      );
    }

    const sortKey = req.query.sort || 'newest';
    items.sort((a, b) => {
      if (searchQueryLower) {
        const aExact = (a.sku || '').toLowerCase() === searchQueryLower || (a.name || '').toLowerCase().startsWith(searchQueryLower) ? 1 : 0;
        const bExact = (b.sku || '').toLowerCase() === searchQueryLower || (b.name || '').toLowerCase().startsWith(searchQueryLower) ? 1 : 0;
        if (aExact !== bExact) return bExact - aExact;
      }
      if (sortKey === 'price_asc') return a.price - b.price || b.id - a.id;
      if (sortKey === 'price_desc') return b.price - a.price || b.id - a.id;
      if (sortKey === 'popular') {
        return (
          Number(b.is_best_seller || 0) - Number(a.is_best_seller || 0) ||
          Number(b.is_featured || 0) - Number(a.is_featured || 0) ||
          a.id - b.id
        );
      }
      return (
        Number(b.is_new_arrival || 0) - Number(a.is_new_arrival || 0) ||
        b.id - a.id
      );
    });

    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(48, Math.max(1, Number(req.query.limit || 24)));
    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const paged = items.slice((page - 1) * limit, page * limit);

    return sendSuccess(res, {
      items: paged,
      pagination: {
        page,
        limit,
        total,
        total_pages: totalPages,
      },
      facets: {
        categories: Array.from(catMap.values()).sort(),
        collections: Array.from(colFacetMap.values()).sort((a, b) => a.display_order - b.display_order || a.name.localeCompare(b.name)),
        sizes: Array.from(sizeMap.values()).sort((a, b) => {
          const ia = SIZE_ORDER.indexOf(a.toUpperCase());
          const ib = SIZE_ORDER.indexOf(b.toUpperCase());
          if (ia !== -1 && ib !== -1) return ia - ib;
          if (ia !== -1) return -1;
          if (ib !== -1) return 1;
          return a.localeCompare(b);
        }),
        colors: Array.from(colorMap.values()).sort((a, b) => a.name.localeCompare(b.name)),
        fit_types: Array.from(fitMap.values()).sort(),
        sleeve_types: Array.from(sleeveMap.values()).sort(),
        neck_styles: Array.from(neckMap.values()).sort(),
        genders: availableGenders,
        age_categories: availableAgeCategories,
      },
    });
  } catch (err) {
    return sendError(res, err.message, 500);
  }
});

router.get('/products/:slug', async (req, res) => {
  try {
    const db = await getDb();
    const slug = cleanString(req.params.slug, 160);
    const slugCandidates = [slug];
    if (/^mwos-/i.test(slug)) slugCandidates.push(slug.replace(/^mwos-/i, 'mows-'));
    else if (/^mows-/i.test(slug)) slugCandidates.push(slug.replace(/^mows-/i, 'mwos-'));
    const [doc, collectionsRaw, activeRaw, recentOrders, settings] = await Promise.all([
      db.collection('products').findOne({ slug: { $in: slugCandidates }, status: 'active' }),
      db.collection('collections').find({}).toArray(),
      db.collection('products').find({ status: 'active' }).toArray(),
      db.collection('orders').find({ order_status: { $ne: 'cancelled' } }).sort({ id: -1 }).limit(20).toArray(),
      getSettingsMap(db),
    ]);

    if (!doc) {
      return sendError(res, 'Product not found.', 404);
    }

    const colMap = new Map(collectionsRaw.map((c) => [Number(c.id), c]));
    const catalogRules = getCatalogRules(settings, activeRaw);
    if (catalogRules.blockedGendersSet.has(String(doc.gender || 'Boys').toLowerCase())) {
      return sendError(res, 'Product not found.', 404);
    }
    const product = hydrateProduct(doc, colMap, catalogRules);
    const allHydrated = activeRaw
      .map((p) => hydrateProduct(p, colMap, catalogRules))
      .filter((p) => !catalogRules.blockedGendersSet.has(String(p.gender || 'Boys').toLowerCase()));

    const related = allHydrated
      .filter((p) => p.id !== product.id && (p.collection_id === product.collection_id || p.category === product.category))
      .slice(0, 4);

    // Co-purchased / Also Liked suggestions matching ProductController::detail
    const relatedIds = new Set(related.map((p) => p.id));
    const coScores = new Map();
    for (const o of recentOrders) {
      const pids = (o.items || []).map((i) => Number(i.product_id || 0)).filter(Boolean);
      if (pids.includes(product.id)) {
        for (const pid of pids) {
          if (pid !== product.id && !relatedIds.has(pid)) {
            coScores.set(pid, (coScores.get(pid) || 0) + 1);
          }
        }
      }
    }

    let alsoLiked = Array.from(coScores.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([pid]) => allHydrated.find((p) => p.id === pid))
      .filter(Boolean)
      .slice(0, 4);

    if (alsoLiked.length < 4) {
      const used = new Set([product.id, ...relatedIds, ...alsoLiked.map((p) => p.id)]);
      const fill = allHydrated
        .filter((p) => !used.has(p.id))
        .sort(
          (a, b) =>
            Number(b.is_best_seller || 0) - Number(a.is_best_seller || 0) ||
            Number(b.is_featured || 0) - Number(a.is_featured || 0) ||
            a.id - b.id
        )
        .slice(0, 4 - alsoLiked.length);
      alsoLiked.push(...fill);
    }

    const authUser = currentUser(req);
    const reviewsEnabled = settings.reviews_enabled !== '0';
    const [approvedReviews, deliveredOrder, existingUserReview] = await Promise.all([
      reviewsEnabled
        ? db.collection('reviews').find({ product_id: product.id, status: 'approved' }).sort({ id: -1 }).limit(50).toArray()
        : [],
      authUser && reviewsEnabled ? findDeliveredOrderForProduct(db, authUser, product.id) : null,
      authUser
        ? db.collection('reviews').findOne({ product_id: product.id, user_id: Number(authUser.sub) })
        : null,
    ]);

    const cleanReviews = approvedReviews.map((r) => ({ ...r, _id: undefined, id: Number(r.id) }));
    const reviewCount = cleanReviews.length;
    const avgRating = reviewCount
      ? Math.round((cleanReviews.reduce((s, r) => s + Number(r.rating || 0), 0) / reviewCount) * 10) / 10
      : 0;

    return sendSuccess(res, {
      product,
      related,
      also_liked: alsoLiked,
      reviews: cleanReviews,
      review_stats: {
        average_rating: avgRating,
        review_count: reviewCount,
        reviews_enabled: reviewsEnabled,
      },
      can_review: Boolean(reviewsEnabled && deliveredOrder && !existingUserReview),
      already_reviewed: Boolean(existingUserReview),
      has_delivered_purchase: Boolean(deliveredOrder),
    });
  } catch (err) {
    return sendError(res, err.message, 500);
  }
});

router.post('/products/:slug/reviews', requireUser, async (req, res) => {
  try {
    const db = await getDb();
    const slug = cleanString(req.params.slug, 160);
    const [prodDoc, settings] = await Promise.all([
      db.collection('products').findOne({ slug, status: 'active' }),
      getSettingsMap(db),
    ]);

    if (!prodDoc) return sendError(res, 'Product not found.', 404);
    if (settings.reviews_enabled === '0') {
      return sendError(res, 'Product reviews are currently disabled by store admin.', 403);
    }

    const deliveredOrder = await findDeliveredOrderForProduct(db, req.authUser, prodDoc.id);
    if (!deliveredOrder) {
      return sendError(res, 'You can add a review once you purchase this product and your order is delivered.', 403);
    }

    const dup = await db.collection('reviews').findOne({
      product_id: Number(prodDoc.id),
      user_id: Number(req.authUser.sub),
    });
    if (dup) {
      return sendError(res, 'You have already submitted a review for this product.', 409);
    }

    const rating = Math.round(Number(req.body?.rating || 0));
    const title = cleanString(req.body?.title || '', 120);
    const comment = cleanString(req.body?.comment || '', 1000);
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      return sendError(res, 'Please select a star rating between 1 and 5.', 422);
    }
    if (comment.length < 3) {
      return sendError(res, 'Please write a brief review comment (minimum 3 characters).', 422);
    }

    const requiresApproval = settings.reviews_require_approval === '1';
    const reviewStatus = requiresApproval ? 'pending' : 'approved';
    const images = sanitizeReviewImages(req.body?.images);
    const doc = {
      id: await nextId(db, 'reviews'),
      product_id: Number(prodDoc.id),
      product_name: prodDoc.name,
      product_slug: prodDoc.slug,
      user_id: Number(req.authUser.sub),
      user_name: cleanString(req.authUser.name || deliveredOrder.customer_name || 'MOWS Customer', 100),
      user_email: String(req.authUser.email || deliveredOrder.customer_email || '').toLowerCase(),
      order_id: Number(deliveredOrder.id),
      order_number: deliveredOrder.order_number,
      rating,
      title,
      comment,
      images,
      status: reviewStatus,
      verified_purchase: true,
      created_at: new Date().toISOString(),
    };

    await db.collection('reviews').insertOne(doc);
    return sendSuccess(
      res,
      {
        review: { ...doc, _id: undefined },
        requires_approval: requiresApproval,
        message: requiresApproval
          ? 'Review submitted! It will appear once approved by Store Admin.'
          : 'Thank you! Your verified review has been published.',
      },
      201
    );
  } catch (err) {
    return sendError(res, err.message, 500);
  }
});

router.post('/reviews/upload', requireUser, reviewUpload.single('image'), async (req, res) => {
  try {
    if (!req.file || !req.file.buffer) {
      return sendError(res, 'No review image provided.', 400);
    }
    const allowedMimes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (!allowedMimes.includes(req.file.mimetype)) {
      return sendError(res, 'Unsupported image type. Allowed: JPG, PNG, WebP, GIF.', 422);
    }
    const db = await getDb();
    const id = await nextId(db, 'media');
    await db.collection('media').insertOne({
      id,
      folder: 'reviews',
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

module.exports = router;
