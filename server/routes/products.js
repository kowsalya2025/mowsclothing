const express = require('express');
const { getDb } = require('../db');
const { cleanString, sendSuccess, sendError } = require('../helpers/auth');
const { hydrateProduct } = require('../helpers/productHelper');

const router = express.Router();

const SIZE_ORDER = ['4-5Y', '6-7Y', '8-9Y', '10-11Y', '12-13Y', '14-15Y'];

router.get('/products', async (req, res) => {
  try {
    const db = await getDb();
    const [allActive, collectionsRaw, recentOrders] = await Promise.all([
      db.collection('products').find({ status: 'active' }).toArray(),
      db.collection('collections').find({}).toArray(),
      db.collection('orders').find({ order_status: { $ne: 'cancelled' } }).sort({ id: -1 }).limit(20).toArray(),
    ]);

    const colMap = new Map(collectionsRaw.map((c) => [Number(c.id), c]));
    const hydratedAll = allActive.map((p) => hydrateProduct(p, colMap));

    // Collect global catalog facets
    const catSet = new Set();
    const sizeSet = new Set();
    const colorMap = new Map();
    const fitSet = new Set();
    const sleeveSet = new Set();
    const neckSet = new Set();

    for (const p of hydratedAll) {
      if (p.category) catSet.add(p.category);
      if (p.fit_type) fitSet.add(p.fit_type);
      if (p.sleeve_type) sleeveSet.add(p.sleeve_type);
      if (p.neck_style) neckSet.add(p.neck_style);
      for (const sz of p.sizes || []) sizeSet.add(sz);
      for (const c of p.colors || []) {
        if (!colorMap.has(c.name)) colorMap.set(c.name, c);
      }
    }

    let items = [...hydratedAll];

    const colSlug = cleanString(req.query.collection || '', 100);
    if (colSlug) {
      items = items.filter((p) => (p.collection_slug || '') === colSlug);
    }

    const cat = cleanString(req.query.category || '', 100);
    if (cat) {
      const catL = cat.toLowerCase();
      items = items.filter((p) => {
        const pc = (p.category || '').toLowerCase();
        if (catL === 't-shirts' || catL === 'tshirts') return pc.includes('t-shirt') || pc === catL;
        if (catL === 'bottoms') return ['cargo pants', 'joggers', 'shorts', 'relaxed pants'].includes(pc) || pc === catL;
        if (catL.includes('hoodie')) return pc.includes('hoodie') || pc.includes('sweatshirt') || pc === catL;
        if (catL.includes('co-ord') || catL.includes('coord')) return pc.includes('co-ord') || pc.includes('coord') || pc.includes('set');
        return pc === catL;
      });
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

    if (req.query.sub) {
      const subL = cleanString(req.query.sub, 100).toLowerCase();
      items = items.filter(
        (p) =>
          (p.category || '').toLowerCase().includes(subL) ||
          (p.fit_type || '').toLowerCase().includes(subL) ||
          (p.name || '').toLowerCase().includes(subL) ||
          (p.short_description || '').toLowerCase().includes(subL)
      );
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
    if (req.query.search) {
      const q = cleanString(req.query.search, 120).toLowerCase();
      items = items.filter(
        (p) =>
          (p.name || '').toLowerCase().includes(q) ||
          (p.short_description || '').toLowerCase().includes(q) ||
          (p.category || '').toLowerCase().includes(q) ||
          (p.sku || '').toLowerCase().includes(q)
      );
    }
    if (req.query.size) {
      const sz = cleanString(req.query.size, 30);
      items = items.filter((p) => (p.variants || []).some((v) => v.size === sz && Number(v.stock_qty) > 0));
    }
    if (req.query.color) {
      const clr = cleanString(req.query.color, 60);
      items = items.filter((p) => (p.variants || []).some((v) => v.color_name === clr && Number(v.stock_qty) > 0));
    }

    const sortKey = req.query.sort || 'newest';
    items.sort((a, b) => {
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
        categories: Array.from(catSet).sort(),
        sizes: Array.from(sizeSet).sort((a, b) => {
          const ia = SIZE_ORDER.indexOf(a);
          const ib = SIZE_ORDER.indexOf(b);
          if (ia !== -1 && ib !== -1) return ia - ib;
          if (ia !== -1) return -1;
          if (ib !== -1) return 1;
          return a.localeCompare(b);
        }),
        colors: Array.from(colorMap.values()).sort((a, b) => a.name.localeCompare(b.name)),
        fit_types: Array.from(fitSet).sort(),
        sleeve_types: Array.from(sleeveSet).sort(),
        neck_styles: Array.from(neckSet).sort(),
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
    const [doc, collectionsRaw, activeRaw, recentOrders] = await Promise.all([
      db.collection('products').findOne({ slug, status: 'active' }),
      db.collection('collections').find({}).toArray(),
      db.collection('products').find({ status: 'active' }).toArray(),
      db.collection('orders').find({ order_status: { $ne: 'cancelled' } }).sort({ id: -1 }).limit(20).toArray(),
    ]);

    if (!doc) {
      return sendError(res, 'Product not found.', 404);
    }

    const colMap = new Map(collectionsRaw.map((c) => [Number(c.id), c]));
    const product = hydrateProduct(doc, colMap);
    const allHydrated = activeRaw.map((p) => hydrateProduct(p, colMap));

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

    return sendSuccess(res, {
      product,
      related,
      also_liked: alsoLiked,
    });
  } catch (err) {
    return sendError(res, err.message, 500);
  }
});

module.exports = router;
