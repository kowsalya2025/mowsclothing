// Fallback storefront preview data used only if the PHP/MySQL API is unreachable during static preview.
// Keep aligned with database/seed.sql.
export const FALLBACK_SETTINGS = {
  announcement_enabled: '1',
  announcement_text: 'Free Shipping on Orders Above ₹999 | Little Styles. Big Personalities.',
  announcement_link: '/new-arrivals',
  free_shipping_threshold: '999',
  shipping_flat_rate: '79',
  cod_fee: '100',
  cod_fee_message: '₹100.00 extra for COD. Prepay and save.',
  upi_discount: '0',
  show_best_sellers_label: '0',
  hero_headline_top: 'Little styles.',
  hero_headline_accent: 'Big personalities.',
  hero_subtext: 'Discover modern everyday fashion for little explorers.',
  hero_image: '/assets/hero-mows-banner.jpg',
  hero_mode: 'split',
  hero_bg_color: '#FDF7EB',
  hero_bg_image: '',
  hero_btn_text: 'Shop New Arrivals',
  hero_btn_link: '/new-arrivals',
  hero_btn_bg: '#09226C',
  hero_btn_text_color: '#FFFFFF',
  hero_secondary_btn_text: '',
  hero_secondary_btn_link: '/collections',
  hero_show_logo: '1',
  hero_font_family: 'Caveat Brush',
  hero_banners_json: '',
  mid_banners_json: '',
  arrivals_btn_text: 'VIEW ALL NEW ARRIVALS',
  arrivals_btn_link: '/new-arrivals',
  promo_banner_title: 'Style. Comfort. Play.',
  promo_banner_image: '/assets/promo-style.jpg',
  promo_banner_link: '/shop',
  about_preview_heading: 'WELCOME TO THE WORLD OF MOWS',
  about_preview_text:
    'At MOWS Kids Clothing, we believe every child has a unique personality and deserves a style of their own. Inspired by modern fashion and the colourful spirit of childhood, MOWS brings together contemporary designs and everyday comfort.',
  about_preview_image: '/assets/about-preview.jpg',
  about_btn_text: 'DISCOVER OUR STORY',
  about_btn_link: '/about',
  quality_btn_link: '/quality',
  theme_wave_bg: '/assets/theme/brush-wave-cream.png',
  theme_footer_bg: '/assets/theme/brush-navy-crown.png',
  logo_url: '/assets/mows-logo.png',
  support_email: 'mows22723@gmail.com',
  support_phone: '+91 9632526052',
  whatsapp_number: '919632526052',
  business_name: 'MOWS Kids Clothing',
  business_address: 'SNK, Paramathi Velur, Namakkal, Tamilnadu - 637213',
  instagram_url: 'https://instagram.com/mowskids',
  youtube_url: 'https://youtube.com/@mowskids',
  facebook_url: 'https://facebook.com/mowskids',
  show_shop_the_look: '0',
  show_customer_gallery: '0',
  show_recently_purchased: '1',
  show_recently_viewed: '1',
  recent_view_all_link: '/best-sellers',
  recent_banners_json: '[]',
  shop_the_look_link: '/collections',
  customer_gallery_link: '/shop',
  shop_the_look_json: '',
  customer_gallery_json: '',
  homepage_section_order: '',
  age_categories_json: '',
  auto_block_empty_ages: '0',
  gender_options_json: '',
};

export const DEFAULT_AGE_CATEGORIES = [
  { id: '1-2y', label: '1–2 Years', size: '1-2Y', sizes: ['1-2Y'], enabled: false },
  { id: '2-3y', label: '2–3 Years', size: '2-3Y', sizes: ['2-3Y'], enabled: false },
  { id: '3-4y', label: '3–4 Years', size: '3-4Y', sizes: ['3-4Y'], enabled: false },
  { id: '4-6y', label: '4–6 Years', size: '4-5Y', sizes: ['4-5Y', '6-7Y', '4-8Y'], enabled: true },
  { id: '7-9y', label: '7–9 Years', size: '8-9Y', sizes: ['6-7Y', '8-9Y', '9-12Y'], enabled: true },
  { id: '10-12y', label: '10–12 Years', size: '10-11Y', sizes: ['10-11Y', '12-13Y', '9-12Y'], enabled: true },
  { id: '13-16y', label: '13–16 Years', size: '13-16Y', sizes: ['12-13Y', '13-16Y', '14-15Y', '15-16Y'], enabled: true },
];

