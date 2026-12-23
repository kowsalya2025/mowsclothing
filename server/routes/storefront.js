const express = require('express');
const { getDb, getConfig } = require('../db');
const { sendSuccess, sendError } = require('../helpers/auth');
const { hydrateProduct, getCatalogRules, getPreviewImagesForLink, attachProductPreviewImages, getSettingsMap } = require('../helpers/productHelper');

const router = express.Router();

router.get('/health', async (req, res) => {
  try {
    const db = await getDb();
    await db.command({ ping: 1 });
    return sendSuccess(res, { status: 'ok', runtime: 'node', database: 'mongodb' });
  } catch (err) {
    return sendError(res, 'Database connection error: ' + err.message, 500);
  }
});

router.get('/media/:id', async (req, res) => {
  try {
    const db = await getDb();
    const idParam = req.params.id;
    const numericId = Number(idParam);
    const doc = await db.collection('media').findOne(
      Number.isFinite(numericId) && numericId > 0 ? { id: numericId } : { legacy_name: idParam }
    );
    if (!doc || !doc.data) {
      return res.status(404).send('Image not found');
    }
    const buf = doc.data.buffer ? Buffer.from(doc.data.buffer) : Buffer.from(doc.data);
    res.setHeader('Content-Type', doc.mime_type || 'image/webp');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    return res.send(buf);
  } catch (err) {
    return res.status(500).send('Media read error');
  }
});

