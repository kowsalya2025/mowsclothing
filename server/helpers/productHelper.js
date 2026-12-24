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

const PARENT_CATEGORY_LABELS = {
  tshirts: 'T-Shirts',
  bottoms: 'Bottoms',
  coords: 'Co-ords & Sets',
  hoodies: 'Hoodies & Sweatshirts',
};

const DEFAULT_SUBCATEGORIES_BY_PARENT = {
  tshirts: ['Oversized T-Shirts', 'Graphic T-Shirts', 'Printed T-Shirts', 'Casual T-Shirts'],
  bottoms: ['Cargo Pants', 'Joggers', 'Shorts', 'Relaxed Pants'],
  coords: ['Co-ordinated Sets', 'Striped Sets', 'Colour-Block Sets', 'Printed Sets', 'Casual Sets'],
  hoodies: ['Pullover Hoodies', 'Zip Hoodies', 'Graphic Sweatshirts', 'Winter Picks'],
};

const SUBCATEGORY_SHOWCASE_META = {
  tshirts: {
    heading: 'Our T-Shirt Collection',
    catParam: 't-shirts',
    highlights: ['Premium Cotton', 'Super Soft', 'Trendy Designs', 'Made for Kids'],
    subcategories: [
      { title: 'Graphic Tees', subtitle: 'Express Yourself', sub: 'Graphic T-Shirts', aliases: ['graphic', 'graphic tees', 'graphic t-shirts', 'graphic t-shirt'], img: '/assets/subcategories/tshirts_graphic_tees.jpg', bg: '#EAF2FA' },
      { title: 'Classic Tees', subtitle: 'Timeless Style', sub: 'Casual T-Shirts', aliases: ['casual', 'classic tees', 'casual t-shirts', 'classic'], img: '/assets/subcategories/tshirts_classic_tees.jpg', bg: '#FFF4D6' },
      { title: 'Printed Tees', subtitle: 'Brighten Their Day', sub: 'Printed T-Shirts', aliases: ['printed', 'printed tees', 'printed t-shirts', 'printed t-shirt'], img: '/assets/subcategories/tshirts_colour_fun.jpg', bg: '#FFF4D6' },
      { title: 'Oversized Tees', subtitle: 'Relaxed Fit', sub: 'Oversized T-Shirts', aliases: ['oversized', 'oversized tees', 'oversized t-shirts', 'oversized t-shirt'], img: '/assets/subcategories/tshirts_oversized_tees.jpg', bg: '#EAF2FA' },
    ],
  },
  bottoms: {
    heading: 'Our Bottoms Collection',
    catParam: 'bottoms',
    highlights: ['Soft Fabric', 'Perfect Fit', 'Everyday Comfort', 'Active Ready'],
    subcategories: [
      { title: 'Cargo Pants', subtitle: 'Adventure Ready', sub: 'Cargo Pants', aliases: ['cargo', 'cargo pant', 'cargo pants'], img: '/assets/subcategories/bottoms_cargo_pants.jpg', bg: '#FFF4D6' },
      { title: 'Joggers', subtitle: 'Play Anytime', sub: 'Joggers', aliases: ['joggers', 'jogger'], img: '/assets/subcategories/bottoms_joggers.jpg', bg: '#EAF2FA' },
      { title: 'Shorts', subtitle: 'Summer Vibes', sub: 'Shorts', aliases: ['shorts', 'short'], img: '/assets/subcategories/bottoms_shorts.jpg', bg: '#EAF2FA' },
      { title: 'Relaxed Pants', subtitle: 'All Day Comfort', sub: 'Relaxed Pants', aliases: ['relaxed', 'relaxed pants', 'relaxed pant'], img: '/assets/subcategories/bottoms_relaxed_pants.jpg', bg: '#FFF4D6' },
    ],
  },
  coords: {
    heading: 'Our Co-ord Sets Collection',
    catParam: 'co-ords-sets',
    highlights: ['Trendy Sets', 'Soft & Breathable', 'Perfect Match', 'Made for Kids'],
    subcategories: [
      { title: 'Casual Sets', subtitle: 'Minimal & Stylish', sub: 'Co-ordinated Sets', aliases: ['set', 'casual sets', 'co-ordinated sets', 'coordinated sets', 'co-ord sets', 'co-ords & sets'], img: '/assets/subcategories/coords_solid_sets.jpg', bg: '#EAF2FA' },
      { title: 'Striped Sets', subtitle: 'Classic & Cool', sub: 'Striped Sets', aliases: ['striped', 'striped sets'], img: '/assets/subcategories/coords_striped_sets.jpg', bg: '#EAF2FA' },
      { title: 'Colour-Block Sets', subtitle: 'Stand Out', sub: 'Colour-Block Sets', aliases: ['colorblock', 'colour-block', 'colour-block sets', 'colorblock sets'], img: '/assets/subcategories/coords_colour_block_sets.jpg', bg: '#FFF4D6' },
      { title: 'Printed Sets', subtitle: 'Fun & Playful', sub: 'Printed Sets', aliases: ['printed sets'], img: '/assets/subcategories/coords_printed_sets.jpg', bg: '#FFF4D6' },
    ],
  },
  hoodies: {
    heading: 'Our Hoodies & Sweatshirts',
    catParam: 'hoodies-sweatshirts',
    highlights: ['Premium Fleece', 'Ultra Soft', 'Keep Warm', 'Trendy Look'],
    subcategories: [
      { title: 'Pullover Hoodies', subtitle: 'Stay Cozy', sub: 'Pullover Hoodies', aliases: ['hoodie', 'hoodies', 'pullover hoodies'], img: '/assets/subcategories/hoodies_hoodies.jpg', bg: '#EAF2FA' },
      { title: 'Zip Hoodies', subtitle: 'Easy Layer', sub: 'Zip Hoodies', aliases: ['zip', 'zip hoodies', 'zip hoodie'], img: '/assets/subcategories/hoodies_zip_hoodies.jpg', bg: '#FFF4D6' },
      { title: 'Graphic Sweatshirts', subtitle: 'All Day Style', sub: 'Graphic Sweatshirts', aliases: ['sweatshirt', 'sweatshirts', 'graphic sweatshirts'], img: '/assets/subcategories/hoodies_sweatshirts.jpg', bg: '#FFF4D6' },
      { title: 'Winter Picks', subtitle: 'Be Ready', sub: 'Winter Picks', aliases: ['warm', 'winter picks'], img: '/assets/subcategories/hoodies_winter_picks.jpg', bg: '#EAF2FA' },
    ],
  },
};