export const DEFAULT_GENDER_OPTIONS = [
  { id: 'boys', label: 'Boys', enabled: true },
  { id: 'girls', label: 'Girls', enabled: true },
  { id: 'unisex', label: 'Unisex', enabled: true },
];

export function parseAgeCategories(raw) {
  if (!raw) return DEFAULT_AGE_CATEGORIES;
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {}
  return DEFAULT_AGE_CATEGORIES;
}

export function parseGenderOptions(raw) {
  if (!raw) return DEFAULT_GENDER_OPTIONS;
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {}
  return DEFAULT_GENDER_OPTIONS;
}

export const DEFAULT_HOMEPAGE_SECTION_ORDER = [
  'find_your_vibe',
  'recently_viewed',
  'just_landed',
  'shop_by_category',
  'mid_carousel',
  'shop_the_look',
  'recently_purchased',
  'little_explorers',
  'about_quality',
];

export const HOMEPAGE_SECTION_META = {
  find_your_vibe: { label: 'Find Your Vibe (Shop by Style)', desc: '5 style collection cards' },
  recently_viewed: { label: 'Recently Viewed by You (Personalized)', desc: 'Amazon/Flipkart style viewed & searched picks' },
  just_landed: { label: 'Just Landed (New Arrivals)', desc: 'New arrival products + Style. Comfort. Play card' },
  shop_by_category: { label: 'Shop by Category', desc: 'T-Shirts, Bottoms, Co-ords, Hoodies cards' },
  mid_carousel: { label: 'Middle Promotional Banner Carousel', desc: 'Wide campaign/offer carousel (up to 3 slides)' },
  shop_the_look: { label: 'Shop the Look (Optional)', desc: 'Curated outfit combos when enabled' },
  recently_purchased: { label: 'Recently Purchased Row', desc: 'Recent orders / popular picks row' },
  little_explorers: { label: 'Little Explorers in MOWS (Optional)', desc: 'Community lifestyle gallery cards when enabled' },
  about_quality: { label: 'About MOWS & Quality Standard', desc: 'Brand story card + Quality Standard badges' },
};

export function resolveHomepageSectionOrder(raw) {
  let list = [];
  if (raw) {
    try {
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (Array.isArray(parsed)) {
        list = parsed.filter((k) => DEFAULT_HOMEPAGE_SECTION_ORDER.includes(k));
      }
    } catch {}
  }
  const merged = [...list];
  DEFAULT_HOMEPAGE_SECTION_ORDER.forEach((key, defIdx) => {
    if (merged.includes(key)) return;
    if (key === 'recently_viewed') {
      const anchorIdx = merged.indexOf('find_your_vibe');
      if (anchorIdx !== -1) {
        merged.splice(anchorIdx + 1, 0, key);
        return;
      }
    }
    if (defIdx === 0) merged.unshift(key);
    else merged.push(key);
  });
  return merged;
}

export const DEFAULT_SHOP_THE_LOOK = [
  {
    id: 'mini-rebels-look',
    title: 'MINI REBELS Street Look',
    subtitle: 'Oversized Navy Crown Tee + Olive Utility Cargos',
    badge: 'Tee ₹799 + Cargos ₹1,199',
    image_url: '/assets/collections/mini-rebels.jpg',
    bg_color: '#EAF2FA',
    link_url: '/collections/mini-rebels',
    offer_product_ids: [],
    banner_images_json: '[]',
  },
  {
    id: 'vibe-tribe-look',
    title: 'VIBE TRIBE Co-ord Look',
    subtitle: 'Colorblock Seoul Tee + Matching Relaxed Shorts',
    badge: 'Complete 2-Piece Set ₹1,499',
    image_url: '/assets/collections/vibe-tribe.jpg',
    bg_color: '#FFF4D6',
    link_url: '/shop?category=co-ords-sets',
    offer_product_ids: [],
    banner_images_json: '[]',
  },
  {
    id: 'little-explorers-look',
    title: 'LITTLE EXPLORERS Adventure Look',
    subtitle: 'Signature Warm Cream Hoodie + Tapered Joggers',
    badge: 'Hoodie ₹1,599 + Joggers ₹1,099',
    image_url: '/assets/collections/little-explorers.jpg',
    bg_color: '#EAF2FA',
    link_url: '/shop?category=hoodies-sweatshirts',
    offer_product_ids: [],
    banner_images_json: '[]',
  },
];