router.get('/storefront', async (req, res) => {
  try {
    const db = await getDb();
    const config = getConfig();
    const settings = await getSettingsMap(db);

    const [collectionsRaw, categoriesRaw, activeProductsRaw, recentOrdersRaw, couponsRaw] = await Promise.all([
      db.collection('collections').find({ is_active: 1 }).sort({ sort_order: 1, id: 1 }).toArray(),
      db.collection('categories').find({ is_active: 1 }).sort({ sort_order: 1, id: 1 }).toArray(),
      db.collection('products').find({ status: 'active' }).sort({ id: -1 }).toArray(),
      db.collection('orders').find({ order_status: { $ne: 'cancelled' } }).sort({ id: -1 }).limit(30).toArray(),
      db
        .collection('coupons')
        .find({
          is_active: 1,
          $or: [{ expires_at: null }, { expires_at: { $gt: new Date() } }],
        })
        .sort({ min_order_amount: 1, id: 1 })
        .limit(10)
        .toArray(),
    ]);

    const colMap = new Map();
    const countMap = new Map();
    for (const p of activeProductsRaw) {
      if (p.collection_id) {
        const cid = Number(p.collection_id);
        countMap.set(cid, (countMap.get(cid) || 0) + 1);
      }
    }

    const collections = collectionsRaw.map((c) => {
      const clean = { ...c, _id: undefined, id: Number(c.id), product_count: countMap.get(Number(c.id)) || 0 };
      colMap.set(clean.id, clean);
      return clean;
    });

    const categories = categoriesRaw.map((c) => ({ ...c, _id: undefined, id: Number(c.id) }));
    const catalogRules = getCatalogRules(settings, activeProductsRaw);
    const hydratedActive = activeProductsRaw
      .map((p) => hydrateProduct(p, colMap, catalogRules))
      .filter((p) => !catalogRules.blockedGendersSet.has(String(p.gender || 'Boys').toLowerCase()));
    await attachProductPreviewImages(db, collections, categories, hydratedActive);

    const inStockHydrated = hydratedActive.filter((p) => p.primary_image && p.total_stock > 0);
    const colSlugMap = new Map(collections.map((c) => [String(c.slug || '').toLowerCase(), Number(c.id)]));

    const safeJsonArr = (raw) => {
      if (!raw) return [];
      try {
        const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    };

    const shopTheLookPreviews = {};
    safeJsonArr(settings.shop_the_look_json).forEach((item, idx) => {
      const key = String(item?.id || idx);
      shopTheLookPreviews[key] = getPreviewImagesForLink(
        inStockHydrated,
        colSlugMap,
        item?.link_url || item?.link || '',
        item?.offer_product_ids || []
      );
    });

    const customerGalleryPreviews = {};
    safeJsonArr(settings.customer_gallery_json).forEach((item, idx) => {
      const key = String(item?.id || idx);
      customerGalleryPreviews[key] = getPreviewImagesForLink(
        inStockHydrated,
        colSlugMap,
        item?.link_url || '',
        item?.offer_product_ids || []
      );
    });

    const subcatDefaults = {
      tshirts: ['Graphic', 'Casual', 'Printed', 'Oversized'],
      bottoms: ['Cargo', 'Joggers', 'Shorts', 'Relaxed'],
      coords: ['Striped', 'Colorblock', 'Printed', 'Set'],
      hoodies: ['Hoodie', 'Zip', 'Sweatshirt', 'Warm'],
    };
    const subcatCatParam = {
      tshirts: 't-shirts',
      bottoms: 'bottoms',
      coords: 'co-ords-sets',
      hoodies: 'hoodies-sweatshirts',
    };
    let customSubShowcase = null;
    try {
      if (settings.subcategory_showcase_json) customSubShowcase = JSON.parse(settings.subcategory_showcase_json);
    } catch {}
    const subcategoryPreviews = {};
    for (const [k, fallbackSubs] of Object.entries(subcatDefaults)) {
      const list = Array.isArray(customSubShowcase?.[k]?.subcategories)
        ? customSubShowcase[k].subcategories.map((s) => s?.sub).filter(Boolean)
        : fallbackSubs;
      subcategoryPreviews[k] = {};
      for (const sub of list) {
        subcategoryPreviews[k][sub] = getPreviewImagesForLink(
          inStockHydrated,
          colSlugMap,
          `/shop?category=${subcatCatParam[k]}&sub=${encodeURIComponent(sub)}`
        );
      }
    }

    const promoBannerLink = String(settings.promo_banner_link || '/shop').trim() || '/shop';
    const promoBannerPreviews = getPreviewImagesForLink(inStockHydrated, colSlugMap, promoBannerLink);

    const newArrivals = [...hydratedActive]
      .filter((p) => Number(p.is_new_arrival) === 1)
      .sort((a, b) => Number(b.id) - Number(a.id))
      .slice(0, 8);

    const featuredStyles = [...hydratedActive]
      .filter((p) => Number(p.is_featured) === 1 || Number(p.is_best_seller) === 1)
      .sort((a, b) => Number(b.is_best_seller || 0) - Number(a.is_best_seller || 0) || Number(a.id) - Number(b.id))
      .slice(0, 8);

    const recentIds = [];
    for (const o of recentOrdersRaw) {
      for (const it of o.items || []) {
        const pid = Number(it.product_id || 0);
        if (pid > 0 && !recentIds.includes(pid)) {
          recentIds.push(pid);
          if (recentIds.length >= 12) break;
        }
      }
      if (recentIds.length >= 12) break;
    }

    const hasRecentOrders = recentIds.length > 0;
    const byId = new Map(hydratedActive.map((p) => [p.id, p]));
    const topJustLandedIds = new Set(newArrivals.slice(0, 4).map((p) => p.id));
    const recentlyPurchased = recentIds.map((pid) => byId.get(pid)).filter(Boolean);

    if (recentlyPurchased.length < 12) {
      const used = new Set(recentlyPurchased.map((p) => p.id));
      const fill = [...hydratedActive]
        .filter((p) => !used.has(p.id))
        .sort(
          (a, b) =>
            (topJustLandedIds.has(a.id) ? 1 : 0) - (topJustLandedIds.has(b.id) ? 1 : 0) ||
            Number(b.is_best_seller || 0) - Number(a.is_best_seller || 0) ||
            Number(b.is_featured || 0) - Number(a.is_featured || 0) ||
            Number(a.id) - Number(b.id)
        )
        .slice(0, 12 - recentlyPurchased.length);
      recentlyPurchased.push(...fill);
    }

    const codFee = Object.prototype.hasOwnProperty.call(settings, 'cod_fee')
      ? String(settings.cod_fee ?? '').trim() === ''
        ? 0
        : Math.max(0, Number(settings.cod_fee) || 0)
      : 100;

    return sendSuccess(res, {
      settings,
      collections,
      categories,
      catalog_rules: {
        age_categories: catalogRules.age_categories,
        genders: catalogRules.genders,
        auto_block_empty_ages: catalogRules.auto_block_empty_ages,
      },
      section_previews: {
        shop_the_look: shopTheLookPreviews,
        customer_gallery: customerGalleryPreviews,
        promo_banner: promoBannerPreviews,
        subcategories: subcategoryPreviews,
      },
      new_arrivals: newArrivals,
      featured_styles: featuredStyles,
      recently_purchased: recentlyPurchased,
      has_recent_orders: hasRecentOrders,
      active_coupons: couponsRaw.map((c) => ({
        code: c.code,
        discount_type: c.discount_type,
        discount_value: Number(c.discount_value),
        min_order_amount: Number(c.min_order_amount || 0),
      })),
      payment_config: {
        razorpay_enabled: Boolean(config.razorpay.enabled && config.razorpay.keyId),
        cod_fee: codFee,
        cod_fee_message: String(settings.cod_fee_message || '').trim(),
        upi_discount: Number(settings.upi_discount || 0),
        is_local: config.env === 'local',
      },
    });
  } catch (err) {
    return sendError(res, err.message, 500);
  }
});

router.get('/collections', async (req, res) => {
  try {
    const db = await getDb();
    const [colsRaw, catsRaw, prodsRaw] = await Promise.all([
      db.collection('collections').find({ is_active: 1 }).sort({ sort_order: 1, id: 1 }).toArray(),
      db.collection('categories').find({ is_active: 1 }).sort({ sort_order: 1, id: 1 }).toArray(),
      db.collection('products').find({ status: 'active' }, { projection: { collection_id: 1 } }).toArray(),
    ]);
    const counts = new Map();
    for (const p of prodsRaw) {
      if (p.collection_id) counts.set(Number(p.collection_id), (counts.get(Number(p.collection_id)) || 0) + 1);
    }
    const cols = colsRaw.map((c) => ({ ...c, _id: undefined, id: Number(c.id), product_count: counts.get(Number(c.id)) || 0 }));
    const cats = catsRaw.map((c) => ({ ...c, _id: undefined, id: Number(c.id) }));
    await attachProductPreviewImages(db, cols, cats);
    return sendSuccess(res, cols);
  } catch (err) {
    return sendError(res, err.message, 500);
  }
});

router.get('/categories', async (req, res) => {
  try {
    const db = await getDb();
    const [catsRaw, colsRaw] = await Promise.all([
      db.collection('categories').find({ is_active: 1 }).sort({ sort_order: 1, id: 1 }).toArray(),
      db.collection('collections').find({ is_active: 1 }).sort({ sort_order: 1, id: 1 }).toArray(),
    ]);
    const cats = catsRaw.map((c) => ({ ...c, _id: undefined, id: Number(c.id) }));
    const cols = colsRaw.map((c) => ({ ...c, _id: undefined, id: Number(c.id) }));
    await attachProductPreviewImages(db, cols, cats);
    return sendSuccess(res, cats);
  } catch (err) {
    return sendError(res, err.message, 500);
  }
});

module.exports = router;