function normTaxText(val = '') {
  return String(val || '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
}

function resolveParentCategoryKey(rawCat = '') {
  const l = normTaxText(rawCat).toLowerCase();
  if (!l) return 'tshirts';
  if (l === 'hoodies' || l.includes('hoodie') || l.includes('sweatshirt') || l.includes('winter')) return 'hoodies';
  if (l === 'coords' || l.includes('co-ord') || l.includes('coord') || l.includes('co-ordinated') || l.includes('set')) return 'coords';
  if (l === 'bottoms' || l.includes('cargo') || l.includes('jogger') || l.includes('short') || l.includes('pant') || l.includes('bottom')) return 'bottoms';
  if (l === 'tshirts' || l.includes('t-shirt') || l.includes('tshirt') || /\btee(s)?\b/i.test(l)) return 'tshirts';
  return l.replace(/[^a-z0-9]+/g, '-');
}

function inferProductTaxonomy(doc = {}) {
  const explicitParent = normTaxText(doc.parent_category || '');
  const explicitSub = normTaxText(doc.subcategory || '');
  const rawCat = normTaxText(doc.category || '');
  const parentSource = explicitParent || rawCat;
  const parentKey = resolveParentCategoryKey(parentSource);
  const parentLabel = PARENT_CATEGORY_LABELS[parentKey] || explicitParent || rawCat || 'T-Shirts';

  let subLabel = explicitSub || rawCat;
  const subL = subLabel.toLowerCase();
  if (!explicitSub) {
    if (subL === 'hoodies' || subL === 'hoodie') subLabel = 'Pullover Hoodies';
    else if (subL === 'co-ordinated sets' || subL === 'coordinated sets') subLabel = 'Co-ordinated Sets';
  }
  return {
    parentKey,
    parent_category: parentLabel,
    subcategory: subLabel || parentLabel,
  };
}

function matchProductSubcategory(prod = {}, subQuery = '') {
  const sq = normTaxText(subQuery).toLowerCase();
  if (!sq) return true;
  const pSub = normTaxText(prod.subcategory || '').toLowerCase();
  const pCat = normTaxText(prod.category || '').toLowerCase();
  const pName = normTaxText(prod.name || '').toLowerCase();

  // Check exact match or explicit alias mapping across showcase definitions
  for (const cfg of Object.values(SUBCATEGORY_SHOWCASE_META)) {
    for (const sc of cfg.subcategories) {
      const candidates = [sc.sub, sc.title, ...(sc.aliases || [])].map((x) => normTaxText(x).toLowerCase());
      if (candidates.includes(sq)) {
        // Match against product's subcategory/category (plus zip/sweatshirt/colorblock/striped exact markers if subcategory equals legacy name)
        if (candidates.includes(pSub) || candidates.includes(pCat)) return true;
        if (sc.sub === 'Zip Hoodies' && pCat.includes('hoodie') && pName.includes('zip')) return true;
        if (sc.sub === 'Colour-Block Sets' && pCat.includes('set') && (pName.includes('colorblock') || pName.includes('colour'))) return true;
        if (sc.sub === 'Striped Sets' && pCat.includes('set') && pName.includes('stripe')) return true;
        if (sc.sub === 'Printed Sets' && pCat.includes('set') && pName.includes('print')) return true;
        if (sc.sub === 'Winter Picks' && (pCat.includes('hoodie') || pCat.includes('sweatshirt')) && pName.includes('winter')) return true;
        if (sc.sub === 'Graphic Sweatshirts' && pCat.includes('sweatshirt')) return true;
        return false;
      }
    }
  }
  return pSub === sq || pCat === sq;
}

function buildDynamicSubcategoryShowcase(settings = {}, hydratedActiveProducts = []) {
  let savedOverrides = {};
  if (settings.subcategory_showcase_json) {
    try {
      const parsed = JSON.parse(settings.subcategory_showcase_json);
      if (parsed && typeof parsed === 'object') savedOverrides = parsed;
    } catch {}
  }

  const result = {};
  for (const [parentKey, baseCfg] of Object.entries(SUBCATEGORY_SHOWCASE_META)) {
    const customParent = savedOverrides[parentKey] || {};
    const savedList = Array.isArray(customParent.subcategories) ? customParent.subcategories : [];
    const baseCards = baseCfg.subcategories;

    const findCanonicalSubKey = (rawCard) => {
      const sVal = normTaxText(rawCard?.sub || '').toLowerCase();
      const tVal = normTaxText(rawCard?.title || '').toLowerCase();
      for (const bc of baseCards) {
        const candidates = [bc.sub, bc.title, ...(bc.aliases || [])].map((x) => normTaxText(x).toLowerCase());
        if ((sVal && candidates.includes(sVal)) || (tVal && candidates.includes(tVal))) {
          return normTaxText(bc.sub).toLowerCase();
        }
      }
      return sVal || tVal;
    };

    const mergedMap = new Map();
    const order = [];
    const addOrMerge = (rawCard) => {
      const subVal = normTaxText(rawCard?.sub || rawCard?.title || '');
      if (!subVal) return;
      const key = findCanonicalSubKey(rawCard);
      if (!mergedMap.has(key)) {
        order.push(key);
        mergedMap.set(key, {
          title: normTaxText(rawCard?.title || subVal),
          subtitle: normTaxText(rawCard?.subtitle || 'Explore Collection'),
          sub: subVal,
          img: String(rawCard?.img || '').trim(),
          bg: rawCard?.bg || '#FFFDF8',
          enabled: rawCard?.enabled !== false,
          custom_img: Boolean(rawCard?.custom_img),
        });
      } else {
        const prev = mergedMap.get(key);
        mergedMap.set(key, {
          ...prev,
          ...rawCard,
          title: normTaxText(prev.title || rawCard?.title),
          subtitle: normTaxText(prev.subtitle || rawCard?.subtitle),
          sub: prev.sub,
          img: String(prev.img || rawCard?.img || '').trim(),
          enabled: prev.enabled !== false,
        });
      }
    };

    // Start from saved admin order if present, then append any defaults not yet present
    if (savedList.length > 0) {
      savedList.forEach(addOrMerge);
      baseCards.forEach(addOrMerge);
    } else {
      baseCards.forEach(addOrMerge);
    }

    // Scan active products in this parent category and ensure any custom subcategory gets auto-created
    const parentProducts = hydratedActiveProducts.filter(
      (p) => resolveParentCategoryKey(p.parent_category || p.category) === parentKey
    );
    for (const p of parentProducts) {
      const tax = inferProductTaxonomy(p);
      const subName = normTaxText(tax.subcategory || '');
      if (!subName) continue;
      // See if an existing showcase card matches this product's subcategory
      const matchedKey = order.find((k) => {
        const card = mergedMap.get(k);
        return matchProductSubcategory(p, card.sub);
      });
      if (!matchedKey) {
        addOrMerge({
          title: subName,
          subtitle: `${parentLabelSafe(parentKey)} Selection`,
          sub: subName,
          img: p.primary_image || '',
          bg: '#FFFDF8',
          enabled: true,
        });
      }
    }

    const cards = order.map((key) => {
      const card = mergedMap.get(key);
      const matchingProds = parentProducts.filter((p) => matchProductSubcategory(p, card.sub));
      const productImages = [];
      const seenUrl = new Set();
      for (const mp of matchingProds) {
        for (const im of mp.images || []) {
          const url = String(im?.image_url || '').trim();
          if (url && !seenUrl.has(url)) {
            seenUrl.add(url);
            productImages.push({
              product_id: mp.id,
              product_name: mp.name,
              image_url: url,
              view_type: im.view_type || 'front',
            });
          }
        }
      }
      const fallbackProdImg = productImages[0]?.image_url || '';
      const resolvedImg = card.img || fallbackProdImg || '/assets/products/mini-rebels-tee.jpg';
      return {
        ...card,
        img: resolvedImg,
        active_count: matchingProds.length,
        product_images: productImages.slice(0, 24),
        auto_hidden: matchingProds.length === 0,
      };
    });

    result[parentKey] = {
      heading: customParent.heading || baseCfg.heading,
      catParam: baseCfg.catParam,
      highlights: Array.isArray(customParent.highlights) ? customParent.highlights : baseCfg.highlights,
      subcategories: cards,
    };
  }
  return result;
}

function parentLabelSafe(k) {
  return PARENT_CATEGORY_LABELS[k] || 'MOWS';
}

function hydrateProduct(doc, collectionMap = new Map(), catalogRules = null) {
  if (!doc) return null;
  const col = doc.collection_id ? collectionMap.get(Number(doc.collection_id)) : null;
  const imgs = Array.isArray(doc.images) ? [...doc.images].sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0)) : [];
  const rawColorGalleries = Array.isArray(doc.color_galleries) ? doc.color_galleries : [];
  const colorGalleries = rawColorGalleries
    .filter((cg) => cg && (cg.color_name || '').trim())
    .map((cg) => ({
      color_name: String(cg.color_name).trim(),
      color_hex: String(cg.color_hex || '#09226C').trim() || '#09226C',
      images: Array.isArray(cg.images)
        ? cg.images
            .filter((im) => im && String(im.image_url || '').trim())
            .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))
            .map((im, i) => ({
              image_url: String(im.image_url).trim(),
              view_type: im.view_type || 'front',
              alt_text: im.alt_text || `${doc.name || ''} (${cg.color_name})`,
              sort_order: Number(im.sort_order || i + 1),
            }))
        : [],
    }));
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

  const taxonomy = inferProductTaxonomy(doc);
  return {
    ...doc,
    _id: undefined,
    id: Number(doc.id),
    parent_category: taxonomy.parent_category,
    subcategory: taxonomy.subcategory,
    gender: String(doc.gender || 'Boys').trim() || 'Boys',
    collection_id: doc.collection_id ? Number(doc.collection_id) : null,
    collection_name: doc.collection_name || col?.name || null,
    collection_slug: doc.collection_slug || col?.slug || null,
    price,
    compare_at_price: compareAt,
    primary_image: imgs[0]?.image_url || colorGalleries[0]?.images?.[0]?.image_url || '/assets/products/mini-rebels-tee.jpg',
    images: imgs,
    color_galleries: colorGalleries,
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
  PARENT_CATEGORY_LABELS,
  DEFAULT_SUBCATEGORIES_BY_PARENT,
  SUBCATEGORY_SHOWCASE_META,
  normSizeKey,
  getCatalogRules,
  resolveParentCategoryKey,
  inferProductTaxonomy,
  matchProductSubcategory,
  buildDynamicSubcategoryShowcase,
  hydrateProduct,
  matchCategoryProduct,
  getPreviewImagesForLink,
  attachProductPreviewImages,
  getSettingsMap,
};