export const DEFAULT_CUSTOMER_GALLERY = [
  {
    id: 'gal-1',
    title: 'Playful Everyday Fit · Age 7',
    subtitle: 'Korean-inspired street tees',
    image_url: '/assets/categories/tshirts.jpg',
    link_url: '/shop?category=t-shirts',
    offer_product_ids: [],
    banner_images_json: '[]',
  },
  {
    id: 'gal-2',
    title: 'Cargo Ready Adventures · Age 8',
    subtitle: 'Relaxed cargos & joggers',
    image_url: '/assets/categories/bottoms.jpg',
    link_url: '/shop?category=bottoms',
    offer_product_ids: [],
    banner_images_json: '[]',
  },
  {
    id: 'gal-3',
    title: 'Co-ord Style Club · Age 6',
    subtitle: 'Matched top & bottom sets',
    image_url: '/assets/categories/coords.jpg',
    link_url: '/shop?category=co-ords-sets',
    offer_product_ids: [],
    banner_images_json: '[]',
  },
  {
    id: 'gal-4',
    title: 'Cool Street Layer · Age 9',
    subtitle: 'Cozy cotton-fleece hoodies',
    image_url: '/assets/categories/hoodies.jpg',
    link_url: '/shop?category=hoodies-sweatshirts',
    offer_product_ids: [],
    banner_images_json: '[]',
  },
];

export function parseJsonList(raw, fallback = []) {
  if (!raw) return fallback;
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {}
  return fallback;
}

export function normalizeCategorySlug(raw = '') {
  const s = String(raw || '').trim().toLowerCase();
  if (!s) return '';
  if (s === 'tshirts' || s === 't-shirts' || s.includes('t-shirt')) return 't-shirts';
  if (s === 'bottoms' || ['cargo pants', 'joggers', 'shorts', 'relaxed pants'].includes(s) || s.includes('bottom')) return 'bottoms';
  if (s.includes('co-ord') || s.includes('coord') || s.includes('co-ordinated')) return 'co-ords-sets';
  if (s.includes('hoodie') || s.includes('sweatshirt')) return 'hoodies-sweatshirts';
  return s.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

export function resolveCategoryLink(cat) {
  if (!cat) return '/shop';
  const rawLink = String(cat.link_url || '').trim();
  if (rawLink && !rawLink.includes('category=')) return rawLink;
  const slug = normalizeCategorySlug(cat.slug || cat.name || '');
  return slug ? `/shop?category=${encodeURIComponent(slug)}` : `/shop?category=${encodeURIComponent(cat.name || '')}`;
}

export function isScheduleActive(item) {
  const now = Date.now();
  if (item?.start_at) {
    const startMs = Date.parse(item.start_at);
    if (!Number.isNaN(startMs) && now < startMs) return false;
  }
  if (item?.end_at) {
    const endMs = Date.parse(item.end_at);
    if (!Number.isNaN(endMs) && now > endMs) return false;
  }
  return true;
}

export function extractActiveBannerItems(rawJson, maxCount = 8) {
  if (!rawJson) return [];
  try {
    const arr = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
    if (Array.isArray(arr)) {
      return arr
        .filter((item) => {
          if (!item) return false;
          if (typeof item === 'string') return item.trim() !== '';
          const desktop = (item.desktop_image || item.url || '').trim();
          const mobile = (item.mobile_image || '').trim();
          return item.enabled !== false && Boolean(desktop || mobile) && isScheduleActive(item);
        })
        .map((item) => {
          if (typeof item === 'string') {
            return { url: item.trim(), desktop_image: item.trim(), mobile_image: '', alt_text: '', focal_point: 'center' };
          }
          const desktop = (item.desktop_image || item.url || '').trim();
          const mobile = (item.mobile_image || '').trim();
          return {
            url: desktop || mobile,
            desktop_image: desktop || mobile,
            mobile_image: mobile || desktop,
            alt_text: (item.alt_text || '').trim(),
            focal_point: item.focal_point || 'center',
            link_url: (item.link_url || item.primary_btn_link || '').trim(),
            offer_product_ids: Array.isArray(item.offer_product_ids) ? item.offer_product_ids : [],
            offer_title: (item.offer_title || '').trim(),
          };
        })
        .slice(0, maxCount);
    }
  } catch {}
  return [];
}

export function extractActiveBannerUrls(rawJson) {
  return extractActiveBannerItems(rawJson, 8).map((b) => b.url);
}

/**
 * When an optional section item or View-All action has uploaded custom banners,
 * attach showcase & showcase_idx so ShopPage displays them above the linked products.
 * If no banner is uploaded, route directly to the linked Category / Products page.
 */
export function resolveOptionalLink(linkUrl, bannerJson, showcaseKey, showcaseIdx = '') {
  const target = (linkUrl || '').trim() || '/shop';
  const banners = extractActiveBannerUrls(bannerJson);
  if (banners.length === 0) return target;
  if (/^https?:\/\//i.test(target) || target.startsWith('/product/')) return target;
  const sep = target.includes('?') ? '&' : '?';
  const idxParam = showcaseIdx !== '' && showcaseIdx !== null ? `&showcase_idx=${encodeURIComponent(showcaseIdx)}` : '';
  return `${target}${sep}showcase=${encodeURIComponent(showcaseKey)}${idxParam}`;
}

export const DEFAULT_SUBCATEGORY_SHOWCASE = {
  tshirts: {
    heading: 'Our T-Shirt Collection',
    highlights: ['Premium Cotton', 'Super Soft', 'Trendy Designs', 'Made for Kids'],
    subcategories: [
      { title: 'Graphic Tees', subtitle: 'Express Yourself', sub: 'Graphic', img: '/assets/subcategories/tshirts_graphic_tees.jpg', bg: '#EAF2FA' },
      { title: 'Classic Tees', subtitle: 'Timeless Style', sub: 'Casual', img: '/assets/subcategories/tshirts_classic_tees.jpg', bg: '#FFF4D6' },
      { title: 'Printed Tees', subtitle: 'Brighten Their Day', sub: 'Printed', img: '/assets/subcategories/tshirts_colour_fun.jpg', bg: '#FFF4D6' },
      { title: 'Oversized Tees', subtitle: 'Relaxed Fit', sub: 'Oversized', img: '/assets/subcategories/tshirts_oversized_tees.jpg', bg: '#EAF2FA' },
    ],
    bottomBanner: '/assets/banners/tshirts_extra1_everyday_cool.jpg',
    bottomTitle: 'Little Explorers. Big Dreams.',
    bottomSubtitle: 'Shop the best T-Shirts crafted for comfort & street flair.',
    bottomBtn: 'Shop All T-Shirts',
  },
  bottoms: {
    heading: 'Our Bottoms Collection',
    highlights: ['Soft Fabric', 'Perfect Fit', 'Everyday Comfort', 'Active Ready'],
    subcategories: [
      { title: 'Cargo Pants', subtitle: 'Adventure Ready', sub: 'Cargo', img: '/assets/subcategories/bottoms_cargo_pants.jpg', bg: '#FFF4D6' },
      { title: 'Joggers', subtitle: 'Play Anytime', sub: 'Joggers', img: '/assets/subcategories/bottoms_joggers.jpg', bg: '#EAF2FA' },
      { title: 'Shorts', subtitle: 'Summer Vibes', sub: 'Shorts', img: '/assets/subcategories/bottoms_shorts.jpg', bg: '#EAF2FA' },
      { title: 'Relaxed Pants', subtitle: 'All Day Comfort', sub: 'Relaxed', img: '/assets/subcategories/bottoms_relaxed_pants.jpg', bg: '#FFF4D6' },
    ],
    bottomBanner: '/assets/banners/bottoms_extra1_built_to_play.jpg',
    bottomTitle: 'Play More. Grow More.',
    bottomSubtitle: 'Easy-move joggers, cargos & shorts built for every adventure.',
    bottomBtn: 'Shop All Bottoms',
  },
  coords: {
    heading: 'Our Co-ord Sets Collection',
    highlights: ['Trendy Sets', 'Soft & Breathable', 'Perfect Match', 'Made for Kids'],
    subcategories: [
      { title: 'Striped Sets', subtitle: 'Classic & Cool', sub: 'Striped', img: '/assets/subcategories/coords_striped_sets.jpg', bg: '#EAF2FA' },
      { title: 'Colour-Block Sets', subtitle: 'Stand Out', sub: 'Colorblock', img: '/assets/subcategories/coords_colour_block_sets.jpg', bg: '#FFF4D6' },
      { title: 'Printed Sets', subtitle: 'Fun & Playful', sub: 'Printed', img: '/assets/subcategories/coords_printed_sets.jpg', bg: '#FFF4D6' },
      { title: 'Casual Sets', subtitle: 'Minimal & Stylish', sub: 'Set', img: '/assets/subcategories/coords_solid_sets.jpg', bg: '#EAF2FA' },
    ],
    bottomBanner: '/assets/banners/coords_extra1_match_made_to_play.jpg',
    bottomTitle: 'Stylish Together. Always.',
    bottomSubtitle: 'Co-ordinated Korean-inspired sets ready to wear in seconds.',
    bottomBtn: 'Shop All Co-ord Sets',
  },
  hoodies: {
    heading: 'Our Hoodies & Sweatshirts',
    highlights: ['Premium Fleece', 'Ultra Soft', 'Keep Warm', 'Trendy Look'],
    subcategories: [
      { title: 'Pullover Hoodies', subtitle: 'Stay Cozy', sub: 'Hoodie', img: '/assets/subcategories/hoodies_hoodies.jpg', bg: '#EAF2FA' },
      { title: 'Zip Hoodies', subtitle: 'Easy Layer', sub: 'Zip', img: '/assets/subcategories/hoodies_zip_hoodies.jpg', bg: '#FFF4D6' },
      { title: 'Graphic Sweatshirts', subtitle: 'All Day Style', sub: 'Sweatshirt', img: '/assets/subcategories/hoodies_sweatshirts.jpg', bg: '#FFF4D6' },
      { title: 'Winter Picks', subtitle: 'Be Ready', sub: 'Warm', img: '/assets/subcategories/hoodies_winter_picks.jpg', bg: '#EAF2FA' },
    ],
    bottomBanner: '/assets/banners/hoodies_extra1_cozy_days.jpg',
    bottomTitle: 'Stay Warm. Stay Stylish.',
    bottomSubtitle: 'Snug fleece layers with signature MOWS details.',
    bottomBtn: 'Shop All Hoodies',
  },
};

export const FALLBACK_CATEGORIES = [
  { id: 1, slug: 't-shirts', name: 'T-Shirts', tagline: 'Oversized & Graphic Tees', image_url: '/assets/categories/tshirts.jpg', banner_image_url: '/assets/banners/cat-tshirts.jpg', bg_color: '#EAF1FB', link_url: '/shop?category=t-shirts', sort_order: 1 },
  { id: 2, slug: 'bottoms', name: 'Bottoms', tagline: 'Cargos, Joggers & Shorts', image_url: '/assets/categories/bottoms.jpg', banner_image_url: '/assets/banners/cat-bottoms.jpg', bg_color: '#FFF6DC', link_url: '/shop?category=bottoms', sort_order: 2 },
  { id: 3, slug: 'co-ords-sets', name: 'Co-ords & Sets', tagline: 'Matching Everyday Outfits', image_url: '/assets/categories/coords.jpg', banner_image_url: '/assets/banners/cat-coords.jpg', bg_color: '#EAF1FB', link_url: '/shop?category=co-ords-sets', sort_order: 3 },
  { id: 4, slug: 'hoodies-sweatshirts', name: 'Hoodies & Sweatshirts', tagline: 'Cozy Streetwear Layers', image_url: '/assets/categories/hoodies.jpg', banner_image_url: '/assets/banners/cat-hoodies.jpg', bg_color: '#FFF6DC', link_url: '/shop?category=hoodies-sweatshirts', sort_order: 4 },
];

export const FALLBACK_COLLECTIONS = [
  { id: 1, slug: 'mini-rebels', name: 'MINI REBELS', tagline: 'Street-inspired looks', bg_color: '#EAF2FA', accent_color: '#09226C', image_url: '/assets/collections/mini-rebels.jpg', banner_image_url: '/assets/banners/col-mini-rebels.jpg', product_count: 6 },
  { id: 2, slug: 'play-buddies', name: 'PLAY BUDDIES', tagline: 'Colourful everyday style', bg_color: '#FFF4D6', accent_color: '#FEB50D', image_url: '/assets/collections/play-buddies.jpg', banner_image_url: '/assets/banners/col-play-buddies.jpg', product_count: 6 },
  { id: 3, slug: 'mini-icons', name: 'MINI ICONS', tagline: 'Simple. Smart. Stylish', bg_color: '#EBF2E8', accent_color: '#09226C', image_url: '/assets/collections/mini-icons.jpg', banner_image_url: '/assets/banners/col-mini-icons.jpg', product_count: 6 },
  { id: 4, slug: 'vibe-tribe', name: 'VIBE TRIBE', tagline: 'Co-ordinated outfits', bg_color: '#E6F0FA', accent_color: '#FEB50D', image_url: '/assets/collections/vibe-tribe.jpg', banner_image_url: '/assets/banners/col-vibe-tribe.jpg', product_count: 2 },
  { id: 5, slug: 'little-explorers', name: 'LITTLE EXPLORERS', tagline: 'Adventure ready', bg_color: '#ECEFE6', accent_color: '#09226C', image_url: '/assets/collections/little-explorers.jpg', banner_image_url: '/assets/banners/col-little-explorers.jpg', product_count: 2 },
];

export const FALLBACK_PRODUCTS = [
  {
    id: 1, sku: 'MR-001', slug: 'mows-mini-rebels-tee', name: 'MOWS Mini Rebels Tee',
    collection_id: 1, collection_name: 'MINI REBELS', collection_slug: 'mini-rebels',
    category: 'Oversized T-Shirts',
    short_description: 'Relaxed street-inspired navy tee with bold MOWS crown emblem.',
    description: 'A relaxed, Korean streetwear-inspired T-shirt featuring the signature MOWS crown emblem. (Sample product — confirm final specs before launch.)',
    price: 799, compare_at_price: 999, primary_image: '/assets/products/mini-rebels-tee.jpg',
    images: [{ image_url: '/assets/products/mini-rebels-tee.jpg', view_type: 'front', alt_text: 'MOWS Mini Rebels Tee' }],
    colors: [{ name: 'Royal Navy', hex: '#09226C' }, { name: 'Warm Cream', hex: '#F5EEDC' }],
    sizes: ['4-5Y', '6-7Y', '8-9Y', '10-11Y', '12-13Y'],
    fabric_composition: 'Cotton Jersey (to be confirmed)', gsm: 'To be confirmed', fit_type: 'Oversized / Relaxed',
    neck_style: 'Ribbed Crew Neck', sleeve_type: 'Half Sleeve', print_technique: 'Screen Print (to be confirmed)',
    care_instructions: 'Machine wash cold with similar colours.', age_range: '4–16 years',
    is_new_arrival: 1, is_featured: 1, total_stock: 55,
    variants: [
      { id: 2, sku: 'MR-001-NVY-67Y', color_name: 'Royal Navy', color_hex: '#09226C', size: '6-7Y', stock_qty: 15 },
      { id: 3, sku: 'MR-001-NVY-89Y', color_name: 'Royal Navy', color_hex: '#09226C', size: '8-9Y', stock_qty: 18 },
      { id: 7, sku: 'MR-001-CRM-89Y', color_name: 'Warm Cream', color_hex: '#F5EEDC', size: '8-9Y', stock_qty: 12 },
    ],
  },
  {
    id: 2, sku: 'PB-001', slug: 'mows-dream-big-tee', name: 'MOWS Dream Big Tee',
    collection_id: 2, collection_name: 'PLAY BUDDIES', collection_slug: 'play-buddies',
    category: 'Graphic T-Shirts',
    short_description: 'Warm cream graphic tee with uplifting Dream Big artwork.',
    description: 'Brighten everyday outfits with the Dream Big graphic T-shirt in warm cream.',
    price: 799, compare_at_price: 949, primary_image: '/assets/products/dream-big-tee.jpg',
    images: [{ image_url: '/assets/products/dream-big-tee.jpg', view_type: 'front', alt_text: 'MOWS Dream Big Tee' }],
    colors: [{ name: 'Warm Cream', hex: '#F5EEDC' }, { name: 'Royal Navy', hex: '#09226C' }, { name: 'Olive Green', hex: '#5E6846' }],
    sizes: ['4-5Y', '6-7Y', '8-9Y', '10-11Y'],
    fabric_composition: 'Cotton Jersey (to be confirmed)', gsm: 'To be confirmed', fit_type: 'Relaxed Fit',
    neck_style: 'Ribbed Crew Neck', sleeve_type: 'Half Sleeve', print_technique: 'Water-based Print',
    care_instructions: 'Gentle machine wash cold.', age_range: '4–16 years',
    is_new_arrival: 1, is_featured: 1, total_stock: 48,
    variants: [
      { id: 9, sku: 'PB-001-CRM-67Y', color_name: 'Warm Cream', color_hex: '#F5EEDC', size: '6-7Y', stock_qty: 16 },
      { id: 10, sku: 'PB-001-CRM-89Y', color_name: 'Warm Cream', color_hex: '#F5EEDC', size: '8-9Y', stock_qty: 14 },
    ],
  },
  {
    id: 3, sku: 'LE-001', slug: 'mows-cargo-pants', name: 'MOWS Cargo Pants',
    collection_id: 5, collection_name: 'LITTLE EXPLORERS', collection_slug: 'little-explorers',
    category: 'Cargo Pants',
    short_description: 'Olive relaxed-fit cargo trousers with roomy utility pockets.',
    description: 'Adventure-ready cargo pants inspired by Seoul street fashion.',
    price: 1199, compare_at_price: 1499, primary_image: '/assets/products/cargo-pants.jpg',
    images: [{ image_url: '/assets/products/cargo-pants.jpg', view_type: 'front', alt_text: 'MOWS Cargo Pants' }],
    colors: [{ name: 'Olive Green', hex: '#5E6846' }, { name: 'Charcoal Black', hex: '#1E2430' }],
    sizes: ['4-5Y', '6-7Y', '8-9Y', '10-11Y', '12-13Y'],
    fabric_composition: 'Cotton Twill (to be confirmed)', gsm: 'To be confirmed', fit_type: 'Relaxed Utility Fit',
    neck_style: 'Elasticated Waistband', sleeve_type: 'Full Length', print_technique: 'Solid Garment Dye',
    care_instructions: 'Machine wash cold separately.', age_range: '4–16 years',
    is_new_arrival: 1, is_featured: 1, total_stock: 45,
    variants: [
      { id: 15, sku: 'LE-001-OLV-67Y', color_name: 'Olive Green', color_hex: '#5E6846', size: '6-7Y', stock_qty: 15 },
      { id: 16, sku: 'LE-001-OLV-89Y', color_name: 'Olive Green', color_hex: '#5E6846', size: '8-9Y', stock_qty: 14 },
    ],
  },
  {
    id: 4, sku: 'LE-002', slug: 'mows-cool-hoodie', name: 'MOWS Cool Hoodie',
    collection_id: 5, collection_name: 'LITTLE EXPLORERS', collection_slug: 'little-explorers',
    category: 'Hoodies',
    short_description: 'Royal navy pullover hoodie with signature golden MOWS crown badge.',
    description: 'Cozy streetwear layer crafted in Royal Navy with golden-yellow crown detailing.',
    price: 1599, compare_at_price: 1999, primary_image: '/assets/products/cool-hoodie.jpg',
    images: [{ image_url: '/assets/products/cool-hoodie.jpg', view_type: 'front', alt_text: 'MOWS Cool Hoodie' }],
    colors: [{ name: 'Royal Navy', hex: '#09226C' }, { name: 'Warm Cream', hex: '#F5EEDC' }],
    sizes: ['6-7Y', '8-9Y', '10-11Y', '12-13Y'],
    fabric_composition: 'Cotton Fleece (to be confirmed)', gsm: 'To be confirmed', fit_type: 'Relaxed Boxy Fit',
    neck_style: 'Double-lined Hood', sleeve_type: 'Full Sleeve', print_technique: 'Embroidery + Print',
    care_instructions: 'Machine wash cold inside out.', age_range: '4–16 years',
    is_new_arrival: 1, is_featured: 1, total_stock: 40,
    variants: [
      { id: 21, sku: 'LE-002-NVY-89Y', color_name: 'Royal Navy', color_hex: '#09226C', size: '8-9Y', stock_qty: 15 },
      { id: 22, sku: 'LE-002-NVY-1011Y', color_name: 'Royal Navy', color_hex: '#09226C', size: '10-11Y', stock_qty: 12 },
    ],
  },
];

export const DEFAULT_SHOP_INLINE_FILTERS = [
  { key: 'color', label: 'Filter By Color', desc: 'In-stock variant colours from active product details', enabled: true },
  { key: 'age', label: 'Filter By Age', desc: 'Age groups matching available in-stock sizes', enabled: true },
  { key: 'gender', label: 'Filter By Gender', desc: 'Active genders with available products (Boys / Girls)', enabled: true },
  { key: 'style', label: 'Filter By Styles & Fit', desc: 'Active vibe collections & garment fits in catalog', enabled: true },
  { key: 'category', label: 'Filter By Category', desc: 'Product categories available in the current view', enabled: false },
  { key: 'sleeve', label: 'Filter By Sleeve Type', desc: 'Sleeve styles derived from active product details', enabled: false },
  { key: 'neck', label: 'Filter By Neck Style', desc: 'Neck & waist styles derived from active product details', enabled: false },
];

export function resolveShopInlineFilters(rawJson) {
  let saved = null;
  if (Array.isArray(rawJson)) {
    saved = rawJson;
  } else if (typeof rawJson === 'string' && rawJson.trim()) {
    try {
      const parsed = JSON.parse(rawJson);
      if (Array.isArray(parsed)) saved = parsed;
    } catch {}
  }

  const byKey = new Map(DEFAULT_SHOP_INLINE_FILTERS.map((f) => [f.key, { ...f }]));
  if (!saved || saved.length === 0) {
    return DEFAULT_SHOP_INLINE_FILTERS.map((f) => ({ ...f }));
  }

  const out = [];
  const seen = new Set();
  for (const item of saved) {
    const k = typeof item === 'string' ? item : item?.key;
    const base = byKey.get(k);
    if (!base || seen.has(k)) continue;
    seen.add(k);
    out.push({
      ...base,
      enabled: typeof item === 'object' && item !== null && 'enabled' in item ? Boolean(item.enabled) : base.enabled,
    });
  }
  for (const base of DEFAULT_SHOP_INLINE_FILTERS) {
    if (!seen.has(base.key)) {
      out.push({ ...base });
    }
  }
  return out;
}

export const DEFAULT_SHOP_FILTER_HIERARCHY = {
  category: ['color', 'age'],
  collection: ['color', 'age', 'category'],
  auto_hide_single: true,
};

export function resolveShopFilterHierarchy(rawJson) {
  let parsed = null;
  if (rawJson && typeof rawJson === 'object' && !Array.isArray(rawJson)) {
    parsed = rawJson;
  } else if (typeof rawJson === 'string' && rawJson.trim()) {
    try {
      const p = JSON.parse(rawJson);
      if (p && typeof p === 'object' && !Array.isArray(p)) parsed = p;
    } catch {}
  }

  const validAll = new Set(DEFAULT_SHOP_INLINE_FILTERS.map((f) => f.key));
  const cleanArr = (arr, fallback, disallow) => {
    if (!Array.isArray(arr)) return [...fallback];
    return Array.from(new Set(arr.filter((k) => validAll.has(k) && k !== disallow)));
  };

  return {
    category: cleanArr(parsed?.category, DEFAULT_SHOP_FILTER_HIERARCHY.category, 'category'),
    collection: cleanArr(parsed?.collection, DEFAULT_SHOP_FILTER_HIERARCHY.collection, 'style'),
    auto_hide_single: parsed && 'auto_hide_single' in parsed ? Boolean(parsed.auto_hide_single) : true,
  };
}

export function resolveBannerDestinationLink(rawLink = '') {
  const link = String(rawLink || '').trim();
  if (!link) return '';
  if (/^https?:\/\//i.test(link)) return link;
  if (link.includes('#')) return link;
  if (
    link.startsWith('/shop') ||
    link.startsWith('/new-arrivals') ||
    link.startsWith('/best-sellers') ||
    link.startsWith('/collections/')
  ) {
    return `${link}#shop-products`;
  }
  return link;
}
