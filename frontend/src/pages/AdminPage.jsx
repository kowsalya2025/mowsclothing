import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  BarChart3,
  Download,
  FolderKanban,
  FolderOpen,
  Layers,
  Lock,
  Mail,
  Package,
  Plus,
  Settings,
  ShoppingBag,
  Tag,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiRequest, formatINR } from '../lib/api';
import ImageFrameFitterModal, { BackdropColorControl, FrameFitButton, ImageFitStatus } from '../components/ImageFrameFitterModal';
import {
  DEFAULT_ABOUT_VALUES,
  DEFAULT_AGE_CATEGORIES,
  DEFAULT_CUSTOMER_GALLERY,
  DEFAULT_GENDER_OPTIONS,
  DEFAULT_HOMEPAGE_SECTION_ORDER,
  DEFAULT_SHOP_THE_LOOK,
  DEFAULT_SUBCATEGORY_SHOWCASE,
  HOMEPAGE_SECTION_META,
  parseAgeCategories,
  parseGenderOptions,
  parseJsonList,
  resolveHomepageSectionOrder,
} from '../lib/fallbackData';

const UNIFIED_BANNER_HINT = '1920 × 800 px (12:5 wide · auto-fits Desktop & Mobile)';
const UNIFIED_CARD_HINT = '1000 × 1250 px (4:5 portrait · same on Desktop & Mobile)';
const BRAND_LOGO_HINT = '640 × 350 px (or 800 × 440 px · ~16:9 wide · Transparent PNG / SVG / WebP · Ideal < 300 KB, max 8 MB)';

const PARENT_CATEGORY_OPTIONS = ['T-Shirts', 'Bottoms', 'Co-ords & Sets', 'Hoodies & Sweatshirts'];

const SUBCATEGORY_OPTIONS_BY_PARENT = {
  'T-Shirts': ['Oversized T-Shirts', 'Graphic T-Shirts', 'Printed T-Shirts', 'Casual T-Shirts'],
  Bottoms: ['Cargo Pants', 'Joggers', 'Shorts', 'Relaxed Pants'],
  'Co-ords & Sets': ['Co-ordinated Sets', 'Striped Sets', 'Colour-Block Sets', 'Printed Sets', 'Casual Sets'],
  'Hoodies & Sweatshirts': ['Pullover Hoodies', 'Zip Hoodies', 'Graphic Sweatshirts', 'Winter Picks'],
};

function inferAdminParentCategory(prod = {}) {
  const raw = String(prod.parent_category || prod.category || '').toLowerCase();
  if (raw.includes('bottom') || raw.includes('cargo') || raw.includes('jogger') || raw.includes('short') || raw.includes('pant')) return 'Bottoms';
  if (raw.includes('co-ord') || raw.includes('coord') || raw.includes('co-ordinated') || raw.includes('set')) return 'Co-ords & Sets';
  if (raw.includes('hoodie') || raw.includes('sweatshirt') || raw.includes('winter')) return 'Hoodies & Sweatshirts';
  return prod.parent_category || 'T-Shirts';
}

function MediaPickButton({ onClick, label = 'Library' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title="Select from Cloud Media Library"
      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white border border-[#09226C]/25 text-[11px] font-bold text-[#09226C] hover:border-[#09226C] hover:bg-[#FFF9EB] cursor-pointer shrink-0"
    >
      <FolderOpen className="w-3 h-3 text-[#FEB50D]" />
      <span>{label}</span>
    </button>
  );
}

const SUGGESTED_MEDIA = {
  BRAND_LOGO: BRAND_LOGO_HINT,
  HERO_CAROUSEL: `${UNIFIED_BANNER_HINT} · Mobile 1080 × 1350 optional`,
  MID_CAROUSEL: `${UNIFIED_BANNER_HINT} · Mobile 1080 × 1350 optional`,
  CATEGORY_CAROUSEL: `${UNIFIED_BANNER_HINT} · Mobile 1080 × 1350 optional`,
  PRODUCT_PHOTO: UNIFIED_CARD_HINT,
  CATEGORY_CARD: UNIFIED_CARD_HINT,
  STYLE_CARD: UNIFIED_CARD_HINT,
  LOOK_CARD: UNIFIED_CARD_HINT,
  GALLERY_CARD: UNIFIED_CARD_HINT,
  SUBCATEGORY_CARD: UNIFIED_CARD_HINT,
  PROMO_CARD: UNIFIED_CARD_HINT,
  ABOUT_BANNER: UNIFIED_CARD_HINT,
};

const ROUTE_PRESETS = [
  { label: 'Shop All (/shop)', value: '/shop' },
  { label: 'All Discounted / Offer Products (% Off)', value: '/shop?on_sale=1' },
  { label: 'New Arrivals (/new-arrivals)', value: '/new-arrivals' },
  { label: 'Featured / Best Sellers (/best-sellers)', value: '/best-sellers' },
  { label: 'Explore Collections (/collections)', value: '/collections' },
  { label: 'About MOWS (/about)', value: '/about' },
  { label: 'Quality Standard (/quality)', value: '/quality' },
  { label: 'Size Guide (/size-guide)', value: '/size-guide' },
  { label: 'Contact Us (/contact)', value: '/contact' },
];

function DynamicLinkField({ label, value, onChange, categories = [], collections = [] }) {
  const catOptions = categories.map((c) => ({
    label: `Category: ${c.name}`,
    value: c.link_url && c.link_url !== '/shop' ? c.link_url : `/shop?category=${encodeURIComponent(c.name)}`,
  }));
  const colOptions = collections.map((c) => ({
    label: `Collection: ${c.name}`,
    value: `/collections/${c.slug}`,
  }));
  const allValues = new Set([...ROUTE_PRESETS, ...catOptions, ...colOptions].map((o) => o.value));

  return (
    <div className="min-w-0">
      <label className="block text-xs font-bold mb-1">{label}</label>
      <div className="flex flex-col sm:flex-row gap-1.5">
        <input
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Leave empty for No Link, or /shop"
          className="flex-1 min-w-0 rounded-xl border border-[#09226C]/20 px-3 py-2 text-xs font-mono bg-white"
        />
        <select
          value={value === '' ? '__NONE__' : allValues.has(value) ? value : ''}
          onChange={(e) => {
            if (e.target.value === '__NONE__') onChange('');
            else if (e.target.value) onChange(e.target.value);
          }}
          aria-label={`${label} quick pick`}
          className="w-full sm:w-40 shrink-0 rounded-xl border border-[#09226C]/20 px-2 py-2 text-xs bg-[#FFF9EB]"
        >
          <option value="">Select Link...</option>
          <option value="__NONE__">No Link (Display Only)</option>
          {catOptions.length > 0 && (
            <optgroup label="Categories">
              {catOptions.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </optgroup>
          )}
          {colOptions.length > 0 && (
            <optgroup label="Style Collections">
              {colOptions.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </optgroup>
          )}
          <optgroup label="Store & Sale Pages">
            {ROUTE_PRESETS.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </optgroup>
        </select>
      </div>
    </div>
  );
}

function parseOfferIdsFromLink(link = '') {
  if (!link || !link.includes('offer_ids=')) return [];
  try {
    const query = link.split('?')[1] || '';
    const sp = new URLSearchParams(query);
    const raw = sp.get('offer_ids') || '';
    return raw
      .split(',')
      .map((n) => Number(n.trim()))
      .filter((n) => n > 0);
  } catch {
    return [];
  }
}

function buildOfferLink(ids, offerTitle, bannerImg) {
  if (!ids || ids.length === 0) return '/shop?on_sale=1';
  const qs = new URLSearchParams();
  qs.set('offer_ids', ids.join(','));
  if (offerTitle && offerTitle.trim()) qs.set('offer_title', offerTitle.trim());
  if (bannerImg && bannerImg.trim()) qs.set('offer_banner', bannerImg.trim());
  return `/shop?${qs.toString()}`;
}

function calcProductDiscountPct(p = {}) {
  const cap = Number(p.compare_at_price || 0);
  const price = Number(p.price || 0);
  if (!cap || cap <= price) return 0;
  return Math.round(((cap - price) / cap) * 100);
}

function buildPercentageOfferLink(pctMode = 'all', pctVal = '') {
  const n = Math.max(0, Math.min(99, Number(pctVal || 0)));
  if (pctMode === 'upto' && n > 0) return `/shop?on_sale=1&max_discount=${n}`;
  if (pctMode === 'min' && n > 0) return `/shop?on_sale=1&min_discount=${n}`;
  if (pctMode === 'exact' && n > 0) return `/shop?on_sale=1&min_discount=${n}&max_discount=${n}`;
  return '/shop?on_sale=1';
}

function OfferProductsPicker({ banner, products = [], categories = [], onUpdateBanner }) {
  const [open, setOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [pctMode, setPctMode] = useState('all'); // 'all' | 'upto' | 'min' | 'exact'
  const [pctVal, setPctVal] = useState('50');

  const selectedIds = Array.isArray(banner.offer_product_ids) && banner.offer_product_ids.length > 0
    ? banner.offer_product_ids.map(Number)
    : parseOfferIdsFromLink(banner.primary_btn_link);

  const selectedSet = new Set(selectedIds);
  const discountedIds = products
    .filter((p) => p.compare_at_price && Number(p.compare_at_price) > Number(p.price))
    .map((p) => Number(p.id));

  const pctNum = Math.max(0, Math.min(99, Number(pctVal || 0)));
  const matchesPctRule = (p) => {
    const pct = calcProductDiscountPct(p);
    if (pctMode === 'all') return true;
    if (pct <= 0) return false;
    if (pctNum <= 0) return true;
    if (pctMode === 'upto') return pct <= pctNum;
    if (pctMode === 'min') return pct >= pctNum;
    if (pctMode === 'exact') return pct === pctNum;
    return true;
  };

  const pctMatchingIds = products.filter((p) => calcProductDiscountPct(p) > 0 && matchesPctRule(p)).map((p) => Number(p.id));

  const visibleProducts = products.filter((p) => {
    const matchSearch =
      !searchTerm.trim() ||
      p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (p.category || '').toLowerCase().includes(searchTerm.toLowerCase());
    const matchCat = !catFilter || (p.category || '').toLowerCase() === catFilter.toLowerCase();
    return matchSearch && matchCat && matchesPctRule(p);
  });

  const applyIds = (nextIds, nextTitle = banner.offer_title || banner.title || 'Special Offer Picks') => {
    const unique = Array.from(new Set(nextIds.map(Number).filter(Boolean)));
    onUpdateBanner({
      offer_product_ids: unique,
      offer_title: nextTitle,
      primary_btn_link: buildOfferLink(unique, nextTitle, banner.image),
    });
  };

  const toggleProduct = (pid) => {
    const numId = Number(pid);
    const nextIds = selectedSet.has(numId)
      ? selectedIds.filter((id) => id !== numId)
      : [...selectedIds, numId];
    applyIds(nextIds);
  };

  return (
    <div className="sm:col-span-2 lg:col-span-3 rounded-2xl border border-[#FEB50D]/45 bg-[#FFF9EB]/90 p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-bold text-[#09226C]">Quick Offer &amp; % Discount Filter:</span>
          <button
            type="button"
            onClick={() =>
              onUpdateBanner({
                primary_btn_link: '/shop?on_sale=1',
                offer_product_ids: [],
              })
            }
            className="px-2.5 py-1.5 rounded-xl bg-white border border-[#09226C]/20 text-xs font-bold text-[#09226C] hover:border-[#09226C] cursor-pointer"
          >
            All % Discounted ({discountedIds.length})
          </button>

          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#FEB50D] text-[#09226C] text-xs font-bold cursor-pointer"
          >
            <Tag className="w-3.5 h-3.5" />
            {open ? 'Hide' : 'Pick'} Specific Offer Products ({selectedIds.length} selected)
          </button>
        </div>

        {selectedIds.length > 0 && (
          <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
            Linked to {selectedIds.length} selected offer product{selectedIds.length > 1 ? 's' : ''}
          </span>
        )}
      </div>

      {/* Discount Percentage Rule & Instant Dynamic Offer Link */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#09226C]/12 bg-white px-2.5 py-2 text-xs">
        <select
          value={pctMode}
          onChange={(e) => setPctMode(e.target.value)}
          aria-label="Discount percentage filter mode"
          className="rounded-lg border border-[#09226C]/20 px-2 py-1 text-xs font-semibold bg-[#FFFDF8]"
        >
          <option value="all">Filter by % Off: Show All Products</option>
          <option value="upto">Up to % Off (1% – X%)</option>
          <option value="min">At Least % Off (X%+)</option>
          <option value="exact">Exact Flat % Off (X%)</option>
        </select>

        {pctMode !== 'all' && (
          <>
            <div className="inline-flex items-center gap-1">
              <input
                type="number"
                min={1}
                max={99}
                value={pctVal}
                onChange={(e) => setPctVal(e.target.value)}
                className="w-16 rounded-lg border border-[#09226C]/20 px-2 py-1 text-xs font-bold text-center"
              />
              <span className="font-bold text-[#09226C]">%</span>
            </div>

            <div className="flex flex-wrap items-center gap-1">
              {['10', '20', '30', '40', '50', '60'].map((pChip) => (
                <button
                  key={pChip}
                  type="button"
                  onClick={() => setPctVal(pChip)}
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold border cursor-pointer ${
                    String(pctVal) === pChip
                      ? 'bg-[#09226C] text-white border-[#09226C]'
                      : 'bg-[#FFF9EB] text-[#09226C] border-[#09226C]/15'
                  }`}
                >
                  {pChip}%
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() =>
                onUpdateBanner({
                  primary_btn_link: buildPercentageOfferLink(pctMode, pctVal),
                  offer_product_ids: [],
                })
              }
              className="px-2.5 py-1 rounded-lg bg-[#09226C] hover:bg-[#FEB50D] hover:text-[#09226C] text-white text-[11px] font-bold cursor-pointer transition-colors"
            >
              Link Auto-Matching ({pctMatchingIds.length} products)
            </button>
          </>
        )}
      </div>

      {open && (
        <div className="bg-white rounded-xl border border-[#09226C]/15 p-3 space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={banner.offer_title ?? banner.title ?? ''}
              onChange={(e) => {
                const nextTitle = e.target.value;
                if (selectedIds.length > 0) {
                  applyIds(selectedIds, nextTitle);
                } else {
                  onUpdateBanner({ offer_title: nextTitle });
                }
              }}
              placeholder="Offer Page Title (e.g. Mega Sale - Up to 50% Off)"
              className="flex-1 min-w-[200px] rounded-lg border border-[#09226C]/20 px-2.5 py-1.5 text-xs"
            />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search products..."
              className="w-40 rounded-lg border border-[#09226C]/20 px-2.5 py-1.5 text-xs"
            />
            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className="rounded-lg border border-[#09226C]/20 px-2 py-1.5 text-xs bg-[#FFF9EB]"
            >
              <option value="">All Categories</option>
              {[...new Set(products.map((p) => p.category).filter(Boolean))].map((catName) => (
                <option key={catName} value={catName}>
                  {catName}
                </option>
              ))}
            </select>
            {pctMode !== 'all' && visibleProducts.length > 0 && (
              <button
                type="button"
                onClick={() => applyIds(visibleProducts.map((p) => Number(p.id)))}
                className="px-2.5 py-1.5 rounded-lg bg-[#FEB50D] text-[#09226C] text-[11px] font-bold cursor-pointer"
              >
                Select All Matching ({visibleProducts.length})
              </button>
            )}
            {discountedIds.length > 0 && pctMode === 'all' && (
              <button
                type="button"
                onClick={() => applyIds(discountedIds)}
                className="px-2.5 py-1.5 rounded-lg bg-[#09226C] text-white text-[11px] font-bold cursor-pointer"
              >
                Select All % Off ({discountedIds.length})
              </button>
            )}
            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  onUpdateBanner({
                    offer_product_ids: [],
                    primary_btn_link: '',
                  })
                }
                className="px-2 py-1.5 rounded-lg border border-red-200 text-red-600 text-[11px] font-bold cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-56 overflow-y-auto pr-1">
            {visibleProducts.map((prod) => {
              const checked = selectedSet.has(Number(prod.id));
              const pct =
                prod.compare_at_price && Number(prod.compare_at_price) > Number(prod.price)
                  ? Math.round(((Number(prod.compare_at_price) - Number(prod.price)) / Number(prod.compare_at_price)) * 100)
                  : 0;
              return (
                <label
                  key={prod.id}
                  className={`flex items-center gap-2 p-2 rounded-xl border cursor-pointer transition text-xs ${
                    checked ? 'border-[#09226C] bg-[#FFF4D6]' : 'border-[#09226C]/10 hover:bg-[#FFF9EB]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleProduct(prod.id)}
                    className="accent-[#09226C] shrink-0"
                  />
                  <img
                    src={prod.primary_image || '/assets/products/mini-rebels-tee.jpg'}
                    alt={prod.name}
                    className="w-9 h-9 rounded-lg object-cover border border-[#09226C]/10 shrink-0 bg-white"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-[#09226C] truncate">{prod.name}</p>
                    <div className="flex items-center gap-1.5 text-[10px] text-[#09226C]/70">
                      <span className="truncate">{prod.category}</span>
                      <span>·</span>
                      <span className="font-bold text-[#09226C]">{formatINR(prod.price)}</span>
                      {pct > 0 && (
                        <span className="px-1.5 py-0.2 rounded-full bg-[#09226C] text-white font-bold">
                          -{pct}%
                        </span>
                      )}
                    </div>
                  </div>
                </label>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function BannerDestinationField({ banner, categories, collections, products, onUpdateBanner }) {
  const cleanBannerUpdate = (patch) => {
    onUpdateBanner({
      secondary_btn_text: '',
      secondary_btn_link: '',
      ...patch,
    });
  };
  return (
    <div className="sm:col-span-2 lg:col-span-3 rounded-2xl border border-[#09226C]/15 bg-[#FFFDF8] p-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-xs font-extrabold text-[#09226C] block">
            Where Clicking This Banner Goes (Single Destination Link for Image &amp; Button)
          </span>
          <span className="text-[11px] text-[#09226C]/65">
            Link this banner to a Collection/Style, Category, % Off sale, or specific Offer Products (e.g. Flat 50% picks). Clicking the banner image or its CTA button goes to this same destination.
          </span>
        </div>
      </div>

      <DynamicLinkField
        label="Banner Destination Link"
        value={banner.primary_btn_link}
        categories={categories}
        collections={collections}
        onChange={(val) => cleanBannerUpdate({ primary_btn_link: val, offer_product_ids: parseOfferIdsFromLink(val) })}
      />

      <OfferProductsPicker
        banner={banner}
        products={products}
        categories={categories}
        onUpdateBanner={(patch) => cleanBannerUpdate(patch)}
      />
    </div>
  );
}

const BANNER_BTN_THEME_PAIRS = [
  { label: 'Navy + White', bg: '#09226C', text: '#FFFFFF' },
  { label: 'Gold + Navy', bg: '#FEB50D', text: '#09226C' },
  { label: 'Cream + Navy', bg: '#FFFDF8', text: '#09226C' },
  { label: 'White + Navy', bg: '#FFFFFF', text: '#09226C' },
];

function BannerButtonStyler({ banner, onUpdateBanner, allowHideToggle = true, showPositionCanvas = true }) {
  const imageSrc = banner.desktop_image || banner.image || '';
  const showBtn = allowHideToggle ? Boolean(banner.show_overlay_btn) : true;
  const legacyPresetPos = {
    center: { x: 50, y: 50 },
    'bottom-left': { x: 20, y: 82 },
    'bottom-right': { x: 80, y: 82 },
    'bottom-center': { x: 50, y: 82 },
  };
  const fallbackXY = legacyPresetPos[banner.overlay_btn_position || 'bottom-center'] || { x: 50, y: 82 };
  const btnX = typeof banner.btn_x === 'number' ? banner.btn_x : fallbackXY.x;
  const btnY = typeof banner.btn_y === 'number' ? banner.btn_y : fallbackXY.y;
  const btnBg = banner.primary_btn_bg || '#09226C';
  const btnText = banner.primary_btn_text_color || '#FFFFFF';

  const commitXY = (rawX, rawY) => {
    const x = Math.round(Math.max(12, Math.min(88, rawX)));
    const y = Math.round(Math.max(14, Math.min(88, rawY)));
    onUpdateBanner({ btn_x: x, btn_y: y });
  };

  const handleCanvasPointerDown = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const applyPos = (clientX, clientY) => {
      if (!rect.width || !rect.height) return;
      const pctX = ((clientX - rect.left) / rect.width) * 100;
      const pctY = ((clientY - rect.top) / rect.height) * 100;
      commitXY(pctX, pctY);
    };
    applyPos(e.clientX, e.clientY);

    const onMove = (ev) => applyPos(ev.clientX, ev.clientY);
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  return (
    <div className="sm:col-span-2 lg:col-span-3 rounded-2xl border border-[#09226C]/15 bg-[#FFF9EB]/55 p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-xs font-extrabold text-[#09226C] block">
            {allowHideToggle
              ? 'Optional Shop Button on Banner (Single Draggable & Theme-Matched Button)'
              : 'Banner Call-to-Action Button (Single Theme-Matched Button)'}
          </span>
          <span className="text-[11px] text-[#09226C]/65">
            {allowHideToggle
              ? 'Enable only if your banner artwork needs a clickable button overlay. Drag the button directly onto the best spot on your banner.'
              : 'Customize the single primary button label and colours so it blends naturally with your banner & website theme.'}
          </span>
        </div>
        {allowHideToggle && (
          <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-[#09226C]/20 bg-white text-xs font-bold text-[#09226C] cursor-pointer">
            <input
              type="checkbox"
              checked={showBtn}
              onChange={(e) =>
                onUpdateBanner({
                  show_overlay_btn: e.target.checked,
                  ...(e.target.checked && typeof banner.btn_x !== 'number' ? { btn_x: btnX, btn_y: btnY } : {}),
                })
              }
              className="accent-[#09226C]"
            />
            <span>{showBtn ? 'Button Visible on Banner' : 'Whole Banner Clickable (No Extra Button)'}</span>
          </label>
        )}
      </div>

      {showBtn && (
        <div className="space-y-3 pt-1">
          <div className="grid sm:grid-cols-2 gap-3 items-end">
            <div>
              <label className="block text-xs font-bold mb-1">Button Text</label>
              <input
                value={banner.primary_btn_text ?? 'Shop Now'}
                onChange={(e) => onUpdateBanner({ primary_btn_text: e.target.value })}
                placeholder="e.g. Shop Now, Shop 50% Off, Explore Style"
                className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-xs bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">Quick Website Theme Pairs</label>
              <div className="flex flex-wrap gap-1.5">
                {BANNER_BTN_THEME_PAIRS.map((pair) => (
                  <button
                    key={pair.label}
                    type="button"
                    onClick={() => onUpdateBanner({ primary_btn_bg: pair.bg, primary_btn_text_color: pair.text })}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-[#09226C]/20 bg-white hover:border-[#09226C] text-[11px] font-bold text-[#09226C] cursor-pointer"
                  >
                    <span className="w-3 h-3 rounded-full border border-black/15" style={{ backgroundColor: pair.bg }} />
                    <span>{pair.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3 rounded-xl border border-[#09226C]/12 bg-white p-3">
            <BackdropColorControl
              label="Button Background Colour (Match Image or Palette)"
              value={btnBg}
              imageSrc={imageSrc}
              onChange={(hex) => onUpdateBanner({ primary_btn_bg: hex })}
            />
            <BackdropColorControl
              label="Button Text Colour"
              value={btnText}
              imageSrc=""
              onChange={(hex) => onUpdateBanner({ primary_btn_text_color: hex })}
            />
          </div>

          {showPositionCanvas && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#09226C]">
                  Drag &amp; Drop Button Anywhere on Banner ({btnX}% X, {btnY}% Y)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: 'Bottom Center', x: 50, y: 82 },
                    { label: 'Bottom Left', x: 20, y: 82 },
                    { label: 'Bottom Right', x: 80, y: 82 },
                    { label: 'Center', x: 50, y: 50 },
                  ].map((snap) => (
                    <button
                      key={snap.label}
                      type="button"
                      onClick={() => commitXY(snap.x, snap.y)}
                      className="px-2.5 py-1 rounded-full border border-[#09226C]/20 bg-white hover:bg-[#FFF4D6] text-[10px] font-bold text-[#09226C] cursor-pointer"
                    >
                      {snap.label}
                    </button>
                  ))}
                </div>
              </div>

              <div
                onPointerDown={handleCanvasPointerDown}
                style={{ backgroundColor: banner.bg_color || '#FDF7EB' }}
                className="relative w-full max-w-2xl aspect-[12/5] rounded-2xl border-2 border-dashed border-[#09226C]/30 overflow-hidden select-none cursor-crosshair shadow-inner"
              >
                {imageSrc ? (
                  <img
                    src={imageSrc}
                    alt="Banner preview for button placement"
                    draggable={false}
                    className={`w-full h-full pointer-events-none ${
                      banner.fit_mode === 'cover' ? 'object-cover' : 'object-contain'
                    }`}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs text-[#09226C]/50 font-semibold">
                    Upload or choose a banner artwork above to position button
                  </div>
                )}

                <div
                  style={{
                    left: `${btnX}%`,
                    top: `${btnY}%`,
                    transform: 'translate(-50%, -50%)',
                    backgroundColor: btnBg,
                    color: btnText,
                  }}
                  className="absolute px-4 py-1.5 rounded-full text-xs font-bold shadow-lg border border-white/40 cursor-grab active:cursor-grabbing whitespace-nowrap pointer-events-none"
                >
                  {(banner.primary_btn_text || 'Shop Now').trim()} →
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function BannerCarouselEditor({
  label,
  slidesJson,
  fallbackSingle,
  onChange,
  onUpload,
  onFrameFit,
  onPickMedia,
  categories = [],
  collections = [],
  products = [],
}) {
  let rawSlides = [];
  let hasExplicitJsonArray = false;
  if (slidesJson) {
    try {
      const parsed = typeof slidesJson === 'string' ? JSON.parse(slidesJson) : slidesJson;
      if (Array.isArray(parsed)) {
        rawSlides = parsed;
        hasExplicitJsonArray = true;
      }
    } catch {}
  }
  if (!hasExplicitJsonArray && rawSlides.length === 0 && fallbackSingle) rawSlides = [fallbackSingle];

  const slides = rawSlides.map((s) =>
    typeof s === 'string'
      ? {
          url: s,
          mobile_image: '',
          alt_text: '',
          focal_point: 'center',
          start_at: '',
          end_at: '',
          enabled: true,
          link_url: '',
          offer_product_ids: [],
          offer_title: '',
        }
      : {
          url: s?.desktop_image || s?.url || '',
          mobile_image: s?.mobile_image || '',
          alt_text: s?.alt_text || '',
          focal_point: s?.focal_point || 'center',
          start_at: s?.start_at || '',
          end_at: s?.end_at || '',
          enabled: s?.enabled !== false,
          link_url: (s?.link_url || s?.primary_btn_link || '').trim(),
          offer_product_ids: Array.isArray(s?.offer_product_ids) ? s.offer_product_ids : [],
          offer_title: s?.offer_title || '',
        }
  );
  const activeCount = slides.filter((s) => s.enabled).length;

  const commit = (next) => {
    const trimmed = next.slice(0, 15).map((s) => ({ ...s, desktop_image: s.url || '' }));
    const firstActive = trimmed.find((s) => s.enabled && s.url);
    onChange(JSON.stringify(trimmed), firstActive?.url || '');
  };

  return (
    <div className="space-y-3 border-t border-[#09226C]/10 pt-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-xs font-bold block">
            {label} ({activeCount}/8 Active · {slides.length} saved)
          </span>
          <span className="text-[11px] text-[#09226C]/65 block">
            Up to 8 active banners displayed (inactive drafts do not block slots).{' '}
            <span className="font-semibold text-[#09226C]">Suggested: {SUGGESTED_MEDIA.CATEGORY_CAROUSEL}</span>
          </span>
        </div>
        {activeCount < 8 && (
          <button
            type="button"
            onClick={() =>
              commit([
                ...slides,
                {
                  url: '',
                  mobile_image: '',
                  alt_text: '',
                  focal_point: 'center',
                  start_at: '',
                  end_at: '',
                  enabled: true,
                  link_url: '',
                  offer_product_ids: [],
                  offer_title: '',
                },
              ])
            }
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#FEB50D] text-[#09226C] text-xs font-bold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add Slide ({activeCount}/8 Active)
          </button>
        )}
      </div>
      <div className="space-y-2.5 max-h-[480px] overflow-y-auto pr-1">
        {slides.map((slide, idx) => (
          <div
            key={idx}
            className={`rounded-2xl border p-2.5 space-y-2 ${
              slide.enabled ? 'border-[#09226C]/20 bg-[#FFFDF8]' : 'border-gray-200 bg-gray-50 opacity-75'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="px-2 py-0.5 rounded-full bg-[#09226C] text-white text-[10px] font-bold">
                Slide {idx + 1} · {slide.enabled ? 'Active' : 'Draft'}
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <label className="inline-flex items-center gap-1 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={slide.enabled}
                    onChange={(e) => {
                      if (e.target.checked && activeCount >= 8) return;
                      const next = [...slides];
                      next[idx] = { ...slide, enabled: e.target.checked };
                      commit(next);
                    }}
                    className="accent-[#09226C]"
                  />
                  {slide.enabled ? 'Active' : 'Hidden'}
                </label>
                <button
                  type="button"
                  onClick={() => {
                    const next = [...slides];
                    next.splice(idx + 1, 0, { ...slide, enabled: false });
                    commit(next);
                  }}
                  className="px-2 py-0.5 rounded-full border border-[#09226C]/20 text-[11px] font-bold cursor-pointer"
                >
                  Duplicate
                </button>
                {idx > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const next = [...slides];
                      [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                      commit(next);
                    }}
                    className="px-2 py-0.5 rounded-full border border-[#09226C]/20 text-[11px] font-bold"
                  >
                    ↑
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => commit(slides.filter((_, i) => i !== idx))}
                  className="text-xs text-red-600 font-bold px-1.5 cursor-pointer"
                >
                  Delete
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5">
              <div className="flex flex-wrap gap-1.5 items-center min-w-0">
                {slide.url && (
                  <img
                    src={slide.url}
                    alt={slide.alt_text || `Desktop ${idx + 1}`}
                    style={{ objectPosition: slide.focal_point || 'center' }}
                    className="w-16 h-10 rounded-lg object-cover border border-[#09226C]/15 shrink-0 bg-[#FFF9EB]"
                  />
                )}
                <input
                  value={slide.url}
                  placeholder="Desktop banner URL (1920×800)"
                  onChange={(e) => {
                    const next = [...slides];
                    next[idx] = { ...slide, url: e.target.value };
                    commit(next);
                  }}
                  className="flex-1 min-w-[140px] rounded-xl border border-[#09226C]/20 px-2.5 py-1.5 text-xs bg-white"
                />
                <label className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl bg-[#FFF4D6] border border-[#FEB50D] text-[11px] font-bold cursor-pointer shrink-0">
                  <Upload className="w-3 h-3" /> Desktop
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) =>
                      onUpload(e.target.files?.[0], (uploadedUrl) => {
                        const next = [...slides];
                        next[idx] = { ...slide, url: uploadedUrl };
                        commit(next);
                      })
                    }
                  />
                </label>
                {onPickMedia && (
                  <MediaPickButton
                    onClick={() =>
                      onPickMedia(
                        (pickedUrl) => {
                          const next = [...slides];
                          next[idx] = { ...slide, url: pickedUrl };
                          commit(next);
                        },
                        'banners',
                        `${label} Slide ${idx + 1} (Desktop)`
                      )
                    }
                  />
                )}
                {onFrameFit && (
                  <FrameFitButton
                    label="Fit"
                    onClick={() =>
                      onFrameFit({
                        src: slide.url,
                        targetWidth: 1920,
                        targetHeight: 800,
                        label: `${label} Slide ${idx + 1} (Desktop)`,
                        folder: 'banners',
                        onApply: (url) => {
                          const next = [...slides];
                          next[idx] = { ...slide, url };
                          commit(next);
                        },
                      })
                    }
                  />
                )}
              </div>

              <div className="flex flex-wrap gap-1.5 items-center min-w-0">
                {slide.mobile_image && (
                  <img
                    src={slide.mobile_image}
                    alt={slide.alt_text || `Mobile ${idx + 1}`}
                    style={{ objectPosition: slide.focal_point || 'center' }}
                    className="w-10 h-12 rounded-lg object-cover border border-[#09226C]/15 shrink-0 bg-[#FFF9EB]"
                  />
                )}
                <input
                  value={slide.mobile_image}
                  placeholder="Mobile image (1080×1350 optional)"
                  onChange={(e) => {
                    const next = [...slides];
                    next[idx] = { ...slide, mobile_image: e.target.value };
                    commit(next);
                  }}
                  className="flex-1 min-w-0 rounded-xl border border-[#09226C]/20 px-2.5 py-1.5 text-xs bg-white"
                />
                <label className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl bg-[#EAF2FE] border border-[#09226C]/25 text-[11px] font-bold cursor-pointer shrink-0">
                  <Upload className="w-3 h-3" /> Mobile
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) =>
                      onUpload(e.target.files?.[0], (uploadedUrl) => {
                        const next = [...slides];
                        next[idx] = { ...slide, mobile_image: uploadedUrl };
                        commit(next);
                      })
                    }
                  />
                </label>
                {onPickMedia && (
                  <MediaPickButton
                    onClick={() =>
                      onPickMedia(
                        (pickedUrl) => {
                          const next = [...slides];
                          next[idx] = { ...slide, mobile_image: pickedUrl };
                          commit(next);
                        },
                        'banners',
                        `${label} Slide ${idx + 1} (Mobile)`
                      )
                    }
                  />
                )}
                {onFrameFit && (
                  <FrameFitButton
                    label="Fit"
                    onClick={() =>
                      onFrameFit({
                        src: slide.mobile_image || slide.url,
                        targetWidth: 1080,
                        targetHeight: 1350,
                        label: `${label} Slide ${idx + 1} (Mobile)`,
                        folder: 'banners',
                        onApply: (url) => {
                          const next = [...slides];
                          next[idx] = { ...slide, mobile_image: url };
                          commit(next);
                        },
                      })
                    }
                  />
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
              <input
                value={slide.alt_text}
                placeholder="SEO Alt Text"
                onChange={(e) => {
                  const next = [...slides];
                  next[idx] = { ...slide, alt_text: e.target.value };
                  commit(next);
                }}
                className="rounded-lg border border-[#09226C]/15 px-2 py-1 bg-white"
              />
              <select
                value={slide.focal_point || 'center'}
                onChange={(e) => {
                  const next = [...slides];
                  next[idx] = { ...slide, focal_point: e.target.value };
                  commit(next);
                }}
                className="rounded-lg border border-[#09226C]/15 px-2 py-1 bg-white"
              >
                <option value="center">Focus: Center</option>
                <option value="top">Focus: Top / Face</option>
                <option value="bottom">Focus: Bottom</option>
                <option value="left">Focus: Left</option>
                <option value="right">Focus: Right</option>
              </select>
              <input
                type="date"
                title="Schedule Start Date (optional)"
                value={slide.start_at}
                onChange={(e) => {
                  const next = [...slides];
                  next[idx] = { ...slide, start_at: e.target.value };
                  commit(next);
                }}
                className="rounded-lg border border-[#09226C]/15 px-2 py-1 bg-white"
              />
              <input
                type="date"
                title="Schedule End Date (optional)"
                value={slide.end_at}
                onChange={(e) => {
                  const next = [...slides];
                  next[idx] = { ...slide, end_at: e.target.value };
                  commit(next);
                }}
                className="rounded-lg border border-[#09226C]/15 px-2 py-1 bg-white"
              />
            </div>

            <BannerDestinationField
              banner={{
                title: slide.alt_text || `${label} Slide ${idx + 1}`,
                image: slide.url,
                primary_btn_link: slide.link_url || '',
                offer_product_ids: slide.offer_product_ids || [],
                offer_title: slide.offer_title || slide.alt_text || `${label} Offers`,
              }}
              categories={categories}
              collections={collections}
              products={products}
              onUpdateBanner={(patch) => {
                const next = [...slides];
                next[idx] = {
                  ...slide,
                  ...(patch.primary_btn_link !== undefined ? { link_url: patch.primary_btn_link } : {}),
                  ...(patch.offer_product_ids !== undefined ? { offer_product_ids: patch.offer_product_ids } : {}),
                  ...(patch.offer_title !== undefined ? { offer_title: patch.offer_title } : {}),
                };
                commit(next);
              }}
            />
          </div>
        ))}
        {slides.length === 0 && (
          <div className="rounded-xl border border-dashed border-[#09226C]/20 bg-[#FFFDF8] p-3 text-center text-[11px] text-[#09226C]/65">
            No slides added — no banner will be shown on the storefront until you click Add Slide.
          </div>
        )}
      </div>
    </div>
  );
}

const EMPTY_PRODUCT = {
  id: null,
  sku: '',
  name: '',
  collection_id: 1,
  parent_category: 'T-Shirts',
  subcategory: 'Oversized T-Shirts',
  category: 'Oversized T-Shirts',
  gender: 'Boys',
  short_description: '',
  description: '',
  price: '799',
  compare_at_price: '',
  fabric_composition: 'Cotton Jersey (to be confirmed)',
  gsm: '',
  fit_type: 'Oversized / Relaxed',
  neck_style: 'Ribbed Crew Neck',
  sleeve_type: 'Half Sleeve',
  print_technique: 'Screen Print',
  care_instructions: 'Machine wash cold with similar colours.',
  age_range: '4–16 years',
  is_new_arrival: true,
  is_featured: true,
  is_best_seller: false,
  status: 'active',
  images: [{ image_url: '/assets/products/mini-rebels-tee.jpg', view_type: 'model', alt_text: '' }],
  color_galleries: [],
  variants: [
    { sku: '', color_name: 'Royal Navy', color_hex: '#09226C', size: '6-7Y', stock_qty: 10 },
    { sku: '', color_name: 'Royal Navy', color_hex: '#09226C', size: '8-9Y', stock_qty: 10 },
  ],
};

const EMPTY_CATEGORY = {
  id: null,
  name: '',
  slug: '',
  tagline: '',
  image_url: '/assets/categories/tshirts.jpg',
  banner_image_url: '',
  banner_images_json: JSON.stringify([{ url: '', enabled: true }]),
  bg_color: '#EAF1FB',
  link_url: '/shop',
  sort_order: 0,
  is_active: 1,
};

const EMPTY_COLLECTION = {
  id: null,
  name: '',
  slug: '',
  tagline: '',
  description: '',
  image_url: '/assets/collections/mini-rebels.jpg',
  banner_image_url: '/assets/banners/col-mini-rebels.jpg',
  bg_color: '#FFF4D6',
  accent_color: '#09226C',
  sort_order: 0,
  is_active: 1,
};

function OptionalShowcaseEditor({
  title,
  items,
  defaultImg,
  recommendedSize = SUGGESTED_MEDIA.GALLERY_CARD,
  targetDims = [1000, 1250],
  showBadgeField = false,
  categories,
  collections,
  products,
  onChangeItems,
  onUpload,
  onFrameFit,
  onPickMedia,
}) {
  const [expanded, setExpanded] = useState(false);

  const updateItem = (idx, patch) => {
    onChangeItems(items.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  };

  const addItem = () => {
    setExpanded(true);
    onChangeItems([
      ...items,
      {
        id: 'opt-' + Date.now(),
        title: showBadgeField ? 'New MOWS Look' : 'MOWS Explorer Snapshot',
        subtitle: showBadgeField ? 'Curated tee + bottom pairing' : 'Everyday MOWS style',
        badge: showBadgeField ? 'Featured Look' : '',
        image_url: defaultImg,
        bg_color: '#FFF4D6',
        link_url: categories[0]?.link_url || '/shop',
        offer_product_ids: [],
        banner_images_json: '[]',
      },
    ]);
  };

  return (
    <div className="rounded-2xl border border-[#09226C]/15 bg-white p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-lg text-[#09226C]">{title} ({items.length})</h3>
          <p className="text-[11px] text-[#09226C]/65">
            Link each card to a Category or specific Products. Optionally add 1–5 top carousel banners (if none uploaded, clicking goes straight to the linked Category / Products page).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={addItem}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#FEB50D] text-[#09226C] text-xs font-bold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add Card
          </button>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="px-3 py-1.5 rounded-full border border-[#09226C]/20 text-xs font-bold text-[#09226C] cursor-pointer"
          >
            {expanded ? 'Collapse Cards' : 'Configure Cards, Banners & Links'}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="space-y-4 pt-2 border-t border-[#09226C]/10">
          {items.map((item, idx) => (
            <div key={item.id || idx} className="rounded-2xl border border-[#09226C]/15 bg-[#FFF9EB]/65 p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-[#09226C] text-white text-[11px] font-bold">
                  Card {idx + 1}
                </span>
                {items.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onChangeItems(items.filter((_, i) => i !== idx))}
                    className="text-xs text-red-600 font-bold cursor-pointer"
                  >
                    Delete Card
                  </button>
                )}
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div className="min-w-0">
                  <label className="block text-xs font-bold mb-1">Card Title</label>
                  <input
                    value={item.title || ''}
                    onChange={(e) => updateItem(idx, { title: e.target.value })}
                    className="w-full rounded-xl border border-[#09226C]/20 px-3 py-1.5 text-xs bg-white"
                  />
                </div>
                <div className="min-w-0">
                  <label className="block text-xs font-bold mb-1">Subtitle / Caption</label>
                  <input
                    value={item.subtitle || ''}
                    onChange={(e) => updateItem(idx, { subtitle: e.target.value })}
                    className="w-full rounded-xl border border-[#09226C]/20 px-3 py-1.5 text-xs bg-white"
                  />
                </div>
                {showBadgeField && (
                  <div className="min-w-0">
                    <label className="block text-xs font-bold mb-1">Price / Outfit Badge</label>
                    <input
                      value={item.badge || ''}
                      onChange={(e) => updateItem(idx, { badge: e.target.value })}
                      placeholder="e.g. Tee ₹799 + Cargos ₹1,199"
                      className="w-full rounded-xl border border-[#09226C]/20 px-3 py-1.5 text-xs bg-white"
                    />
                  </div>
                )}

                <div className="sm:col-span-2 min-w-0">
                  <label className="block text-xs font-bold mb-1">
                    Card Photo <span className="font-normal text-[#09226C]/60">(Suggested: {recommendedSize})</span>
                  </label>
                  <div className="flex flex-wrap sm:flex-nowrap gap-2 items-center">
                    {item.image_url && (
                      <img src={item.image_url} alt={item.title} className="w-10 h-10 rounded-lg object-cover border border-[#09226C]/15 shrink-0" />
                    )}
                    <input
                      value={item.image_url || ''}
                      onChange={(e) => updateItem(idx, { image_url: e.target.value })}
                      className="flex-1 min-w-[140px] rounded-xl border border-[#09226C]/20 px-3 py-1.5 text-xs bg-white"
                    />
                    <label className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#FFF4D6] border border-[#FEB50D] text-xs font-bold cursor-pointer shrink-0">
                      <Upload className="w-3.5 h-3.5" /> Upload
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => onUpload(e.target.files?.[0], 'banners', (url) => updateItem(idx, { image_url: url }))}
                      />
                    </label>
                    {onPickMedia && (
                      <MediaPickButton
                        onClick={() =>
                          onPickMedia(
                            (url) => updateItem(idx, { image_url: url }),
                            'banners',
                            `${item.title || 'Card'} Photo`
                          )
                        }
                      />
                    )}
                    {onFrameFit && (
                      <FrameFitButton
                        onClick={() =>
                          onFrameFit({
                            src: item.image_url,
                            targetWidth: targetDims[0],
                            targetHeight: targetDims[1],
                            label: `${item.title || 'Card'} (${targetDims[0]}×${targetDims[1]})`,
                            folder: 'banners',
                            defaultBg: item.bg_color || '#FFFDF8',
                            onApply: (url) => updateItem(idx, { image_url: url }),
                          })
                        }
                      />
                    )}
                  </div>
                  <div className="mt-1">
                    <ImageFitStatus src={item.image_url} targetWidth={targetDims[0]} targetHeight={targetDims[1]} />
                  </div>
                </div>

                {showBadgeField && (
                  <div className="sm:col-span-2 lg:col-span-3">
                    <BackdropColorControl
                      label="Card BG Colour"
                      value={item.bg_color || '#EAF2FA'}
                      imageSrc={item.image_url}
                      onChange={(hex) => updateItem(idx, { bg_color: hex })}
                    />
                  </div>
                )}

                <div className="sm:col-span-2 lg:col-span-3">
                  <DynamicLinkField
                    label="Card Linked Category / Products URL"
                    value={item.link_url}
                    categories={categories}
                    collections={collections}
                    onChange={(val) => updateItem(idx, { link_url: val })}
                  />
                </div>

                <OfferProductsPicker
                  banner={{
                    title: item.title,
                    image: item.image_url,
                    primary_btn_link: item.link_url,
                    offer_product_ids: item.offer_product_ids || [],
                    offer_title: item.offer_title || item.title,
                  }}
                  products={products}
                  categories={categories}
                  onUpdateBanner={(patch) =>
                    updateItem(idx, {
                      ...(patch.primary_btn_link !== undefined ? { link_url: patch.primary_btn_link } : {}),
                      ...(patch.offer_product_ids !== undefined ? { offer_product_ids: patch.offer_product_ids } : {}),
                      ...(patch.offer_title !== undefined ? { offer_title: patch.offer_title } : {}),
                    })
                  }
                />
              </div>

              <BannerCarouselEditor
                label="Optional Top Banners (Leave empty to jump straight to Category / Products)"
                slidesJson={item.banner_images_json}
                fallbackSingle=""
                onChange={(nextJson) => updateItem(idx, { banner_images_json: nextJson })}
                onUpload={(file, cb) => onUpload(file, 'banners', cb)}
                onFrameFit={onFrameFit}
                onPickMedia={onPickMedia}
                categories={categories}
                collections={collections}
                products={products}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function AdminPage() {
  const { user, loginUser, refreshStorefront, catalogRules, subcategoryShowcase } = useStore();
  const [loginForm, setLoginForm] = useState({ email: '', password: '' });
  const [loginError, setLoginError] = useState('');
  const [resetMode, setResetMode] = useState(false);
  const [resetOtpSent, setResetOtpSent] = useState(false);
  const [resetForm, setResetForm] = useState({ email: '', otp: '', new_password: '' });

  const [tab, setTab] = useState('overview');
  const [dashboard, setDashboard] = useState(null);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [collections, setCollections] = useState([]);
  const [orders, setOrders] = useState([]);
  const [orderFilter, setOrderFilter] = useState('all');
  const [productSearch, setProductSearch] = useState('');
  const [productCategoryFilter, setProductCategoryFilter] = useState('all');
  const [productStatusFilter, setProductStatusFilter] = useState('all');
  const [settingsForm, setSettingsForm] = useState({});
  const [settingsDirty, setSettingsDirty] = useState(false);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [dirtyCategoryIds, setDirtyCategoryIds] = useState([]);
  const [banners, setBanners] = useState([]);
  const [midBanners, setMidBanners] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [engagement, setEngagement] = useState({ subscribers: [], messages: [] });
  const [adminReviews, setAdminReviews] = useState([]);
  const [adminReviewForm, setAdminReviewForm] = useState({
    product_id: '',
    user_name: '',
    user_email: '',
    rating: 5,
    title: '',
    comment: '',
    created_at: new Date().toISOString().slice(0, 10),
    verified_purchase: true,
    status: 'approved',
    images: [],
  });
  const [adminReviewImgUrlDraft, setAdminReviewImgUrlDraft] = useState('');
  const [adminReviewSaving, setAdminReviewSaving] = useState(false);
  const [campaignsData, setCampaignsData] = useState({ smtp_configured: false, campaigns: [] });
  const [campaignForm, setCampaignForm] = useState({
    campaign_type: 'offer',
    audience: 'all',
    subject: '',
    heading: '',
    message: '',
    coupon_code: '',
    cta_label: 'Shop Offer Now',
    cta_url: '/shop?on_sale=1',
  });
  const [campaignSending, setCampaignSending] = useState(false);
  const [mediaLibrary, setMediaLibrary] = useState([]);
  const [mediaModalOpen, setMediaModalOpen] = useState(false);
  const [mediaPickerTarget, setMediaPickerTarget] = useState(null);
  const [mediaFolderFilter, setMediaFolderFilter] = useState('all');
  const [mediaSearch, setMediaSearch] = useState('');
  const [mediaLoading, setMediaLoading] = useState(false);
  const [subImgPickerTarget, setSubImgPickerTarget] = useState(null);
  const [customSubInputMode, setCustomSubInputMode] = useState(false);
  const [newColorDraft, setNewColorDraft] = useState({ color_name: '', color_hex: '#09226C' });
  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [csvText, setCsvText] = useState('');
  const [csvReport, setCsvReport] = useState(null);
  const [frameFitter, setFrameFitter] = useState(null);
  const [catalogControlsOpen, setCatalogControlsOpen] = useState(false);
  const [newAgeDraft, setNewAgeDraft] = useState({ label: '', size: '' });
  const [newGenderDraft, setNewGenderDraft] = useState('');
  const [auditLogs, setAuditLogs] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [staffForm, setStaffForm] = useState({ name: '', email: '', password: '', role: 'staff' });
  const [couponForm, setCouponForm] = useState({
    code: '',
    discount_type: 'percent',
    discount_value: '10',
    min_order_amount: '999',
  });

  const [editingProduct, setEditingProduct] = useState(null);
  const [editingCategory, setEditingCategory] = useState(null);
  const [editingCollection, setEditingCollection] = useState(null);
  const [highlightCategoryId, setHighlightCategoryId] = useState(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [pwForm, setPwForm] = useState({
    current_password: '',
    new_email: '',
    new_password: '',
    confirm_password: '',
  });
  const [pwSaving, setPwSaving] = useState(false);

  const userRole = String(user?.role || '').toLowerCase();
  const isOwner = userRole === 'admin' || userRole === 'owner';
  const isAdmin = isOwner || userRole === 'staff';

  const loadAll = async () => {
    try {
      const [dash, prods, cats, cols, ords, sett, coups, custs, eng, revs, camps] = await Promise.all([
        apiRequest('/admin/dashboard'),
        apiRequest('/admin/products'),
        apiRequest('/admin/categories'),
        apiRequest('/admin/collections'),
        apiRequest('/admin/orders'),
        apiRequest('/admin/settings'),
        apiRequest('/admin/coupons'),
        apiRequest('/admin/customers'),
        apiRequest('/admin/engagement'),
        apiRequest('/admin/reviews').catch(() => []),
        apiRequest('/admin/campaigns').catch(() => ({ smtp_configured: false, campaigns: [] })),
      ]);
      setDashboard(dash);
      setProducts(prods || []);
      setCategories(cats || []);
      setCollections(cols || []);
      setOrders(ords || []);
      setSettingsForm(sett || {});
      setSettingsDirty(false);
      setCoupons(coups || []);
      setCustomers(custs || []);
      setEngagement(eng || { subscribers: [], messages: [] });
      setAdminReviews(revs || []);
      setCampaignsData(camps || { smtp_configured: false, campaigns: [] });
      if (isOwner) {
        Promise.all([
          apiRequest('/admin/audit-logs').catch(() => []),
          apiRequest('/admin/staff').catch(() => []),
        ]).then(([logs, staff]) => {
          setAuditLogs(logs || []);
          setStaffList(staff || []);
        });
      }

      let parsedBanners = [];
      let hasExplicitHeroJson = false;
      if (sett?.hero_banners_json) {
        try {
          const arr = JSON.parse(sett.hero_banners_json);
          if (Array.isArray(arr)) {
            parsedBanners = arr;
            hasExplicitHeroJson = true;
          }
        } catch {}
      }
      if (!hasExplicitHeroJson && parsedBanners.length === 0 && sett?.hero_image) {
        parsedBanners = [
          {
            id: 'main-hero',
            title: 'Main Brand Hero',
            enabled: true,
            mode: sett?.hero_mode || 'split',
            image: sett?.hero_image || '/assets/hero-mows-banner.jpg',
            bg_color: sett?.hero_bg_color || '#FDF7EB',
            bg_image: sett?.hero_bg_image || '',
            show_logo: sett?.hero_show_logo !== '0',
            headline_top: sett?.hero_headline_top || 'Little styles.',
            headline_accent: sett?.hero_headline_accent || 'Big personalities.',
            subtext: sett?.hero_subtext || 'Discover modern everyday fashion for little explorers.',
            primary_btn_text: sett?.hero_btn_text || 'Shop New Arrivals',
            primary_btn_link: sett?.hero_btn_link || '/new-arrivals',
            primary_btn_bg: sett?.hero_btn_bg || '#09226C',
            primary_btn_text_color: sett?.hero_btn_text_color || '#FFFFFF',
          },
        ];
      }
      setBanners(parsedBanners);

      let parsedMid = [];
      if (sett?.mid_banners_json) {
        try {
          const arr = JSON.parse(sett.mid_banners_json);
          if (Array.isArray(arr)) parsedMid = arr.slice(0, 12);
        } catch {}
      }
      setMidBanners(parsedMid);
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    if (isAdmin) loadAll();
  }, [isAdmin]);

  const handleAdminLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    try {
      const res = await apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify(loginForm),
      });
      if (res.user?.role !== 'admin') {
        setLoginError('This account does not have store admin permissions.');
        return;
      }
      loginUser(res.token, res.user);
    } catch (err) {
      setLoginError(err.message);
    }
  };

  const showToast = (msg) => {
    setNotice(msg);
    clearTimeout(window.__mowsAdminToastTimer);
    window.__mowsAdminToastTimer = setTimeout(() => setNotice(''), 5000);
  };

  const optimizeImageBeforeUpload = (file, folder) =>
    new Promise((resolve) => {
      if (!file || !file.type.startsWith('image/') || file.type === 'image/svg+xml') {
        resolve(file);
        return;
      }
      const maxW = folder === 'banners' ? 1920 : 1250;
      const maxH = folder === 'banners' ? 1350 : 1250;
      const img = new Image();
      const objUrl = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(objUrl);
        let { width, height } = img;
        // Keep original file completely untouched (zero quality loss) if it already fits resolution & size bounds
        if (width <= maxW && height <= maxH && file.size <= 1.8 * 1024 * 1024) {
          resolve(file);
          return;
        }
        const scale = Math.min(1, maxW / width, maxH / height);
        const targetW = Math.max(1, Math.round(width * scale));
        const targetH = Math.max(1, Math.round(height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(file);
          return;
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, targetW, targetH);

        // Preserve PNG only if the image contains actual transparent pixels; otherwise output compact high-quality WebP
        let hasAlpha = false;
        if (file.type === 'image/png') {
          try {
            const sample = ctx.getImageData(0, 0, Math.min(targetW, 200), Math.min(targetH, 200)).data;
            for (let i = 3; i < sample.length; i += 16) {
              if (sample[i] < 245) {
                hasAlpha = true;
                break;
              }
            }
          } catch {}
        }

        const outMime = hasAlpha ? 'image/png' : 'image/webp';
        const outExt = hasAlpha ? 'png' : 'webp';
        canvas.toBlob(
          (blob) => {
            if (!blob || (blob.size >= file.size && scale === 1)) {
              resolve(file);
              return;
            }
            const baseName = (file.name || 'image').replace(/\.[^.]+$/, '');
            resolve(new File([blob], `${baseName}.${outExt}`, { type: outMime }));
          },
          outMime,
          0.97
        );
      };
      img.onerror = () => {
        URL.revokeObjectURL(objUrl);
        resolve(file);
      };
      img.src = objUrl;
    });

  const handleUploadImage = async (file, folder, onUrl, skipOptimize = false) => {
    if (!file) return;
    try {
      const finalFile = skipOptimize ? file : await optimizeImageBeforeUpload(file, folder);
      const fd = new FormData();
      fd.append('image', finalFile);
      fd.append('folder', folder);
      const res = await apiRequest('/admin/upload', { method: 'POST', body: fd });
      onUrl(res.url);
      const kb = Math.round(finalFile.size / 1024);
      showToast(`${skipOptimize ? 'Framed & saved' : 'Uploaded'} (${kb} KB)`);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const payload = {
        ...editingProduct,
        variants: editingProduct.variants.map((v, i) => ({
          ...v,
          sku: v.sku || `${editingProduct.sku}-${i + 1}`,
        })),
      };
      if (editingProduct.id) {
        await apiRequest(`/admin/products/${editingProduct.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest('/admin/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      setEditingProduct(null);
      await loadAll();
      await refreshStorefront();
      showToast('Product saved!');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteProduct = async (id) => {
    if (!confirm('Delete this product?')) return;
    await apiRequest(`/admin/products/${id}`, { method: 'DELETE' });
    await loadAll();
    await refreshStorefront();
    showToast('Product deleted.');
  };

  const handleSaveCategory = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const isNew = !editingCategory.id;
      const autoLink =
        isNew && (!editingCategory.link_url || editingCategory.link_url === '/shop')
          ? `/shop?category=${encodeURIComponent(editingCategory.name)}`
          : editingCategory.link_url;
      const payload = { ...editingCategory, link_url: autoLink };

      let createdId = editingCategory.id;
      if (editingCategory.id) {
        await apiRequest(`/admin/categories/${editingCategory.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        const res = await apiRequest('/admin/categories', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        createdId = res?.id || null;
      }
      setEditingCategory(null);
      await loadAll();
      await refreshStorefront();
      if (isNew) {
        setHighlightCategoryId(createdId);
        setTab('settings');
        showToast('Category created! Configure its carousel banner images below.');
        setTimeout(() => {
          const el =
            (createdId && document.getElementById(`category-banner-${createdId}`)) ||
            document.getElementById('category-banners-section');
          el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 180);
      } else {
        showToast('Category saved!');
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteCategory = async (id) => {
    if (!confirm('Delete this category?')) return;
    await apiRequest(`/admin/categories/${id}`, { method: 'DELETE' });
    await loadAll();
    await refreshStorefront();
    showToast('Category deleted.');
  };

  const handleSaveCollection = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (editingCollection.id) {
        await apiRequest(`/admin/collections/${editingCollection.id}`, {
          method: 'PUT',
          body: JSON.stringify(editingCollection),
        });
      } else {
        await apiRequest('/admin/collections', {
          method: 'POST',
          body: JSON.stringify(editingCollection),
        });
      }
      setEditingCollection(null);
      await loadAll();
      await refreshStorefront();
      showToast('Collection saved!');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteCollection = async (id) => {
    if (!confirm('Delete this style collection?')) return;
    await apiRequest(`/admin/collections/${id}`, { method: 'DELETE' });
    await loadAll();
    await refreshStorefront();
    showToast('Collection deleted.');
  };

  const handleUpdateOrder = async (orderId, patch) => {
    await apiRequest(`/admin/orders/${orderId}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    await loadAll();
    showToast('Order updated.');
  };

  const handleSaveSettings = async (e) => {
    e?.preventDefault();
    setSettingsSaving(true);
    setError('');
    try {
      const first = banners[0] || {};
      const payload = {
        ...settingsForm,
        hero_banners_json: JSON.stringify(banners.slice(0, 20)),
        mid_banners_json: JSON.stringify(midBanners.slice(0, 12)),
        hero_mode: first.mode || 'split',
        hero_image: first.desktop_image || first.image || '/assets/hero-mows-banner.jpg',
        hero_bg_color: first.bg_color || '#FDF7EB',
        hero_bg_image: first.bg_image || '',
        hero_show_logo: first.show_logo !== false ? '1' : '0',
        hero_headline_top: first.headline_top || 'Little styles.',
        hero_headline_accent: first.headline_accent || 'Big personalities.',
        hero_subtext: first.subtext || '',
        hero_btn_text: first.primary_btn_text || 'Shop New Arrivals',
        hero_btn_link: first.primary_btn_link || '/new-arrivals',
        hero_btn_bg: first.primary_btn_bg || '#09226C',
        hero_btn_text_color: first.primary_btn_text_color || '#FFFFFF',
        hero_secondary_btn_text: '',
        hero_secondary_btn_link: '',
      };
      await apiRequest('/admin/settings', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });

      if (dirtyCategoryIds.length > 0) {
        const dirtyCats = categories.filter((c) => dirtyCategoryIds.includes(c.id));
        await Promise.all(
          dirtyCats.map((cat) =>
            apiRequest(`/admin/categories/${cat.id}`, {
              method: 'PUT',
              body: JSON.stringify(cat),
            })
          )
        );
        setDirtyCategoryIds([]);
      }

      setSettingsDirty(false);
      await Promise.all([refreshStorefront(), loadAll()]);
      showToast('All store settings & banners saved!');
    } catch (err) {
      setError(err.message || 'Could not save store settings & banners.');
    } finally {
      setSettingsSaving(false);
    }
  };

  const updateBanner = (idx, patch) => {
    setSettingsDirty(true);
    setBanners((prev) => prev.map((b, i) => (i === idx ? { ...b, ...patch } : b)));
  };

  const addBanner = () => {
    const activeCount = banners.filter((b) => b.enabled !== false).length;
    if (activeCount >= 10) {
      setError('Maximum 10 active home hero slides allowed. Mark an old slide hidden first.');
      return;
    }
    setSettingsDirty(true);
    setBanners((prev) => [
      ...prev,
      {
        id: 'banner-' + Date.now(),
        title: `Hero Slide ${prev.length + 1}`,
        enabled: true,
        mode: 'full_banner',
        fit_mode: 'contain',
        image: '/assets/theme/mega-sale-banner.png',
        desktop_image: '/assets/theme/mega-sale-banner.png',
        mobile_image: '',
        alt_text: '',
        focal_point: 'center',
        start_at: '',
        end_at: '',
        bg_color: '#FDF7EB',
        bg_image: '',
        show_logo: true,
        headline_top: 'Year-End Sale!',
        headline_accent: 'Up to 50% Off.',
        subtext: 'Limited time offers on MOWS streetwear.',
        primary_btn_text: 'Shop Sale Now',
        primary_btn_link: '',
        primary_btn_bg: '#09226C',
        primary_btn_text_color: '#FFFFFF',
      },
    ]);
  };

  const updateMidBanner = (idx, patch) => {
    setSettingsDirty(true);
    setMidBanners((prev) => prev.map((b, i) => (i === idx ? { ...b, ...patch } : b)));
  };

  const addMidBanner = () => {
    const activeCount = midBanners.filter((b) => b.enabled !== false).length;
    if (activeCount >= 5) {
      setError('Maximum 5 active middle carousel banners allowed. Mark an old slide hidden first.');
      return;
    }
    setSettingsDirty(true);
    setMidBanners((prev) => [
      ...prev,
      {
        id: 'mid-' + Date.now(),
        title: `Mid Promo Slide ${prev.length + 1}`,
        enabled: true,
        fit_mode: 'contain',
        image: '/assets/theme/mega-sale-banner.png',
        desktop_image: '/assets/theme/mega-sale-banner.png',
        mobile_image: '',
        alt_text: '',
        focal_point: 'center',
        start_at: '',
        end_at: '',
        primary_btn_link: '',
        offer_product_ids: [],
        offer_title: 'Special MOWS Picks',
      },
    ]);
  };

  const loadMediaItems = async (folder = 'all', q = '') => {
    setMediaLoading(true);
    try {
      const qs = new URLSearchParams();
      if (folder && folder !== 'all') qs.set('folder', folder);
      if (q && q.trim()) qs.set('q', q.trim());
      const items = await apiRequest(`/admin/media${qs.toString() ? `?${qs.toString()}` : ''}`);
      setMediaLibrary(items || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setMediaLoading(false);
    }
  };

  const openMediaLibrary = async () => {
    setMediaPickerTarget(null);
    setMediaFolderFilter('all');
    setMediaSearch('');
    setMediaModalOpen(true);
    await loadMediaItems('all', '');
  };

  const openMediaPicker = async (onSelect, folder = 'all', label = 'Select Image') => {
    setMediaPickerTarget({ onSelect, folder, label });
    setMediaFolderFilter(folder || 'all');
    setMediaSearch('');
    setMediaModalOpen(true);
    await loadMediaItems(folder || 'all', '');
  };

  const handleDuplicateProduct = (p) => {
    const clone = {
      ...p,
      id: null,
      sku: `${p.sku}-COPY`,
      slug: '',
      name: `${p.name} (Copy)`,
      variants: (p.variants || []).map((v, i) => ({ ...v, id: null, sku: `${p.sku}-COPY-${i + 1}` })),
    };
    setEditingProduct(clone);
  };

  const handleExportProductsCsv = async () => {
    try {
      const data = await apiRequest('/admin/products/export');
      const blob = new Blob([data.csv || ''], { type: 'text/csv;charset=utf-8;' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `mows-products-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      showToast(`Exported ${data.count || 0} products to CSV!`);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDownloadCsvTemplate = () => {
    const header =
      'sku,name,category,collection_slug,mrp,price,status,age_range,is_new_arrival,is_best_seller,is_featured,variant_sizes,variant_stocks,variant_prices,colours,short_description,description,fabric_composition,care_instructions,main_image,hover_image,detail_image';
    const sample =
      'MWOS-099,MWOS Sample Cotton Tee,T-Shirts,mini-rebels,999,799,active,4-16 years,1,0,1,4-8Y|9-12Y|13-16Y,4|3|3,799|899|999,Royal Navy,Soft breathable everyday tee,Comfortable Korean-inspired fit for boys aged 4-16,100% Cotton 220 GSM,Machine wash cold,/assets/products/mini-rebels-tee.jpg,/assets/categories/tshirts.jpg,/assets/quality/fabric-stories.jpg';
    const blob = new Blob([`${header}\n${sample}`], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'mows-products-import-template.csv';
    a.click();
  };

  const handleImportProductsCsv = async (e) => {
    e.preventDefault();
    try {
      const res = await apiRequest('/admin/products/import', {
        method: 'POST',
        body: JSON.stringify({ csv: csvText }),
      });
      setCsvReport(res);
      await loadAll();
      await refreshStorefront();
      showToast(`CSV Import complete: ${res.created} created, ${res.updated} updated.`);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAddCoupon = async (e) => {
    e.preventDefault();
    await apiRequest('/admin/coupons', {
      method: 'POST',
      body: JSON.stringify(couponForm),
    });
    setCouponForm({ code: '', discount_type: 'percent', discount_value: '10', min_order_amount: '999' });
    await loadAll();
    showToast('Coupon saved.');
  };

  const exportSubscribersCsv = () => {
    const csv = ['Email,Subscribed At', ...engagement.subscribers.map((s) => `${s.email},${s.created_at}`)].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'mows-style-club-subscribers.csv';
    a.click();
  };

  if (!isAdmin) {
    return (
      <div className="max-w-md mx-auto px-4 py-14">
        <div className="bg-white rounded-3xl border border-[#09226C]/10 p-8 space-y-4 shadow-xs">
          <div className="flex items-center gap-2">
            <Lock className="w-5 h-5 text-[#FEB50D]" />
            <h1 className="font-display text-3xl text-[#09226C]">MOWS Store Admin</h1>
          </div>

          {!resetMode ? (
            <form onSubmit={handleAdminLogin} className="space-y-4">
              <p className="text-xs text-[#09226C]/70">
                Sign in with your Owner or Staff credentials to manage products, categories, orders &amp; banners.
              </p>
              <div>
                <label className="block text-xs font-bold mb-1">Admin Email</label>
                <input
                  required
                  type="email"
                  value={loginForm.email}
                  onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })}
                  placeholder="Enter admin email"
                  className="w-full rounded-xl border border-[#09226C]/20 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Password</label>
                <input
                  required
                  type="password"
                  value={loginForm.password}
                  onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                  placeholder="Enter password"
                  className="w-full rounded-xl border border-[#09226C]/20 px-3.5 py-2.5 text-sm"
                />
              </div>
              {loginError && <p className="text-xs text-red-600">{loginError}</p>}
              <button
                type="submit"
                className="w-full py-3 rounded-full bg-[#09226C] text-white font-bold text-sm cursor-pointer"
              >
                Sign In to Admin
              </button>
              <button
                type="button"
                onClick={() => {
                  setResetMode(true);
                  setLoginError('');
                }}
                className="w-full text-center text-xs font-bold text-[#09226C] underline cursor-pointer"
              >
                Forgot Admin Password? Reset via Email OTP
              </button>
            </form>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-[#09226C]/70">
                Enter your registered admin email to receive a 6-digit password reset OTP.
              </p>
              <input
                type="email"
                placeholder="Admin Email"
                value={resetForm.email}
                onChange={(e) => setResetForm({ ...resetForm, email: e.target.value })}
                className="w-full rounded-xl border border-[#09226C]/20 px-3.5 py-2.5 text-sm"
              />
              {!resetOtpSent ? (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      setLoginError('');
                      await apiRequest('/auth/forgot-password', {
                        method: 'POST',
                        body: JSON.stringify({ email: resetForm.email }),
                      });
                      setResetOtpSent(true);
                    } catch (err) {
                      setLoginError(err.message);
                    }
                  }}
                  className="w-full py-2.5 rounded-full bg-[#FEB50D] text-[#09226C] font-bold text-xs cursor-pointer"
                >
                  Send Reset OTP
                </button>
              ) : (
                <>
                  <input
                    placeholder="6-Digit OTP"
                    value={resetForm.otp}
                    onChange={(e) => setResetForm({ ...resetForm, otp: e.target.value })}
                    className="w-full rounded-xl border border-[#09226C]/20 px-3.5 py-2.5 text-sm"
                  />
                  <input
                    type="password"
                    placeholder="New Password (min 8 chars)"
                    value={resetForm.new_password}
                    onChange={(e) => setResetForm({ ...resetForm, new_password: e.target.value })}
                    className="w-full rounded-xl border border-[#09226C]/20 px-3.5 py-2.5 text-sm"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        setLoginError('');
                        await apiRequest('/auth/reset-password', {
                          method: 'POST',
                          body: JSON.stringify(resetForm),
                        });
                        setResetMode(false);
                        setResetOtpSent(false);
                        setLoginForm({ email: resetForm.email, password: '' });
                      } catch (err) {
                        setLoginError(err.message);
                      }
                    }}
                    className="w-full py-2.5 rounded-full bg-[#09226C] text-white font-bold text-xs cursor-pointer"
                  >
                    Reset Password &amp; Sign In
                  </button>
                </>
              )}
              {loginError && <p className="text-xs text-red-600">{loginError}</p>}
              <button
                type="button"
                onClick={() => {
                  setResetMode(false);
                  setResetOtpSent(false);
                  setLoginError('');
                }}
                className="w-full text-center text-xs text-[#09226C]/70 underline cursor-pointer"
              >
                ← Back to Sign In
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  const filteredOrders = orderFilter === 'all' ? orders : orders.filter((o) => o.order_status === orderFilter);
  const filteredProducts = products.filter((p) => {
    const q = productSearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      (p.name || '').toLowerCase().includes(q) ||
      (p.sku || '').toLowerCase().includes(q) ||
      (p.category || '').toLowerCase().includes(q);
    const matchesCat =
      productCategoryFilter === 'all' ||
      (p.category || '').toLowerCase() === productCategoryFilter.toLowerCase();
    const matchesStatus = productStatusFilter === 'all' || p.status === productStatusFilter;
    return matchesSearch && matchesCat && matchesStatus;
  });

  const handleExportOrdersCsv = () => {
    const rows = [
      ['Order Number', 'Customer Name', 'Email', 'Phone', 'City', 'Total (INR)', 'Payment Method', 'Payment Status', 'Order Status', 'Date'],
      ...filteredOrders.map((o) => [
        o.order_number,
        o.customer_name,
        o.customer_email,
        o.customer_phone,
        o.city,
        o.total_amount,
        o.payment_method,
        o.payment_status,
        o.order_status,
        o.created_at,
      ]),
    ];
    const csv = rows
      .map((r) => r.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mows-orders-${orderFilter}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-3xl sm:text-4xl text-[#09226C]">MOWS Store Admin</h1>
            <span className="px-2.5 py-0.5 rounded-full bg-[#FFF4D6] border border-[#FEB50D] text-[10px] font-extrabold uppercase text-[#09226C]">
              {isOwner ? 'Owner Full Access' : 'Staff Access'}
            </span>
          </div>
          <p className="text-xs text-[#09226C]/70">
            Manage products, categories, style collections, orders, banners &amp; media cleanly.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={openMediaLibrary}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-[#09226C]/20 text-xs font-bold text-[#09226C] hover:border-[#09226C] cursor-pointer"
          >
            Media Library
          </button>
          {notice && (
            <span className="px-4 py-2 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
              {notice}
            </span>
          )}
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>
      )}

      {(notice || error) &&
        createPortal(
          <div className="fixed bottom-20 right-4 z-[1060] max-w-sm pointer-events-auto">
            {notice && (
              <div className="px-4 py-3 rounded-2xl bg-emerald-600 text-white text-xs sm:text-sm font-extrabold shadow-2xl border-2 border-white flex items-center gap-2">
                <span>✓ {notice}</span>
              </div>
            )}
            {error && (
              <div className="mt-1.5 px-4 py-3 rounded-2xl bg-red-600 text-white text-xs sm:text-sm font-extrabold shadow-2xl border-2 border-white flex items-center gap-2">
                <span>⚠ {error}</span>
              </div>
            )}
          </div>,
          document.body
        )}

      {/* Admin Tabs (Role-Gated: Owner sees all; Staff sees catalog/orders/collections only) */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'overview', label: 'Overview', icon: BarChart3, ownerOnly: false },
          { id: 'products', label: 'Products & Stock', icon: ShoppingBag, ownerOnly: false },
          { id: 'categories', label: 'Categories', icon: FolderKanban, ownerOnly: false },
          { id: 'collections', label: 'Collections (Styles)', icon: Layers, ownerOnly: false },
          { id: 'orders', label: 'Orders', icon: Package, ownerOnly: false },
          { id: 'settings', label: 'Banners, Theme & Security', icon: Settings, ownerOnly: true },
          { id: 'coupons', label: 'Coupons', icon: Tag, ownerOnly: true },
          { id: 'engagement', label: 'Customers & Inbox', icon: Users, ownerOnly: true },
        ]
          .filter((t) => !t.ownerOnly || isOwner)
          .map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold transition cursor-pointer ${
              tab === id ? 'bg-[#09226C] text-white' : 'bg-white border border-[#09226C]/15 text-[#09226C] hover:border-[#09226C]'
            }`}
          >
            <Icon className="w-3.5 h-3.5" /> {label}
          </button>
        ))}
      </div>

      {/* 1. Overview */}
      {tab === 'overview' && dashboard && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
            {[
              ['Total Revenue', formatINR(dashboard.stats.total_revenue)],
              ['Total Orders', dashboard.stats.total_orders],
              ['Pending Fulfilment', dashboard.stats.pending_orders ?? 0],
              ['Delivered Orders', dashboard.stats.delivered_orders ?? 0],
              ['Cancelled Orders', dashboard.stats.cancelled_orders ?? 0],
              ['Active Products', dashboard.stats.active_products],
              ['Draft Products', dashboard.stats.draft_products],
              ['Customers', dashboard.stats.customers ?? customers.length],
              ['Style Club', dashboard.stats.subscribers],
              ['Unread Inbox', dashboard.stats.unread_messages],
            ].map(([label, val]) => (
              <div key={label} className="bg-white rounded-2xl p-4 border border-[#09226C]/10 min-w-0">
                <p className="text-xs text-[#09226C]/65 truncate">{label}</p>
                <p className="font-display text-2xl sm:text-3xl text-[#09226C] mt-1 break-words">{val}</p>
              </div>
            ))}
          </div>

          <div className="grid lg:grid-cols-3 gap-6">
            <div className="bg-white rounded-3xl border border-[#09226C]/10 p-6">
              <div className="flex items-center justify-between gap-2 mb-4">
                <h2 className="font-display text-2xl text-[#09226C]">Recent Orders</h2>
                <button
                  type="button"
                  onClick={handleExportOrdersCsv}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#FFF4D6] border border-[#FEB50D] text-[11px] font-bold text-[#09226C] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> CSV
                </button>
              </div>
              {dashboard.recent_orders.length === 0 ? (
                <p className="text-sm text-[#09226C]/65">No orders placed yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="text-xs uppercase text-[#09226C]/60 border-b border-[#09226C]/10">
                      <tr>
                        <th className="py-2 pr-4">Order #</th>
                        <th className="py-2 pr-4">Customer</th>
                        <th className="py-2 pr-4">Total</th>
                        <th className="py-2 pr-4">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#09226C]/10">
                      {dashboard.recent_orders.map((o) => (
                        <tr key={o.id}>
                          <td className="py-2.5 pr-4 font-bold">{o.order_number}</td>
                          <td className="py-2.5 pr-4">{o.customer_name}</td>
                          <td className="py-2.5 pr-4">{formatINR(o.total_amount)}</td>
                          <td className="py-2.5 pr-4 uppercase text-xs font-bold">{o.order_status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="bg-white rounded-3xl border border-[#09226C]/10 p-6">
              <div className="flex items-center gap-2 mb-4">
                <AlertTriangle className="w-5 h-5 text-[#FEB50D]" />
                <h2 className="font-display text-2xl text-[#09226C]">Low Stock Alerts (≤ 5 qty)</h2>
              </div>
              {!dashboard.low_stock?.length ? (
                <p className="text-sm text-emerald-700 font-medium">All product variants are well stocked!</p>
              ) : (
                <div className="space-y-2 text-xs">
                  {dashboard.low_stock.map((v) => (
                    <div key={v.id} className="flex justify-between items-center p-2.5 rounded-xl bg-[#FFF9EB]">
                      <span className="font-semibold">
                        {v.product_name} ({v.color_name}, {v.size})
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-red-100 text-red-700 font-bold">
                        {v.stock_qty} left
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-3xl border border-[#09226C]/10 p-6">
              <h2 className="font-display text-2xl text-[#09226C] mb-4">Category Performance</h2>
              {!dashboard.category_breakdown?.length ? (
                <p className="text-sm text-[#09226C]/65">No active category data yet.</p>
              ) : (
                <div className="space-y-2.5 text-xs">
                  {dashboard.category_breakdown.map((row) => (
                    <div key={row.category} className="flex items-center justify-between p-2.5 rounded-xl bg-[#FFF9EB]/80 border border-[#09226C]/10">
                      <span className="font-bold text-[#09226C]">{row.category || 'Uncategorized'}</span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#09226C] text-white font-bold">
                        {row.product_count} active
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 2. Products */}
      {tab === 'products' && (() => {
        const imgFreq = new Map();
        products.forEach((pr) => {
          (pr.images || []).forEach((im) => {
            const u = (im?.image_url || '').trim();
            if (u) imgFreq.set(u, (imgFreq.get(u) || 0) + 1);
          });
        });
        return (
        <div className="space-y-4">
          <div className="flex flex-wrap justify-between items-center gap-3">
            <h2 className="font-display text-2xl text-[#09226C]">
              Catalogue ({filteredProducts.length} of {products.length})
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportProductsCsv}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-[#09226C]/20 text-[#09226C] font-bold text-xs cursor-pointer hover:border-[#09226C]"
              >
                <Download className="w-3.5 h-3.5" /> Export CSV
              </button>
              <button
                type="button"
                onClick={handleDownloadCsvTemplate}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-[#09226C]/20 text-[#09226C] font-bold text-xs cursor-pointer hover:border-[#09226C]"
              >
                Sample CSV
              </button>
              <button
                type="button"
                onClick={() => {
                  setCsvReport(null);
                  setCsvModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#09226C] text-white font-bold text-xs cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" /> Import CSV
              </button>
              <button
                type="button"
                onClick={() => setCatalogControlsOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#EAF2FA] border border-[#09226C]/20 text-[#09226C] font-bold text-xs cursor-pointer hover:bg-[#FEB50D]"
              >
                <Layers className="w-3.5 h-3.5" /> Age &amp; Gender Controls
              </button>
              <button
                type="button"
                onClick={() => {
                  setCustomSubInputMode(false);
                  setNewColorDraft({ color_name: '', color_hex: '#09226C' });
                  setEditingProduct({ ...EMPTY_PRODUCT });
                }}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#FEB50D] text-[#09226C] font-bold text-xs cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Add Product
              </button>
            </div>
          </div>

          {catalogControlsOpen && (() => {
            const ageList = parseAgeCategories(settingsForm.age_categories_json);
            const genderList = parseGenderOptions(settingsForm.gender_options_json);
            const liveSizeStock = new Map();
            const liveGenderCount = new Map();
            products.forEach((pr) => {
              if (pr.status !== 'active') return;
              let prAvail = 0;
              (pr.variants || []).forEach((vr) => {
                if (vr.is_blocked) return;
                const q = Math.max(0, Number(vr.stock_qty || 0));
                prAvail += q;
                const k = String(vr.size || '').replace(/\s+/g, '').toUpperCase();
                if (k) liveSizeStock.set(k, (liveSizeStock.get(k) || 0) + q);
              });
              const gk = String(pr.gender || 'Boys').trim().toLowerCase() || 'boys';
              if (prAvail > 0) liveGenderCount.set(gk, (liveGenderCount.get(gk) || 0) + 1);
            });
            const updateAges = (next) =>
              setSettingsForm((prev) => ({ ...prev, age_categories_json: JSON.stringify(next) }));
            const updateGenders = (next) =>
              setSettingsForm((prev) => ({ ...prev, gender_options_json: JSON.stringify(next) }));

            const saveCatalogControls = async () => {
              try {
                await apiRequest('/admin/settings', {
                  method: 'PUT',
                  body: JSON.stringify({
                    age_categories_json: JSON.stringify(ageList),
                    gender_options_json: JSON.stringify(genderList),
                    auto_block_empty_ages: settingsForm.auto_block_empty_ages === '1' ? '1' : '0',
                  }),
                });
                await refreshStorefront();
                await loadAll();
                showToast('Age categories & gender rules saved!');
              } catch (err) {
                setError(err.message);
              }
            };

            return (
              <div className="bg-white rounded-3xl border border-[#09226C]/15 p-4 sm:p-5 space-y-4 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#09226C]/10 pb-3">
                  <div>
                    <h3 className="font-display text-xl text-[#09226C]">
                      Age Categories &amp; Gender Access Controls
                    </h3>
                    <p className="text-[11px] text-[#09226C]/65">
                      Add toddler or kids ages (e.g. 1-2Y, 2-3Y, 3-4Y, 4-5Y), block any age when out of stock, and enable Boys / Girls / Unisex options.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="inline-flex items-center gap-2 text-xs font-bold text-[#09226C] bg-[#FFF9EB] px-3 py-1.5 rounded-full border border-[#FEB50D]/60 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settingsForm.auto_block_empty_ages === '1'}
                        onChange={(e) =>
                          setSettingsForm((prev) => ({
                            ...prev,
                            auto_block_empty_ages: e.target.checked ? '1' : '0',
                          }))
                        }
                        className="accent-[#09226C]"
                      />
                      Auto-block ages with 0 stock
                    </label>
                    <button
                      type="button"
                      onClick={saveCatalogControls}
                      className="px-4 py-1.5 rounded-full bg-[#09226C] text-white text-xs font-bold hover:bg-[#FEB50D] hover:text-[#09226C] cursor-pointer"
                    >
                      Save Age &amp; Gender Controls
                    </button>
                  </div>
                </div>

                <div className="grid lg:grid-cols-12 gap-4">
                  {/* Age Categories Column */}
                  <div className="lg:col-span-7 space-y-2.5">
                    <p className="text-xs font-extrabold uppercase tracking-wider text-[#09226C]">
                      Age Categories ({ageList.filter((a) => a.enabled !== false).length}/{ageList.length} Active)
                    </p>
                    <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                      {ageList.map((ag, idx) => {
                        const szArr = Array.isArray(ag.sizes) && ag.sizes.length ? ag.sizes : [ag.size || ag.id];
                        const stockCount = szArr.reduce(
                          (sum, s) => sum + (liveSizeStock.get(String(s).replace(/\s+/g, '').toUpperCase()) || 0),
                          0
                        );
                        const isBlocked = ag.enabled === false || (settingsForm.auto_block_empty_ages === '1' && stockCount <= 0);
                        return (
                          <div
                            key={`${ag.id}-${idx}`}
                            className={`flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs ${
                              isBlocked ? 'bg-red-50/60 border-red-200' : 'bg-[#FFFDF8] border-[#09226C]/12'
                            }`}
                          >
                            <div className="min-w-0">
                              <span className="font-bold text-[#09226C]">{ag.label}</span>
                              <span className="ml-2 text-[11px] font-mono text-[#09226C]/65">
                                [{szArr.join(', ')}]
                              </span>
                              <span
                                className={`ml-2 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  stockCount > 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                {stockCount} in stock
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  updateAges(
                                    ageList.map((item, i) => (i === idx ? { ...item, enabled: !(item.enabled !== false) } : item))
                                  )
                                }
                                className={`px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer ${
                                  ag.enabled !== false
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-red-600 text-white'
                                }`}
                              >
                                {ag.enabled !== false ? 'Active' : 'Blocked'}
                              </button>
                              <button
                                type="button"
                                onClick={() => updateAges(ageList.filter((_, i) => i !== idx))}
                                className="text-[11px] text-red-600 font-bold px-1.5 cursor-pointer"
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap sm:flex-nowrap gap-2 pt-1">
                      <input
                        value={newAgeDraft.label}
                        onChange={(e) => setNewAgeDraft({ ...newAgeDraft, label: e.target.value })}
                        placeholder="Label (e.g. 1–2 Years or 4–5 Years)"
                        className="flex-1 min-w-[140px] rounded-xl border border-[#09226C]/20 px-2.5 py-1.5 text-xs"
                      />
                      <input
                        value={newAgeDraft.size}
                        onChange={(e) => setNewAgeDraft({ ...newAgeDraft, size: e.target.value })}
                        placeholder="Size tag (e.g. 1-2Y or 4-5Y)"
                        className="w-40 rounded-xl border border-[#09226C]/20 px-2.5 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const lbl = newAgeDraft.label.trim();
                          const sz = newAgeDraft.size.trim().toUpperCase();
                          if (!lbl || !sz) return;
                          const id = sz.toLowerCase().replace(/[^a-z0-9]+/g, '-');
                          updateAges([...ageList, { id, label: lbl, size: sz, sizes: [sz], enabled: true }]);
                          setNewAgeDraft({ label: '', size: '' });
                        }}
                        className="px-3 py-1.5 rounded-xl bg-[#FEB50D] text-[#09226C] text-xs font-bold cursor-pointer shrink-0"
                      >
                        + Add Age
                      </button>
                    </div>
                  </div>

                  {/* Gender Options Column */}
                  <div className="lg:col-span-5 space-y-2.5">
                    <p className="text-xs font-extrabold uppercase tracking-wider text-[#09226C]">
                      Gender Categories ({genderList.filter((g) => g.enabled !== false).length}/{genderList.length} Active)
                    </p>
                    <div className="space-y-1.5">
                      {genderList.map((g, idx) => {
                        const prodCount = liveGenderCount.get(String(g.label || g.id).toLowerCase()) || 0;
                        return (
                          <div
                            key={`${g.id}-${idx}`}
                            className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs ${
                              g.enabled === false ? 'bg-red-50/60 border-red-200' : 'bg-[#FFFDF8] border-[#09226C]/12'
                            }`}
                          >
                            <div>
                              <span className="font-bold text-[#09226C]">{g.label}</span>
                              <span className="ml-2 px-2 py-0.5 rounded-full bg-[#FFF9EB] text-[#09226C] text-[10px] font-bold">
                                {prodCount} products
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  updateGenders(
                                    genderList.map((item, i) => (i === idx ? { ...item, enabled: !(item.enabled !== false) } : item))
                                  )
                                }
                                className={`px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer ${
                                  g.enabled !== false ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'
                                }`}
                              >
                                {g.enabled !== false ? 'Active' : 'Blocked'}
                              </button>
                              {genderList.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => updateGenders(genderList.filter((_, i) => i !== idx))}
                                  className="text-[11px] text-red-600 font-bold px-1.5 cursor-pointer"
                                >
                                  Delete
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex gap-2 pt-1">
                      <input
                        value={newGenderDraft}
                        onChange={(e) => setNewGenderDraft(e.target.value)}
                        placeholder="Add gender (e.g. Infants, Toddlers)"
                        className="flex-1 rounded-xl border border-[#09226C]/20 px-2.5 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const lbl = newGenderDraft.trim();
                          if (!lbl) return;
                          const id = lbl.toLowerCase().replace(/[^a-z0-9]+/g, '-');
                          updateGenders([...genderList, { id, label: lbl, enabled: true }]);
                          setNewGenderDraft('');
                        }}
                        className="px-3 py-1.5 rounded-xl bg-[#FEB50D] text-[#09226C] text-xs font-bold cursor-pointer shrink-0"
                      >
                        + Add Gender
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          <div className="bg-white rounded-2xl border border-[#09226C]/10 p-3 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              value={productSearch}
              onChange={(e) => setProductSearch(e.target.value)}
              placeholder="Search by SKU, Product Name or Category..."
              className="rounded-xl border border-[#09226C]/20 px-3 py-2 text-xs bg-[#FFFDF8]"
            />
            <select
              value={productCategoryFilter}
              onChange={(e) => setProductCategoryFilter(e.target.value)}
              className="rounded-xl border border-[#09226C]/20 px-3 py-2 text-xs bg-white"
            >
              <option value="all">All Categories</option>
              {[...new Set(products.map((p) => p.category).filter(Boolean))].map((catName) => (
                <option key={catName} value={catName}>{catName}</option>
              ))}
            </select>
            <select
              value={productStatusFilter}
              onChange={(e) => setProductStatusFilter(e.target.value)}
              className="rounded-xl border border-[#09226C]/20 px-3 py-2 text-xs bg-white"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active (Visible)</option>
              <option value="draft">Draft (Hidden)</option>
            </select>
          </div>

          <div className="bg-white rounded-3xl border border-[#09226C]/10 overflow-x-auto">
            <table className="w-full min-w-[780px] text-sm text-left">
              <thead className="bg-[#FFF9EB] text-xs uppercase text-[#09226C]/70">
                <tr>
                  <th className="p-3.5">SKU</th>
                  <th className="p-3.5">Product</th>
                  <th className="p-3.5">Collection</th>
                  <th className="p-3.5">Category</th>
                  <th className="p-3.5">Price</th>
                  <th className="p-3.5">Stock</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#09226C]/10">
                {filteredProducts.map((p) => {
                  const hasDupImg = (p.images || []).some((im) => (imgFreq.get((im?.image_url || '').trim()) || 0) > 1);
                  return (
                  <tr key={p.id}>
                    <td className="p-3.5 font-mono text-xs">{p.sku}</td>
                    <td className="p-3.5 font-semibold">
                      <div>{p.name}</div>
                      {hasDupImg && (
                        <span className="inline-block mt-0.5 px-2 py-0.2 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                          ⚠ Duplicate image across products
                        </span>
                      )}
                    </td>
                    <td className="p-3.5 text-xs">{p.collection_name}</td>
                    <td className="p-3.5 text-xs">
                      <div>{p.category}</div>
                      <span className="inline-block mt-0.5 px-2 py-0.2 rounded-full bg-[#EAF2FA] text-[#09226C] text-[10px] font-bold">
                        {p.gender || 'Boys'}
                      </span>
                    </td>
                    <td className="p-3.5 font-bold">{formatINR(p.price)}</td>
                    <td className="p-3.5">{p.total_stock}</td>
                    <td className="p-3.5 uppercase text-xs font-bold">{p.status}</td>
                    <td className="p-3.5 flex gap-1.5 items-center">
                      <button
                        type="button"
                        onClick={() => {
                          setCustomSubInputMode(false);
                          setNewColorDraft({ color_name: '', color_hex: '#09226C' });
                          const pParent = inferAdminParentCategory(p);
                          const pSub = p.subcategory || p.category || '';
                          const existingGalleries = Array.isArray(p.color_galleries) ? p.color_galleries : [];
                          const seenCols = new Map();
                          existingGalleries.forEach((cg) => {
                            if (cg?.color_name) {
                              seenCols.set(cg.color_name.toLowerCase(), {
                                color_name: cg.color_name,
                                color_hex: cg.color_hex || '#09226C',
                                images: Array.isArray(cg.images) ? cg.images : [],
                              });
                            }
                          });
                          (p.variants || []).forEach((vr) => {
                            const cn = String(vr.color_name || '').trim();
                            if (cn && !seenCols.has(cn.toLowerCase())) {
                              seenCols.set(cn.toLowerCase(), {
                                color_name: cn,
                                color_hex: vr.color_hex || '#09226C',
                                images: [],
                              });
                            }
                          });
                          setEditingProduct({
                            ...p,
                            parent_category: pParent,
                            subcategory: pSub,
                            color_galleries: Array.from(seenCols.values()),
                          });
                        }}
                        className="px-3 py-1 rounded-full bg-[#09226C] text-white text-xs font-semibold cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDuplicateProduct(p)}
                        className="px-2.5 py-1 rounded-full border border-[#09226C]/25 text-[#09226C] text-xs font-semibold cursor-pointer hover:bg-[#FFF9EB]"
                      >
                        Copy
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteProduct(p.id)}
                        className="p-1.5 rounded-full text-red-600 hover:bg-red-50 cursor-pointer"
                        aria-label="Delete product"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
        );
      })()}

      {/* Product Modal (Portal renders cleanly above sticky Navbar) */}
      {editingProduct &&
        createPortal(
          <div className="fixed inset-0 z-[999] bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-6">
            <form
              onSubmit={handleSaveProduct}
              className="bg-white rounded-3xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl border border-[#09226C]/15"
            >
              <div className="px-5 sm:px-7 py-4 border-b border-[#09226C]/10 flex items-center justify-between shrink-0 bg-white">
                <h2 className="font-display text-2xl text-[#09226C]">
                  {editingProduct.id ? 'Edit Product' : 'New Product'}
                </h2>
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  aria-label="Close modal"
                  className="p-1.5 rounded-full hover:bg-[#FFF9EB] text-[#09226C] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-5 sm:px-7 py-5 space-y-4 min-h-0">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="min-w-0">
                    <label className="block text-xs font-bold mb-1">SKU *</label>
                    <input
                      required
                      value={editingProduct.sku}
                      onChange={(e) => setEditingProduct({ ...editingProduct, sku: e.target.value })}
                      placeholder="e.g. MOWS-TEE-09"
                      className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2 min-w-0">
                    <label className="block text-xs font-bold mb-1">Product Name *</label>
                    <input
                      required
                      value={editingProduct.name}
                      onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                      placeholder="e.g. MOWS Urban Crest Tee"
                      className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  <div className="min-w-0">
                    <label className="block text-xs font-bold mb-1">Collection (Vibe)</label>
                    <select
                      value={editingProduct.collection_id || ''}
                      onChange={(e) => setEditingProduct({ ...editingProduct, collection_id: Number(e.target.value) })}
                      className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-sm bg-white"
                    >
                      {collections.map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="min-w-0">
                    <label className="block text-xs font-bold mb-1">Parent Category *</label>
                    <select
                      required
                      value={editingProduct.parent_category || inferAdminParentCategory(editingProduct)}
                      onChange={(e) => {
                        const nextParent = e.target.value;
                        const subList = SUBCATEGORY_OPTIONS_BY_PARENT[nextParent] || [];
                        const firstSub = subList[0] || nextParent;
                        setCustomSubInputMode(false);
                        setEditingProduct({
                          ...editingProduct,
                          parent_category: nextParent,
                          subcategory: firstSub,
                          category: firstSub,
                        });
                      }}
                      className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-sm bg-white font-semibold"
                    >
                      {Array.from(
                        new Set([
                          ...PARENT_CATEGORY_OPTIONS,
                          ...categories.map((c) => c.name).filter(Boolean),
                        ])
                      ).map((pName) => (
                        <option key={pName} value={pName}>{pName}</option>
                      ))}
                    </select>
                  </div>
                  <div className="min-w-0">
                    <label className="block text-xs font-bold mb-1">Subcategory *</label>
                    {(() => {
                      const activeParent = editingProduct.parent_category || inferAdminParentCategory(editingProduct);
                      const baseSubs = SUBCATEGORY_OPTIONS_BY_PARENT[activeParent] || [activeParent];
                      const prodSubs = products
                        .filter((pr) => inferAdminParentCategory(pr) === activeParent)
                        .map((pr) => pr.subcategory || pr.category)
                        .filter(Boolean);
                      const curSub = editingProduct.subcategory || editingProduct.category || '';
                      const subOptions = Array.from(new Set([...baseSubs, ...prodSubs, ...(curSub ? [curSub] : [])]));
                      return customSubInputMode ? (
                        <div className="flex gap-1.5">
                          <input
                            required
                            value={curSub}
                            onChange={(e) =>
                              setEditingProduct({
                                ...editingProduct,
                                subcategory: e.target.value,
                                category: e.target.value,
                              })
                            }
                            placeholder="New Subcategory"
                            className="flex-1 min-w-0 rounded-xl border border-[#09226C]/20 px-3 py-2 text-sm bg-white"
                          />
                          <button
                            type="button"
                            onClick={() => setCustomSubInputMode(false)}
                            className="px-2 rounded-xl border border-[#09226C]/20 text-[11px] font-bold bg-[#FFF9EB]"
                          >
                            List
                          </button>
                        </div>
                      ) : (
                        <select
                          required
                          value={curSub}
                          onChange={(e) => {
                            if (e.target.value === '__CUSTOM__') {
                              setCustomSubInputMode(true);
                              setEditingProduct({ ...editingProduct, subcategory: '', category: '' });
                            } else {
                              setEditingProduct({
                                ...editingProduct,
                                subcategory: e.target.value,
                                category: e.target.value,
                              });
                            }
                          }}
                          className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-sm bg-white"
                        >
                          {subOptions.map((subName) => (
                            <option key={subName} value={subName}>{subName}</option>
                          ))}
                          <option value="__CUSTOM__">+ Custom Subcategory...</option>
                        </select>
                      );
                    })()}
                  </div>
                  <div className="min-w-0">
                    <label className="block text-xs font-bold mb-1">Selling Price (₹) *</label>
                    <input
                      required
                      type="number"
                      value={editingProduct.price}
                      onChange={(e) => setEditingProduct({ ...editingProduct, price: e.target.value })}
                      className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="min-w-0">
                    <label className="block text-xs font-bold mb-1">
                      Original / MRP (₹)
                      {Number(editingProduct.compare_at_price) > Number(editingProduct.price) && (
                        <span className="ml-1.5 px-2 py-0.5 rounded-full bg-[#09226C] text-white text-[10px]">
                          -{Math.round(((Number(editingProduct.compare_at_price) - Number(editingProduct.price)) / Number(editingProduct.compare_at_price)) * 100)}% OFF
                        </span>
                      )}
                    </label>
                    <input
                      type="number"
                      value={editingProduct.compare_at_price || ''}
                      onChange={(e) => setEditingProduct({ ...editingProduct, compare_at_price: e.target.value })}
                      className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-xs font-bold">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!!editingProduct.is_new_arrival}
                      onChange={(e) => setEditingProduct({ ...editingProduct, is_new_arrival: e.target.checked })}
                      className="accent-[#09226C]"
                    />
                    New Arrival
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!!editingProduct.is_featured}
                      onChange={(e) => setEditingProduct({ ...editingProduct, is_featured: e.target.checked })}
                      className="accent-[#09226C]"
                    />
                    Featured Style
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!!editingProduct.is_best_seller}
                      onChange={(e) => setEditingProduct({ ...editingProduct, is_best_seller: e.target.checked })}
                      className="accent-[#09226C]"
                    />
                    Best Seller
                  </label>
                  <select
                    value={editingProduct.status}
                    onChange={(e) => setEditingProduct({ ...editingProduct, status: e.target.value })}
                    className="rounded-lg border border-[#09226C]/20 px-2.5 py-1 bg-white"
                  >
                    <option value="active">Active (Visible)</option>
                    <option value="draft">Draft (Hidden)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">Short Card Tagline</label>
                  <input
                    value={editingProduct.short_description || ''}
                    onChange={(e) => setEditingProduct({ ...editingProduct, short_description: e.target.value })}
                    placeholder="e.g. Oversized drop-shoulder Korean streetwear tee"
                    className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">Description</label>
                  <textarea
                    rows={3}
                    value={editingProduct.description || ''}
                    onChange={(e) => setEditingProduct({ ...editingProduct, description: e.target.value })}
                    placeholder="Soft cotton jersey, Korean oversized drop-shoulder fit..."
                    className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="min-w-0">
                    <label className="block text-xs font-bold mb-1">Fabric Composition</label>
                    <input
                      value={editingProduct.fabric_composition || ''}
                      onChange={(e) => setEditingProduct({ ...editingProduct, fabric_composition: e.target.value })}
                      className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-xs"
                    />
                  </div>
                  <div className="min-w-0">
                    <label className="block text-xs font-bold mb-1">GSM</label>
                    <input
                      value={editingProduct.gsm || ''}
                      onChange={(e) => setEditingProduct({ ...editingProduct, gsm: e.target.value })}
                      className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-xs"
                    />
                  </div>
                  <div className="min-w-0">
                    <label className="block text-xs font-bold mb-1">Fit Type</label>
                    <input
                      value={editingProduct.fit_type || ''}
                      onChange={(e) => setEditingProduct({ ...editingProduct, fit_type: e.target.value })}
                      className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-xs"
                    />
                  </div>
                  <div className="min-w-0">
                    <label className="block text-xs font-bold mb-1">Neck Style</label>
                    <input
                      value={editingProduct.neck_style || ''}
                      onChange={(e) => setEditingProduct({ ...editingProduct, neck_style: e.target.value })}
                      placeholder="e.g. Ribbed Crew Neck"
                      className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-xs"
                    />
                  </div>
                  <div className="min-w-0">
                    <label className="block text-xs font-bold mb-1">Sleeve Type</label>
                    <input
                      value={editingProduct.sleeve_type || ''}
                      onChange={(e) => setEditingProduct({ ...editingProduct, sleeve_type: e.target.value })}
                      placeholder="e.g. Drop Shoulder Half Sleeve"
                      className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-xs"
                    />
                  </div>
                  <div className="min-w-0">
                    <label className="block text-xs font-bold mb-1">Print Technique</label>
                    <input
                      value={editingProduct.print_technique || ''}
                      onChange={(e) => setEditingProduct({ ...editingProduct, print_technique: e.target.value })}
                      placeholder="e.g. High-Density Screen Print"
                      className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-xs"
                    />
                  </div>
                  <div className="min-w-0">
                    <label className="block text-xs font-bold mb-1">Age Range Label</label>
                    <input
                      value={editingProduct.age_range || ''}
                      onChange={(e) => setEditingProduct({ ...editingProduct, age_range: e.target.value })}
                      placeholder="1–16 Years"
                      className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-xs"
                    />
                  </div>
                  <div className="min-w-0">
                    <label className="block text-xs font-bold mb-1">Gender Category</label>
                    <select
                      value={editingProduct.gender || 'Boys'}
                      onChange={(e) => setEditingProduct({ ...editingProduct, gender: e.target.value })}
                      className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-xs bg-white"
                    >
                      {Array.from(
                        new Set([
                          'Boys',
                          'Girls',
                          'Unisex',
                          ...(parseGenderOptions(settingsForm.gender_options_json) || []).map((g) => g.label),
                          editingProduct.gender || 'Boys',
                        ])
                      ).map((gLabel) => (
                        <option key={gLabel} value={gLabel}>{gLabel}</option>
                      ))}
                    </select>
                  </div>
                  <div className="min-w-0">
                    <label className="block text-xs font-bold mb-1">Weight (grams)</label>
                    <input
                      type="number"
                      value={editingProduct.weight_grams || ''}
                      onChange={(e) => setEditingProduct({ ...editingProduct, weight_grams: Number(e.target.value) || 0 })}
                      placeholder="220"
                      className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-xs"
                    />
                  </div>
                  <div className="min-w-0">
                    <label className="block text-xs font-bold mb-1">Care Instructions</label>
                    <input
                      value={editingProduct.care_instructions || ''}
                      onChange={(e) => setEditingProduct({ ...editingProduct, care_instructions: e.target.value })}
                      placeholder="Machine wash cold inside out"
                      className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-xs"
                    />
                  </div>
                </div>

                {/* Multi-Image Gallery (Unlimited — no photo count cap) */}
                <div className="space-y-2.5 pt-2 border-t border-[#09226C]/10">
                  <div className="flex flex-wrap justify-between items-center gap-2">
                    <div>
                      <span className="text-xs font-bold uppercase block">
                        Product Photos ({(editingProduct.images || []).length} added · No Limit)
                      </span>
                      <span className="text-[11px] text-[#09226C]/60">Suggested: {SUGGESTED_MEDIA.PRODUCT_PHOTO} · Add as many photos as needed</span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setEditingProduct({
                          ...editingProduct,
                          images: [
                            ...(editingProduct.images || []),
                            { image_url: '', view_type: 'detail', alt_text: editingProduct.name },
                          ],
                        })
                      }
                      className="px-3 py-1 rounded-full bg-[#FEB50D] text-[#09226C] text-xs font-bold cursor-pointer"
                    >
                      + Add Photo
                    </button>
                  </div>
                  {(editingProduct.images || []).map((img, idx) => (
                    <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center p-2 rounded-xl bg-[#FFF9EB]/50 border border-[#09226C]/10">
                      <div className="sm:col-span-3 flex items-center gap-1.5">
                        {img.image_url && (
                          <img src={img.image_url} alt="" className="w-9 h-10 rounded-lg object-cover border border-[#09226C]/15 shrink-0 bg-white" />
                        )}
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 ${
                          idx === 0 ? 'bg-[#09226C] text-white' : idx === 1 ? 'bg-[#FEB50D] text-[#09226C]' : 'bg-white border border-[#09226C]/20 text-[#09226C]'
                        }`}>
                          {idx === 0 ? '1st: Main' : idx === 1 ? '2nd: Hover' : `#${idx + 1}`}
                        </span>
                        <select
                          value={img.view_type || (idx === 0 ? 'model' : idx === 1 ? 'front' : 'detail')}
                          onChange={(e) => {
                            const next = [...editingProduct.images];
                            next[idx] = { ...img, view_type: e.target.value };
                            setEditingProduct({ ...editingProduct, images: next });
                          }}
                          className="flex-1 min-w-0 rounded-lg border border-[#09226C]/20 px-1.5 py-1.5 text-xs bg-white"
                        >
                          {['model', 'front', 'detail', 'back', 'side', 'lifestyle'].map((vt) => (
                            <option key={vt} value={vt}>{vt}</option>
                          ))}
                        </select>
                      </div>
                      <div className="sm:col-span-4 min-w-0 space-y-1">
                        <input
                          placeholder="Image URL"
                          value={img.image_url || ''}
                          onChange={(e) => {
                            const next = [...editingProduct.images];
                            next[idx] = { ...img, image_url: e.target.value };
                            setEditingProduct({ ...editingProduct, images: next });
                          }}
                          className="w-full rounded-lg border border-[#09226C]/20 px-2.5 py-1.5 text-xs bg-white"
                        />
                        {img.image_url && (
                          <ImageFitStatus src={img.image_url} targetWidth={1000} targetHeight={1250} />
                        )}
                      </div>
                      <div className="sm:col-span-5 flex flex-wrap items-center justify-between sm:justify-end gap-1">
                        {idx > 0 && (
                          <>
                            <button
                              type="button"
                              title="Set as Main (#1) photo"
                              onClick={() => {
                                const next = [...editingProduct.images];
                                const [picked] = next.splice(idx, 1);
                                next.unshift(picked);
                                setEditingProduct({ ...editingProduct, images: next });
                              }}
                              className="px-2 py-1 rounded-lg border border-[#09226C]/20 text-[10px] font-bold bg-white hover:bg-[#FFF4D6] cursor-pointer"
                            >
                              Main
                            </button>
                            <button
                              type="button"
                              title="Move image earlier"
                              onClick={() => {
                                const next = [...editingProduct.images];
                                [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                                setEditingProduct({ ...editingProduct, images: next });
                              }}
                              className="px-2 py-1 rounded-lg border border-[#09226C]/20 text-xs font-bold bg-white cursor-pointer"
                            >
                              ↑
                            </button>
                          </>
                        )}
                        {idx < editingProduct.images.length - 1 && (
                          <button
                            type="button"
                            title="Move image later"
                            onClick={() => {
                              const next = [...editingProduct.images];
                              [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                              setEditingProduct({ ...editingProduct, images: next });
                            }}
                            className="px-2 py-1 rounded-lg border border-[#09226C]/20 text-xs font-bold bg-white cursor-pointer"
                          >
                            ↓
                          </button>
                        )}
                        <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FFF4D6] border border-[#FEB50D] text-xs font-bold cursor-pointer">
                          <Upload className="w-3.5 h-3.5" /> Upload
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) =>
                              handleUploadImage(e.target.files?.[0], 'products', (url) => {
                                const next = [...editingProduct.images];
                                next[idx] = { ...img, image_url: url };
                                setEditingProduct({ ...editingProduct, images: next });
                              })
                            }
                          />
                        </label>
                        <MediaPickButton
                          onClick={() =>
                            openMediaPicker(
                              (url) => {
                                const next = [...editingProduct.images];
                                next[idx] = { ...img, image_url: url };
                                setEditingProduct({ ...editingProduct, images: next });
                              },
                              'products',
                              `Product Photo #${idx + 1}`
                            )
                          }
                        />
                        {editingProduct.images.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setEditingProduct({
                                ...editingProduct,
                                images: editingProduct.images.filter((_, i) => i !== idx),
                              })
                            }
                            className="text-xs text-red-600 font-bold cursor-pointer ml-1"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Colour Groups, Swatches & Per-Colour Photo Galleries (Unlimited) */}
                <div className="space-y-3 pt-2 border-t border-[#09226C]/10">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-xs font-bold uppercase block">
                        Colour Groups, Swatches &amp; Per-Colour Galleries ({(editingProduct.color_galleries || []).length})
                      </span>
                      <span className="text-[11px] text-[#09226C]/60">
                        Add unlimited colours with swatches and dedicated photo galleries (automatically switches gallery when shopper picks a colour).
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <input
                        value={newColorDraft.color_name}
                        onChange={(e) => setNewColorDraft((d) => ({ ...d, color_name: e.target.value }))}
                        placeholder="Colour name (e.g. Sage Green)"
                        className="rounded-xl border border-[#09226C]/20 px-2.5 py-1.5 text-xs bg-white w-44"
                      />
                      <input
                        type="color"
                        value={newColorDraft.color_hex}
                        onChange={(e) => setNewColorDraft((d) => ({ ...d, color_hex: e.target.value }))}
                        className="w-8 h-8 rounded-lg border border-[#09226C]/20 cursor-pointer"
                        title="Colour Swatch"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const cName = newColorDraft.color_name.trim();
                          if (!cName) {
                            setError('Please enter a colour name first (e.g. Olive Green).');
                            return;
                          }
                          const cHex = newColorDraft.color_hex || '#09226C';
                          const curGalleries = editingProduct.color_galleries || [];
                          const exists = curGalleries.some((g) => g.color_name.toLowerCase() === cName.toLowerCase());
                          const nextGalleries = exists
                            ? curGalleries
                            : [...curGalleries, { color_name: cName, color_hex: cHex, images: [] }];
                          const curVars = editingProduct.variants || [];
                          const hasVar = curVars.some((v) => String(v.color_name || '').toLowerCase() === cName.toLowerCase());
                          const defaultSz = curVars[0]?.size || '6-7Y';
                          const nextVars = hasVar
                            ? curVars
                            : [...curVars, { sku: '', color_name: cName, color_hex: cHex, size: defaultSz, stock_qty: 10, is_blocked: false, price_override: '' }];
                          setEditingProduct({
                            ...editingProduct,
                            color_galleries: nextGalleries,
                            variants: nextVars,
                          });
                          setNewColorDraft({ color_name: '', color_hex: '#09226C' });
                        }}
                        className="px-3 py-1.5 rounded-full bg-[#09226C] text-white text-xs font-bold hover:bg-[#FEB50D] hover:text-[#09226C] cursor-pointer"
                      >
                        + Add Colour
                      </button>
                    </div>
                  </div>

                  {(editingProduct.color_galleries || []).map((cg, cgIdx) => {
                    const cgImgs = Array.isArray(cg.images) ? cg.images : [];
                    const updateColorGroup = (patch) => {
                      const prevName = cg.color_name;
                      const nextGalleries = (editingProduct.color_galleries || []).map((item, i) =>
                        i === cgIdx ? { ...item, ...patch } : item
                      );
                      let nextVars = editingProduct.variants || [];
                      if (patch.color_name !== undefined || patch.color_hex !== undefined) {
                        nextVars = nextVars.map((v) =>
                          String(v.color_name || '').toLowerCase() === String(prevName || '').toLowerCase()
                            ? {
                                ...v,
                                color_name: patch.color_name !== undefined ? patch.color_name : v.color_name,
                                color_hex: patch.color_hex !== undefined ? patch.color_hex : v.color_hex,
                              }
                            : v
                        );
                      }
                      setEditingProduct({ ...editingProduct, color_galleries: nextGalleries, variants: nextVars });
                    };
                    return (
                      <div key={cgIdx} className="rounded-2xl border border-[#09226C]/15 bg-[#FFFDF8] p-3 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="w-5 h-5 rounded-full border border-black/20 shrink-0" style={{ backgroundColor: cg.color_hex || '#09226C' }} />
                            <input
                              value={cg.color_name}
                              onChange={(e) => updateColorGroup({ color_name: e.target.value })}
                              placeholder="Colour Name"
                              className="rounded-lg border border-[#09226C]/20 px-2.5 py-1 text-xs font-bold bg-white w-40"
                            />
                            <input
                              type="color"
                              value={cg.color_hex || '#09226C'}
                              onChange={(e) => updateColorGroup({ color_hex: e.target.value })}
                              className="w-7 h-7 rounded border border-[#09226C]/20 cursor-pointer"
                            />
                            <span className="text-[11px] text-[#09226C]/60 font-semibold">
                              {cgImgs.length} photo{cgImgs.length === 1 ? '' : 's'}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                updateColorGroup({
                                  images: [...cgImgs, { image_url: '', view_type: 'model', alt_text: `${editingProduct.name} (${cg.color_name})` }],
                                })
                              }
                              className="px-2.5 py-1 rounded-full bg-[#FEB50D] text-[#09226C] text-[11px] font-bold cursor-pointer"
                            >
                              + Add Colour Photo
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setEditingProduct({
                                  ...editingProduct,
                                  color_galleries: (editingProduct.color_galleries || []).filter((_, i) => i !== cgIdx),
                                })
                              }
                              className="text-[11px] text-red-600 font-bold cursor-pointer"
                            >
                              Remove Group
                            </button>
                          </div>
                        </div>

                        {cgImgs.map((cImg, ciIdx) => (
                          <div key={ciIdx} className="flex flex-wrap items-center gap-1.5 p-2 rounded-xl bg-white border border-[#09226C]/10 text-xs">
                            {cImg.image_url && (
                              <img src={cImg.image_url} alt="" className="w-8 h-9 rounded-lg object-cover border border-[#09226C]/15 shrink-0" />
                            )}
                            <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${ciIdx === 0 ? 'bg-[#09226C] text-white' : 'bg-[#FFF9EB] text-[#09226C]'}`}>
                              {ciIdx === 0 ? 'Main' : `#${ciIdx + 1}`}
                            </span>
                            <input
                              value={cImg.image_url || ''}
                              placeholder="Colour image URL"
                              onChange={(e) => {
                                const next = cgImgs.map((x, j) => (j === ciIdx ? { ...x, image_url: e.target.value } : x));
                                updateColorGroup({ images: next });
                              }}
                              className="flex-1 min-w-36 rounded-lg border border-[#09226C]/15 px-2 py-1 text-xs"
                            />
                            {ciIdx > 0 && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const next = [...cgImgs];
                                    const [m] = next.splice(ciIdx, 1);
                                    next.unshift(m);
                                    updateColorGroup({ images: next });
                                  }}
                                  className="px-1.5 py-0.5 rounded border border-[#09226C]/20 text-[10px] font-bold cursor-pointer"
                                >
                                  Main
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const next = [...cgImgs];
                                    [next[ciIdx - 1], next[ciIdx]] = [next[ciIdx], next[ciIdx - 1]];
                                    updateColorGroup({ images: next });
                                  }}
                                  className="px-1.5 py-0.5 rounded border border-[#09226C]/20 font-bold cursor-pointer"
                                >
                                  ↑
                                </button>
                              </>
                            )}
                            {ciIdx < cgImgs.length - 1 && (
                              <button
                                type="button"
                                onClick={() => {
                                  const next = [...cgImgs];
                                  [next[ciIdx + 1], next[ciIdx]] = [next[ciIdx], next[ciIdx + 1]];
                                  updateColorGroup({ images: next });
                                }}
                                className="px-1.5 py-0.5 rounded border border-[#09226C]/20 font-bold cursor-pointer"
                              >
                                ↓
                              </button>
                            )}
                            <label className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#FFF4D6] border border-[#FEB50D] text-[11px] font-bold cursor-pointer">
                              <Upload className="w-3 h-3" /> Upload
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) =>
                                  handleUploadImage(e.target.files?.[0], 'colors', (url) => {
                                    const next = cgImgs.map((x, j) => (j === ciIdx ? { ...x, image_url: url } : x));
                                    updateColorGroup({ images: next });
                                  })
                                }
                              />
                            </label>
                            <MediaPickButton
                              onClick={() =>
                                openMediaPicker(
                                  (url) => {
                                    const next = cgImgs.map((x, j) => (j === ciIdx ? { ...x, image_url: url } : x));
                                    updateColorGroup({ images: next });
                                  },
                                  'colors',
                                  `${cg.color_name} Photo #${ciIdx + 1}`
                                )
                              }
                            />
                            <button
                              type="button"
                              onClick={() => updateColorGroup({ images: cgImgs.filter((_, j) => j !== ciIdx) })}
                              className="text-red-600 font-bold text-[11px] cursor-pointer px-1"
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </div>

                {/* Variants */}
                <div className="space-y-2.5 pt-2 border-t border-[#09226C]/10">
                  <div className="flex flex-wrap justify-between items-center gap-2">
                    <span className="text-xs font-bold uppercase">Size/Age Variants, Stock, Block &amp; Variant Price (₹)</span>
                    <button
                      type="button"
                      onClick={() =>
                        setEditingProduct({
                          ...editingProduct,
                          variants: [
                            ...(editingProduct.variants || []),
                            { sku: '', color_name: 'Royal Navy', color_hex: '#09226C', size: '10-11Y', stock_qty: 10, is_blocked: false, price_override: '' },
                          ],
                        })
                      }
                      className="text-xs font-bold text-[#09226C] underline cursor-pointer"
                    >
                      + Add Variant
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="font-bold text-[#09226C]/70 mr-1">Quick Add Age:</span>
                    {Array.from(
                      new Set([
                        '1-2Y',
                        '2-3Y',
                        '3-4Y',
                        '4-5Y',
                        '6-7Y',
                        '8-9Y',
                        '10-11Y',
                        '12-13Y',
                        '13-16Y',
                        ...(catalogRules?.age_categories || parseAgeCategories(settingsForm.age_categories_json)).map((a) => a.size).filter(Boolean),
                      ])
                    ).map((quickSz) => (
                      <button
                        key={quickSz}
                        type="button"
                        onClick={() => {
                          const firstCol = editingProduct.variants?.[0] || { color_name: 'Royal Navy', color_hex: '#09226C' };
                          setEditingProduct({
                            ...editingProduct,
                            variants: [
                              ...(editingProduct.variants || []),
                              {
                                sku: '',
                                color_name: firstCol.color_name || 'Royal Navy',
                                color_hex: firstCol.color_hex || '#09226C',
                                size: quickSz,
                                stock_qty: 10,
                                is_blocked: false,
                                price_override: '',
                              },
                            ],
                          });
                        }}
                        className="px-2 py-0.5 rounded-full bg-[#FFF4D6] hover:bg-[#FEB50D] text-[#09226C] border border-[#09226C]/15 font-bold cursor-pointer"
                      >
                        + {quickSz}
                      </button>
                    ))}
                  </div>
                  {(editingProduct.variants || []).map((v, idx) => (
                    <div
                      key={idx}
                      className={`grid grid-cols-2 sm:grid-cols-12 gap-2 items-center p-2.5 rounded-xl border ${
                        v.is_blocked ? 'bg-red-50/70 border-red-200' : 'bg-[#FFF9EB]/60 border-[#09226C]/10'
                      }`}
                    >
                      <input
                        placeholder="Colour (e.g. Royal Navy)"
                        value={v.color_name}
                        onChange={(e) => {
                          const next = [...editingProduct.variants];
                          next[idx] = { ...v, color_name: e.target.value };
                          setEditingProduct({ ...editingProduct, variants: next });
                        }}
                        className="col-span-2 sm:col-span-3 min-w-0 rounded-lg border border-[#09226C]/20 px-2.5 py-1.5 text-xs bg-white"
                      />
                      <input
                        type="color"
                        value={v.color_hex}
                        onChange={(e) => {
                          const next = [...editingProduct.variants];
                          next[idx] = { ...v, color_hex: e.target.value };
                          setEditingProduct({ ...editingProduct, variants: next });
                        }}
                        className="sm:col-span-1 h-8 w-full rounded-lg border border-[#09226C]/20 cursor-pointer"
                      />
                      <input
                        placeholder="Age/Size (e.g. 1-2Y)"
                        value={v.size}
                        onChange={(e) => {
                          const next = [...editingProduct.variants];
                          next[idx] = { ...v, size: e.target.value };
                          setEditingProduct({ ...editingProduct, variants: next });
                        }}
                        className="sm:col-span-2 min-w-0 rounded-lg border border-[#09226C]/20 px-2.5 py-1.5 text-xs bg-white"
                      />
                      <input
                        type="number"
                        placeholder="Price ₹"
                        title="Optional age/size specific price override (INR)"
                        value={v.price_override ?? ''}
                        onChange={(e) => {
                          const next = [...editingProduct.variants];
                          next[idx] = { ...v, price_override: e.target.value === '' ? null : Number(e.target.value) };
                          setEditingProduct({ ...editingProduct, variants: next });
                        }}
                        className="sm:col-span-2 min-w-0 rounded-lg border border-[#09226C]/20 px-2 py-1.5 text-xs bg-white"
                      />
                      <input
                        type="number"
                        placeholder="Stock"
                        value={v.stock_qty}
                        onChange={(e) => {
                          const next = [...editingProduct.variants];
                          next[idx] = { ...v, stock_qty: Number(e.target.value) };
                          setEditingProduct({ ...editingProduct, variants: next });
                        }}
                        className="sm:col-span-1 min-w-0 rounded-lg border border-[#09226C]/20 px-2 py-1.5 text-xs bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const next = [...editingProduct.variants];
                          next[idx] = { ...v, is_blocked: !v.is_blocked };
                          setEditingProduct({ ...editingProduct, variants: next });
                        }}
                        className={`sm:col-span-2 px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                          v.is_blocked
                            ? 'bg-red-600 text-white'
                            : Number(v.stock_qty) <= 0
                            ? 'bg-amber-100 text-amber-800 border border-amber-300'
                            : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                        }`}
                      >
                        {v.is_blocked ? 'Blocked' : Number(v.stock_qty) <= 0 ? '0 Stock' : 'Active'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const next = editingProduct.variants.filter((_, i) => i !== idx);
                          setEditingProduct({ ...editingProduct, variants: next });
                        }}
                        className="sm:col-span-1 text-xs text-red-600 font-bold text-right sm:text-center cursor-pointer"
                      >
                        Del
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="px-5 sm:px-7 py-4 border-t border-[#09226C]/10 flex justify-end gap-3 shrink-0 bg-[#FFF9EB]/60">
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="px-5 py-2.5 rounded-full border border-[#09226C]/25 bg-white text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-full bg-[#FEB50D] text-[#09226C] text-xs font-bold cursor-pointer"
                >
                  Save Product
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}

      {/* 3. Categories Tab (New!) */}
      {tab === 'categories' && (
        <div className="space-y-4">
          <div className="flex flex-wrap justify-between items-center gap-3">
            <div>
              <h2 className="font-display text-2xl text-[#09226C]">Shop Categories ({categories.length})</h2>
              <p className="text-xs text-[#09226C]/70">
                Add new clothing categories with custom photos, card colours, and dynamic destination links. Card hover cycles through available products in that category.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setEditingCategory({ ...EMPTY_CATEGORY, sort_order: categories.length + 1 })}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#FEB50D] text-[#09226C] font-bold text-xs cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Add New Category
            </button>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {categories.map((cat) => (
              <div
                key={cat.id}
                className="rounded-3xl border border-[#09226C]/10 p-4 space-y-3 bg-white shadow-2xs"
              >
                <div
                  className="aspect-[4/3] rounded-2xl overflow-hidden p-2 flex items-center justify-center"
                  style={{ backgroundColor: cat.bg_color || '#EAF1FB' }}
                >
                  <img
                    src={cat.image_url || '/assets/categories/tshirts.jpg'}
                    alt={cat.name}
                    className="w-full h-full object-cover object-top rounded-xl"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-xl text-[#09226C]">{cat.name}</h3>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${cat.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-200 text-gray-600'}`}>
                      {cat.is_active ? 'Active' : 'Hidden'}
                    </span>
                  </div>
                  <p className="text-xs text-[#09226C]/70">{cat.tagline}</p>
                  <p className="text-[11px] font-mono text-[#09226C]/60 mt-1 truncate">{cat.link_url}</p>
                </div>
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setEditingCategory({ ...cat })}
                    className="flex-1 py-1.5 rounded-full bg-[#09226C] text-white text-xs font-bold cursor-pointer"
                  >
                    Edit &amp; Banners
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteCategory(cat.id)}
                    className="px-3 py-1.5 rounded-full text-red-600 border border-red-200 text-xs font-bold cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Category Modal */}
      {editingCategory &&
        createPortal(
          <div className="fixed inset-0 z-[999] bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-6">
            <form
              onSubmit={handleSaveCategory}
              className="bg-white rounded-3xl max-w-2xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl border border-[#09226C]/15"
            >
              <div className="px-5 sm:px-7 py-4 border-b border-[#09226C]/10 flex items-center justify-between shrink-0 bg-white">
                <h2 className="font-display text-2xl text-[#09226C]">
                  {editingCategory.id ? 'Edit Category' : 'Add New Category'}
                </h2>
                <button
                  type="button"
                  onClick={() => setEditingCategory(null)}
                  aria-label="Close modal"
                  className="p-1.5 rounded-full hover:bg-[#FFF9EB] text-[#09226C] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto px-5 sm:px-7 py-5 space-y-4 min-h-0">
                <div>
                  <label className="block text-xs font-bold mb-1">Category Name *</label>
                  <input
                    required
                    value={editingCategory.name}
                    onChange={(e) => setEditingCategory({ ...editingCategory, name: e.target.value })}
                    placeholder="e.g. Ethnic Wear, Caps & Accessories"
                    className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Short Tagline</label>
                  <input
                    value={editingCategory.tagline || ''}
                    onChange={(e) => setEditingCategory({ ...editingCategory, tagline: e.target.value })}
                    placeholder="e.g. Trendy everyday picks"
                    className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">
                    Category Card Photo{' '}
                    <span className="font-normal text-[#09226C]/60">(Suggested: {SUGGESTED_MEDIA.CATEGORY_CARD})</span>
                  </label>
                  <div className="flex flex-wrap sm:flex-nowrap gap-2">
                    <input
                      value={editingCategory.image_url || ''}
                      onChange={(e) => setEditingCategory({ ...editingCategory, image_url: e.target.value })}
                      className="flex-1 min-w-[180px] rounded-xl border border-[#09226C]/20 px-3 py-2 text-xs"
                    />
                    <label className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#FFF4D6] border border-[#FEB50D] text-xs font-bold cursor-pointer shrink-0">
                      <Upload className="w-3.5 h-3.5" /> Upload
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) =>
                          handleUploadImage(e.target.files?.[0], 'categories', (url) =>
                            setEditingCategory((prev) => ({ ...prev, image_url: url }))
                          )
                        }
                      />
                    </label>
                    <MediaPickButton
                      onClick={() =>
                        openMediaPicker(
                          (url) => setEditingCategory((prev) => ({ ...prev, image_url: url })),
                          'categories',
                          `Category Card: ${editingCategory.name || 'Category'}`
                        )
                      }
                    />
                    <FrameFitButton
                      onClick={() =>
                        setFrameFitter({
                          src: editingCategory.image_url,
                          targetWidth: 1000,
                          targetHeight: 1250,
                          label: `Category Card: ${editingCategory.name || 'Category'}`,
                          folder: 'categories',
                          defaultBg: editingCategory.bg_color || '#FFFDF8',
                          onApply: (url) => setEditingCategory((prev) => ({ ...prev, image_url: url })),
                        })
                      }
                    />
                  </div>
                  <div className="mt-1">
                    <ImageFitStatus src={editingCategory.image_url} targetWidth={1000} targetHeight={1250} />
                  </div>
                </div>
                <BannerCarouselEditor
                  label="Category Page Carousel Banners"
                  slidesJson={editingCategory.banner_images_json}
                  fallbackSingle={editingCategory.banner_image_url}
                  onChange={(json, firstUrl) => {
                    setEditingCategory((prev) => ({
                      ...prev,
                      banner_images_json: json,
                      banner_image_url: firstUrl || '',
                    }));
                  }}
                  onUpload={(file, cb) => handleUploadImage(file, 'banners', cb)}
                  onFrameFit={(opts) => setFrameFitter(opts)}
                  onPickMedia={openMediaPicker}
                  categories={categories}
                  collections={collections}
                  products={products}
                />
                <DynamicLinkField
                  label="Category Click Link"
                  value={editingCategory.link_url}
                  categories={categories}
                  collections={collections}
                  onChange={(val) => setEditingCategory({ ...editingCategory, link_url: val })}
                />
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                  <div className="sm:col-span-8">
                    <BackdropColorControl
                      label="Card BG Colour"
                      value={editingCategory.bg_color || '#EAF1FB'}
                      imageSrc={editingCategory.image_url}
                      onChange={(hex) => setEditingCategory({ ...editingCategory, bg_color: hex })}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold mb-1">Sort Order</label>
                    <input
                      type="number"
                      value={editingCategory.sort_order ?? 0}
                      onChange={(e) => setEditingCategory({ ...editingCategory, sort_order: Number(e.target.value) })}
                      className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold mb-1">Status</label>
                    <select
                      value={editingCategory.is_active ? '1' : '0'}
                      onChange={(e) => setEditingCategory({ ...editingCategory, is_active: Number(e.target.value) })}
                      className="w-full rounded-xl border border-[#09226C]/20 px-2 py-2 text-sm bg-white"
                    >
                      <option value="1">Active</option>
                      <option value="0">Hidden</option>
                    </select>
                  </div>
                </div>
              </div>
              <div className="px-5 sm:px-7 py-4 border-t border-[#09226C]/10 flex justify-end gap-2 shrink-0 bg-[#FFF9EB]/60">
                <button
                  type="button"
                  onClick={() => setEditingCategory(null)}
                  className="px-5 py-2 rounded-full border border-[#09226C]/25 bg-white text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 rounded-full bg-[#FEB50D] text-[#09226C] text-xs font-bold cursor-pointer"
                >
                  Save Category
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}

      {/* 4. Collections (Shop by Style) Tab (New!) */}
      {tab === 'collections' && (
        <div className="space-y-4">
          <div className="flex flex-wrap justify-between items-center gap-3">
            <div>
              <h2 className="font-display text-2xl text-[#09226C]">Style Collections ({collections.length})</h2>
              <p className="text-xs text-[#09226C]/70">
                Create or update MOWS style universes (like MINI REBELS, COOL CREW, MINI MOODS) with custom model photos. Card hover cycles across available products in each style.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setEditingCollection({ ...EMPTY_COLLECTION, sort_order: collections.length + 1 })}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#FEB50D] text-[#09226C] font-bold text-xs cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Add Style Collection
            </button>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {collections.map((col) => (
              <div
                key={col.id}
                className="rounded-3xl border border-[#09226C]/10 p-3.5 space-y-3 bg-white shadow-2xs"
              >
                <div
                  className="aspect-square rounded-2xl overflow-hidden p-1.5"
                  style={{ backgroundColor: col.bg_color || '#FFF4D6' }}
                >
                  <img
                    src={col.image_url || '/assets/collections/mini-rebels.jpg'}
                    alt={col.name}
                    className="w-full h-full object-cover object-top rounded-xl"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between gap-1">
                    <h3 className="font-display text-lg text-[#09226C] truncate">{col.name}</h3>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${col.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-200 text-gray-600'}`}>
                      {col.is_active ? 'Active' : 'Hidden'}
                    </span>
                  </div>
                  <p className="text-xs text-[#09226C]/70 line-clamp-1">{col.tagline}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingCollection({ ...col })}
                    className="flex-1 py-1.5 rounded-full bg-[#09226C] text-white text-xs font-bold cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteCollection(col.id)}
                    className="px-2.5 py-1.5 rounded-full text-red-600 border border-red-200 text-xs font-bold cursor-pointer"
                  >
                    Del
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Collection Modal */}
      {editingCollection &&
        createPortal(
          <div className="fixed inset-0 z-[999] bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-6">
            <form
              onSubmit={handleSaveCollection}
              className="bg-white rounded-3xl max-w-2xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl border border-[#09226C]/15"
            >
              <div className="px-5 sm:px-7 py-4 border-b border-[#09226C]/10 flex items-center justify-between shrink-0 bg-white">
                <h2 className="font-display text-2xl text-[#09226C]">
                  {editingCollection.id ? 'Edit Collection' : 'New Style Collection'}
                </h2>
                <button
                  type="button"
                  onClick={() => setEditingCollection(null)}
                  aria-label="Close modal"
                  className="p-1.5 rounded-full hover:bg-[#FFF9EB] text-[#09226C] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto px-5 sm:px-7 py-5 space-y-4 min-h-0">
                <div>
                  <label className="block text-xs font-bold mb-1">Collection Name *</label>
                  <input
                    required
                    value={editingCollection.name}
                    onChange={(e) => setEditingCollection({ ...editingCollection, name: e.target.value })}
                    placeholder="e.g. COOL CREW"
                    className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Tagline *</label>
                  <input
                    required
                    value={editingCollection.tagline}
                    onChange={(e) => setEditingCollection({ ...editingCollection, tagline: e.target.value })}
                    placeholder="e.g. Cozy hoodies & street layers"
                    className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Description</label>
                  <textarea
                    rows={2}
                    value={editingCollection.description || ''}
                    onChange={(e) => setEditingCollection({ ...editingCollection, description: e.target.value })}
                    className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">
                    Collection / Style Card Photo{' '}
                    <span className="font-normal text-[#09226C]/60">(Suggested: {SUGGESTED_MEDIA.STYLE_CARD})</span>
                  </label>
                  <div className="flex flex-wrap sm:flex-nowrap gap-2">
                    <input
                      value={editingCollection.image_url || ''}
                      onChange={(e) => setEditingCollection({ ...editingCollection, image_url: e.target.value })}
                      className="flex-1 min-w-[180px] rounded-xl border border-[#09226C]/20 px-3 py-2 text-xs"
                    />
                    <label className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#FFF4D6] border border-[#FEB50D] text-xs font-bold cursor-pointer shrink-0">
                      <Upload className="w-3.5 h-3.5" /> Upload
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) =>
                          handleUploadImage(e.target.files?.[0], 'collections', (url) =>
                            setEditingCollection((prev) => ({ ...prev, image_url: url }))
                          )
                        }
                      />
                    </label>
                    <MediaPickButton
                      onClick={() =>
                        openMediaPicker(
                          (url) => setEditingCollection((prev) => ({ ...prev, image_url: url })),
                          'collections',
                          `Style Card: ${editingCollection.name || 'Collection'}`
                        )
                      }
                    />
                    <FrameFitButton
                      onClick={() =>
                        setFrameFitter({
                          src: editingCollection.image_url,
                          targetWidth: 1000,
                          targetHeight: 1250,
                          label: `Style Card: ${editingCollection.name || 'Collection'}`,
                          folder: 'collections',
                          defaultBg: editingCollection.bg_color || '#FFFDF8',
                          onApply: (url) => setEditingCollection((prev) => ({ ...prev, image_url: url })),
                        })
                      }
                    />
                  </div>
                  <div className="mt-1">
                    <ImageFitStatus src={editingCollection.image_url} targetWidth={1000} targetHeight={1250} />
                  </div>
                </div>
                <BannerCarouselEditor
                  label="Collection Page Carousel Banners"
                  slidesJson={editingCollection.banner_images_json}
                  fallbackSingle={editingCollection.banner_image_url}
                  onChange={(json, firstUrl) => {
                    setEditingCollection((prev) => ({
                      ...prev,
                      banner_images_json: json,
                      banner_image_url: firstUrl || '',
                    }));
                  }}
                  onUpload={(file, cb) => handleUploadImage(file, 'banners', cb)}
                  onFrameFit={(opts) => setFrameFitter(opts)}
                  onPickMedia={openMediaPicker}
                  categories={categories}
                  collections={collections}
                  products={products}
                />
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                  <div className="sm:col-span-7">
                    <BackdropColorControl
                      label="Card BG Colour"
                      value={editingCollection.bg_color || '#FFF4D6'}
                      imageSrc={editingCollection.image_url}
                      onChange={(hex) => setEditingCollection({ ...editingCollection, bg_color: hex })}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold mb-1">Accent</label>
                    <input
                      type="color"
                      value={editingCollection.accent_color || '#09226C'}
                      onChange={(e) => setEditingCollection({ ...editingCollection, accent_color: e.target.value })}
                      className="h-9 w-full rounded-lg border border-[#09226C]/20 cursor-pointer"
                    />
                  </div>
                  <div className="sm:col-span-1">
                    <label className="block text-xs font-bold mb-1">Order</label>
                    <input
                      type="number"
                      value={editingCollection.sort_order ?? 0}
                      onChange={(e) => setEditingCollection({ ...editingCollection, sort_order: Number(e.target.value) })}
                      className="w-full rounded-xl border border-[#09226C]/20 px-2 py-2 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold mb-1">Status</label>
                    <select
                      value={editingCollection.is_active ? '1' : '0'}
                      onChange={(e) => setEditingCollection({ ...editingCollection, is_active: Number(e.target.value) })}
                      className="w-full rounded-xl border border-[#09226C]/20 px-2 py-2 text-xs bg-white"
                    >
                      <option value="1">Active</option>
                      <option value="0">Hidden</option>
                    </select>
                  </div>
                </div>
              </div>
              <div className="px-5 sm:px-7 py-4 border-t border-[#09226C]/10 flex justify-end gap-2 shrink-0 bg-[#FFF9EB]/60">
                <button
                  type="button"
                  onClick={() => setEditingCollection(null)}
                  className="px-5 py-2 rounded-full border border-[#09226C]/25 bg-white text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 rounded-full bg-[#FEB50D] text-[#09226C] text-xs font-bold cursor-pointer"
                >
                  Save Collection
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}

      {/* 5. Orders & Fulfilment */}
      {tab === 'orders' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-2xl text-[#09226C]">Orders ({filteredOrders.length})</h2>
            <div className="flex flex-wrap items-center gap-1.5">
              {['all', 'placed', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setOrderFilter(st)}
                  className={`px-3 py-1 rounded-full text-xs font-bold uppercase cursor-pointer ${
                    orderFilter === st ? 'bg-[#09226C] text-white' : 'bg-white border border-[#09226C]/15 text-[#09226C]'
                  }`}
                >
                  {st}
                </button>
              ))}
              <button
                type="button"
                onClick={handleExportOrdersCsv}
                className="inline-flex items-center gap-1 px-3.5 py-1 rounded-full bg-[#FEB50D] text-[#09226C] text-xs font-bold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Export CSV
              </button>
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="bg-white rounded-3xl p-8 text-center text-sm text-[#09226C]/70">
              No orders in this filter.
            </div>
          ) : (
            filteredOrders.map((o) => (
              <div key={o.id} className="bg-white rounded-3xl border border-[#09226C]/10 p-5 space-y-3">
                <div className="flex flex-wrap justify-between items-start gap-3">
                  <div>
                    <span className="font-bold text-base text-[#09226C]">{o.order_number}</span>
                    <span className="text-xs text-[#09226C]/65 ml-3">
                      {o.customer_name} · {o.customer_phone} · {o.customer_email}
                    </span>
                    <p className="text-xs text-[#09226C]/70 mt-0.5">
                      {o.shipping_address}, {o.city}, {o.state} - {o.pincode}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-base">{formatINR(o.total_amount)}</span>
                    <select
                      value={o.payment_status}
                      onChange={(e) => handleUpdateOrder(o.id, { payment_status: e.target.value })}
                      className="rounded-full border border-[#09226C]/25 px-3 py-1 text-xs font-bold bg-[#FFF9EB]"
                    >
                      {['pending', 'cod_pending', 'paid', 'failed', 'refunded'].map((pst) => (
                        <option key={pst} value={pst}>Pay: {pst}</option>
                      ))}
                    </select>
                    <select
                      value={o.order_status}
                      onChange={(e) => handleUpdateOrder(o.id, { order_status: e.target.value })}
                      className="rounded-full border border-[#09226C]/25 px-3 py-1 text-xs font-bold bg-white"
                    >
                      {['placed', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled'].map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                    {o.payment_status !== 'refunded' && o.order_status !== 'cancelled' && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await apiRequest(`/admin/orders/${o.id}/refund`, {
                              method: 'POST',
                              body: JSON.stringify({ reason: 'Admin cancelled & refunded order' }),
                            });
                            await loadAll();
                            showToast(`Order ${o.order_number} cancelled & stock restored.`);
                          } catch (err) {
                            setError(err.message);
                          }
                        }}
                        className="px-3 py-1 rounded-full bg-red-50 border border-red-200 text-red-700 text-xs font-bold hover:bg-red-100 cursor-pointer"
                      >
                        {o.payment_status === 'paid' ? 'Cancel & Refund' : 'Cancel Order'}
                      </button>
                    )}
                  </div>
                </div>

                {/* Courier & Tracking Quick Edit */}
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <input
                    defaultValue={o.courier_name || ''}
                    placeholder="Courier (e.g. Delhivery / Bluedart)"
                    onBlur={(e) => {
                      if (e.target.value !== (o.courier_name || '')) {
                        handleUpdateOrder(o.id, { courier_name: e.target.value });
                      }
                    }}
                    className="rounded-xl border border-[#09226C]/20 px-3 py-1.5"
                  />
                  <input
                    defaultValue={o.tracking_number || ''}
                    placeholder="Tracking Number"
                    onBlur={(e) => {
                      if (e.target.value !== (o.tracking_number || '')) {
                        handleUpdateOrder(o.id, { tracking_number: e.target.value });
                      }
                    }}
                    className="rounded-xl border border-[#09226C]/20 px-3 py-1.5"
                  />
                </div>

                <div className="text-xs text-[#09226C]/75 flex flex-wrap gap-2">
                  {o.items?.map((i) => (
                    <span key={i.id} className="px-2.5 py-1 rounded-full bg-[#FFF9EB]">
                      {i.product_name} ({i.color_name}, {i.size}) × {i.quantity}
                    </span>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* 6. Banners, Theme & Dynamic Links */}
      {tab === 'settings' && (
        <>
        <form onSubmit={handleSaveSettings} className="bg-white rounded-3xl border border-[#09226C]/10 p-6 sm:p-8 space-y-8">
          <div className="rounded-2xl bg-[#FFF9EB] border border-[#FEB50D]/70 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#09226C]">
            <span className="font-extrabold">
              Admin Universal Image Standard (Easy Two-Size System):
            </span>
            <span className="font-semibold">
              <strong className="text-[#09226C]">All Banners:</strong> 1920 × 800 px (auto-fits Desktop &amp; Mobile) ·{' '}
              <strong className="text-[#09226C]">All Cards &amp; Products:</strong> 1000 × 1250 px (4:5 portrait)
            </span>
          </div>
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#09226C]/10 pb-3">
              <div>
                <h2 className="font-display text-2xl text-[#09226C]">
                  Hero &amp; Promotional Campaign Banners ({banners.filter((b) => b.enabled !== false).length}/10 Active · {banners.length} saved)
                </h2>
                <p className="text-xs text-[#09226C]/65">
                  Up to 10 active slides displayed (drafts/inactive do not use active slots). Upload separate Desktop &amp; Mobile artwork cleanly.{' '}
                  <span className="font-semibold text-[#09226C]">Suggested: {SUGGESTED_MEDIA.HERO_CAROUSEL}</span>
                </p>
              </div>
              {banners.filter((b) => b.enabled !== false).length < 10 && (
                <button
                  type="button"
                  onClick={addBanner}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FEB50D] text-[#09226C] font-bold text-xs cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Add Banner Slide ({banners.filter((b) => b.enabled !== false).length}/10 Active)
                </button>
              )}
            </div>

            <div className="space-y-5">
              {banners.map((banner, idx) => (
                <div
                  key={banner.id || idx}
                  className={`rounded-2xl border p-4 sm:p-5 space-y-4 ${
                    banner.enabled !== false ? 'border-[#09226C]/20 bg-[#FFFDF8]' : 'border-gray-200 bg-gray-50 opacity-75'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#09226C] text-white text-xs font-bold">
                        Slide {idx + 1}
                      </span>
                      <input
                        value={banner.title || ''}
                        onChange={(e) => updateBanner(idx, { title: e.target.value })}
                        placeholder="Banner Name (e.g. Year-End Sale)"
                        className="font-bold text-sm text-[#09226C] bg-transparent border-b border-[#09226C]/20 focus:outline-none px-1"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <label className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[#09226C]/20 font-bold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={banner.enabled !== false}
                          onChange={(e) => updateBanner(idx, { enabled: e.target.checked })}
                          className="accent-[#09226C]"
                        />
                        {banner.enabled !== false ? 'Active' : 'Hidden'}
                      </label>
                      {idx > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setBanners((prev) => {
                              const next = [...prev];
                              [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                              return next;
                            })
                          }
                          className="px-2.5 py-1 rounded-full border border-[#09226C]/20 font-bold"
                        >
                          ↑ Move Up
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setBanners((prev) => prev.filter((_, i) => i !== idx))}
                        className="px-2.5 py-1 rounded-full text-red-600 border border-red-200 font-bold cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    <div>
                      <label className="block text-xs font-bold mb-1">Banner Style Mode</label>
                      <select
                        value={banner.mode || 'split'}
                        onChange={(e) => updateBanner(idx, { mode: e.target.value })}
                        className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-xs bg-white"
                      >
                        <option value="split">Split Text + Photo Overlay</option>
                        <option value="full_banner">Full Banner Image (Complete Artwork)</option>
                      </select>
                    </div>

                    <div className="sm:col-span-2 grid grid-cols-1 xl:grid-cols-2 gap-3">
                      <div className="min-w-0">
                        <label className="block text-xs font-bold mb-1">
                          Desktop Banner Artwork (1920×800 · 12:5 wide)
                        </label>
                        <div className="flex flex-wrap gap-2 items-center">
                          {(banner.desktop_image || banner.image) && (
                            <img
                              src={banner.desktop_image || banner.image}
                              alt={banner.alt_text || `Hero Desktop ${idx + 1}`}
                              className="w-16 h-9 rounded-lg object-cover border border-[#09226C]/15 shrink-0 bg-[#FFF9EB]"
                            />
                          )}
                          <input
                            value={banner.desktop_image || banner.image || ''}
                            onChange={(e) => updateBanner(idx, { desktop_image: e.target.value, image: e.target.value })}
                            className="flex-1 min-w-[140px] rounded-xl border border-[#09226C]/20 px-3 py-2 text-xs"
                          />
                          <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FFF4D6] border border-[#FEB50D] text-xs font-bold cursor-pointer">
                            <Upload className="w-3.5 h-3.5" /> Desktop
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) =>
                                handleUploadImage(e.target.files?.[0], 'banners', (url) =>
                                  updateBanner(idx, { desktop_image: url, image: url })
                                )
                              }
                            />
                          </label>
                          <MediaPickButton
                            onClick={() =>
                              openMediaPicker(
                                (url) => updateBanner(idx, { desktop_image: url, image: url }),
                                'banners',
                                `Hero Slide ${idx + 1} (Desktop)`
                              )
                            }
                          />
                          <FrameFitButton
                            label="Drag & Fit"
                            onClick={() =>
                              setFrameFitter({
                                src: banner.desktop_image || banner.image,
                                targetWidth: 1920,
                                targetHeight: 800,
                                label: `Hero Slide ${idx + 1} (Desktop)`,
                                folder: 'banners',
                                defaultBg: banner.bg_color || '#FDF7EB',
                                onApply: (url) => updateBanner(idx, { desktop_image: url, image: url }),
                              })
                            }
                          />
                        </div>
                        <div className="mt-1">
                          <ImageFitStatus src={banner.desktop_image || banner.image} targetWidth={1920} targetHeight={800} />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-bold mb-1">
                          Mobile Banner Artwork (1080×1350 optional · leave blank to auto-fit Desktop)
                        </label>
                        <div className="flex flex-wrap gap-2">
                          <input
                            value={banner.mobile_image || ''}
                            placeholder="Optional portrait mobile image URL"
                            onChange={(e) => updateBanner(idx, { mobile_image: e.target.value })}
                            className="flex-1 min-w-[140px] rounded-xl border border-[#09226C]/20 px-3 py-2 text-xs"
                          />
                          <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#EAF2FE] border border-[#09226C]/25 text-xs font-bold cursor-pointer">
                            <Upload className="w-3.5 h-3.5" /> Mobile
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) =>
                                handleUploadImage(e.target.files?.[0], 'banners', (url) =>
                                  updateBanner(idx, { mobile_image: url })
                                )
                              }
                            />
                          </label>
                          <MediaPickButton
                            onClick={() =>
                              openMediaPicker(
                                (url) => updateBanner(idx, { mobile_image: url }),
                                'banners',
                                `Hero Slide ${idx + 1} (Mobile)`
                              )
                            }
                          />
                          <FrameFitButton
                            label="Drag & Fit"
                            onClick={() =>
                              setFrameFitter({
                                src: banner.mobile_image || banner.desktop_image || banner.image,
                                targetWidth: 1080,
                                targetHeight: 1350,
                                label: `Hero Slide ${idx + 1} (Mobile)`,
                                folder: 'banners',
                                defaultBg: banner.bg_color || '#FDF7EB',
                                onApply: (url) => updateBanner(idx, { mobile_image: url }),
                              })
                            }
                          />
                        </div>
                        {banner.mobile_image && (
                          <div className="mt-1">
                            <ImageFitStatus src={banner.mobile_image} targetWidth={1080} targetHeight={1350} />
                          </div>
                        )}
                      </div>
                      <div>
                        <label className="block text-xs font-bold mb-1">SEO Alt Text</label>
                        <input
                          value={banner.alt_text || ''}
                          placeholder="Describe banner for Google & screen readers"
                          onChange={(e) => updateBanner(idx, { alt_text: e.target.value })}
                          className="w-full rounded-xl border border-[#09226C]/20 px-3 py-1.5 text-xs"
                        />
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="block text-xs font-bold mb-1">Focal Point</label>
                          <select
                            value={banner.focal_point || 'center'}
                            onChange={(e) => updateBanner(idx, { focal_point: e.target.value })}
                            className="w-full rounded-xl border border-[#09226C]/20 px-2 py-1.5 text-xs bg-white"
                          >
                            <option value="center">Center</option>
                            <option value="top">Top / Face</option>
                            <option value="bottom">Bottom</option>
                            <option value="left">Left</option>
                            <option value="right">Right</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-bold mb-1">Start Date</label>
                          <input
                            type="date"
                            value={banner.start_at || ''}
                            onChange={(e) => updateBanner(idx, { start_at: e.target.value })}
                            className="w-full rounded-xl border border-[#09226C]/20 px-2 py-1.5 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold mb-1">End Date</label>
                          <input
                            type="date"
                            value={banner.end_at || ''}
                            onChange={(e) => updateBanner(idx, { end_at: e.target.value })}
                            className="w-full rounded-xl border border-[#09226C]/20 px-2 py-1.5 text-xs"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="sm:col-span-2 lg:col-span-3">
                      <BackdropColorControl
                        label="Banner Background Colour"
                        value={banner.bg_color || '#FDF7EB'}
                        imageSrc={banner.desktop_image || banner.image}
                        onChange={(hex) => updateBanner(idx, { bg_color: hex })}
                      />
                    </div>

                    <BannerDestinationField
                      banner={banner}
                      categories={categories}
                      collections={collections}
                      products={products}
                      onUpdateBanner={(patch) => updateBanner(idx, patch)}
                    />

                    {banner.mode === 'full_banner' ? (
                      <>
                        <div>
                          <label className="block text-xs font-bold mb-1">Banner Image Display Fit</label>
                          <select
                            value={banner.fit_mode || 'contain'}
                            onChange={(e) => updateBanner(idx, { fit_mode: e.target.value })}
                            className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-xs bg-white"
                          >
                            <option value="contain">Auto Smart Fit (Show Complete Artwork · No Crop)</option>
                            <option value="cover">Fill Full Width (Edge-to-Edge Cover)</option>
                          </select>
                        </div>
                        <BannerButtonStyler
                          banner={banner}
                          onUpdateBanner={(patch) => updateBanner(idx, patch)}
                          allowHideToggle
                          showPositionCanvas
                        />
                      </>
                    ) : (
                      <>
                        <div>
                          <label className="block text-xs font-bold mb-1">Headline Line 1 (Navy)</label>
                          <input
                            value={banner.headline_top || ''}
                            onChange={(e) => updateBanner(idx, { headline_top: e.target.value })}
                            className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold mb-1">Headline Line 2 (Yellow)</label>
                          <input
                            value={banner.headline_accent || ''}
                            onChange={(e) => updateBanner(idx, { headline_accent: e.target.value })}
                            className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold mb-1">Show Hero Logo</label>
                          <select
                            value={banner.show_logo !== false ? '1' : '0'}
                            onChange={(e) => updateBanner(idx, { show_logo: e.target.value === '1' })}
                            className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-xs bg-white"
                          >
                            <option value="1">Yes — Show MOWS Logo</option>
                            <option value="0">No — Hide Logo</option>
                          </select>
                        </div>
                        <div className="sm:col-span-2 lg:col-span-3">
                          <label className="block text-xs font-bold mb-1">Supporting Text</label>
                          <input
                            value={banner.subtext || ''}
                            onChange={(e) => updateBanner(idx, { subtext: e.target.value })}
                            className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-xs"
                          />
                        </div>
                        <BannerButtonStyler
                          banner={banner}
                          onUpdateBanner={(patch) => updateBanner(idx, patch)}
                          allowHideToggle={false}
                          showPositionCanvas={false}
                        />
                      </>
                    )}
                  </div>
                </div>
              ))}
              {banners.length === 0 && (
                <div className="rounded-2xl border border-dashed border-[#09226C]/25 bg-[#FFFDF8] p-6 text-center text-xs text-[#09226C]/70">
                  No hero slides added. The top Hero banner is hidden on the homepage until you add a slide above.
                </div>
              )}
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#09226C]/10 pb-3">
              <div>
                <h2 className="font-display text-2xl text-[#09226C]">
                  Middle Promotional Carousel (Below Shop by Category · {midBanners.filter((b) => b.enabled !== false).length}/5 Active)
                </h2>
                <p className="text-xs text-[#09226C]/65">
                  Up to 5 active slides below Shop by Category (inactive drafts do not block slots).{' '}
                  <span className="font-semibold text-[#09226C]">Suggested: {SUGGESTED_MEDIA.MID_CAROUSEL}</span>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full border border-[#09226C]/20 bg-[#FFF9EB] text-xs font-bold text-[#09226C] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settingsForm.show_mid_banner !== '0'}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        show_mid_banner: e.target.checked ? '1' : '0',
                      })
                    }
                    className="accent-[#09226C]"
                  />
                  {settingsForm.show_mid_banner !== '0' ? 'Section Visible on Homepage' : 'Section Disabled (Hidden)'}
                </label>
                {midBanners.filter((b) => b.enabled !== false).length < 5 && (
                  <button
                    type="button"
                    onClick={addMidBanner}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FEB50D] text-[#09226C] font-bold text-xs cursor-pointer"
                  >
                    <Plus className="w-4 h-4" /> Add Middle Slide ({midBanners.filter((b) => b.enabled !== false).length}/5 Active)
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-4">
              {midBanners.map((mb, idx) => (
                <div
                  key={mb.id || idx}
                  className={`rounded-2xl border p-4 sm:p-5 space-y-4 ${
                    mb.enabled !== false ? 'border-[#09226C]/20 bg-[#FFFDF8]' : 'border-gray-200 bg-gray-50 opacity-75'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#09226C] text-white text-xs font-bold">
                        Mid Slide {idx + 1}
                      </span>
                      <input
                        value={mb.title || ''}
                        onChange={(e) => updateMidBanner(idx, { title: e.target.value })}
                        placeholder="Banner Title (e.g. Mega Sale 50% Off)"
                        className="font-bold text-sm text-[#09226C] bg-transparent border-b border-[#09226C]/20 focus:outline-none px-1"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <label className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[#09226C]/20 font-bold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={mb.enabled !== false}
                          onChange={(e) => updateMidBanner(idx, { enabled: e.target.checked })}
                          className="accent-[#09226C]"
                        />
                        {mb.enabled !== false ? 'Active' : 'Hidden'}
                      </label>
                      {idx > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setMidBanners((prev) => {
                              const next = [...prev];
                              [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                              return next;
                            })
                          }
                          className="px-2.5 py-1 rounded-full border border-[#09226C]/20 font-bold"
                        >
                          ↑ Move Up
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setMidBanners((prev) => {
                            const next = [...prev];
                            next.splice(idx + 1, 0, { ...mb, id: 'mid-' + Date.now(), enabled: false });
                            return next;
                          })
                        }
                        className="px-2.5 py-1 rounded-full border border-[#09226C]/20 font-bold cursor-pointer"
                      >
                        Duplicate
                      </button>
                      <button
                        type="button"
                        onClick={() => setMidBanners((prev) => prev.filter((_, i) => i !== idx))}
                        className="px-2.5 py-1 rounded-full text-red-600 border border-red-200 font-bold cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5 items-start">
                    <div className="sm:col-span-2 grid grid-cols-1 xl:grid-cols-2 gap-3">
                      <div className="min-w-0">
                        <label className="block text-xs font-bold mb-1">Desktop Artwork (1920×800 · 12:5 wide)</label>
                        <div className="flex flex-wrap gap-2 items-center">
                          {(mb.desktop_image || mb.image) && (
                            <img
                              src={mb.desktop_image || mb.image}
                              alt={mb.alt_text || mb.title}
                              className="w-20 h-10 rounded-lg object-cover border border-[#09226C]/15 bg-[#FFF9EB] shrink-0"
                            />
                          )}
                          <input
                            value={mb.desktop_image || mb.image || ''}
                            onChange={(e) => updateMidBanner(idx, { desktop_image: e.target.value, image: e.target.value })}
                            className="flex-1 min-w-[120px] rounded-xl border border-[#09226C]/20 px-3 py-2 text-xs bg-white"
                          />
                          <label className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-[#FFF4D6] border border-[#FEB50D] text-xs font-bold cursor-pointer">
                            <Upload className="w-3.5 h-3.5" /> Desktop
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) =>
                                handleUploadImage(e.target.files?.[0], 'banners', (url) =>
                                  updateMidBanner(idx, { desktop_image: url, image: url })
                                )
                              }
                            />
                          </label>
                          <MediaPickButton
                            onClick={() =>
                              openMediaPicker(
                                (url) => updateMidBanner(idx, { desktop_image: url, image: url }),
                                'banners',
                                `Mid Slide ${idx + 1} (Desktop)`
                              )
                            }
                          />
                          <FrameFitButton
                            label="Fit"
                            onClick={() =>
                              setFrameFitter({
                                src: mb.desktop_image || mb.image,
                                targetWidth: 1920,
                                targetHeight: 800,
                                label: `Mid Slide ${idx + 1} (Desktop)`,
                                folder: 'banners',
                                onApply: (url) => updateMidBanner(idx, { desktop_image: url, image: url }),
                              })
                            }
                          />
                        </div>
                        <div className="mt-1">
                          <ImageFitStatus src={mb.desktop_image || mb.image} targetWidth={1920} targetHeight={800} />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-bold mb-1">Mobile Artwork (1080×1350 optional · blank = auto-fit)</label>
                        <div className="flex flex-wrap gap-2 items-center">
                          <input
                            value={mb.mobile_image || ''}
                            placeholder="Optional mobile image URL"
                            onChange={(e) => updateMidBanner(idx, { mobile_image: e.target.value })}
                            className="flex-1 min-w-[120px] rounded-xl border border-[#09226C]/20 px-3 py-2 text-xs bg-white"
                          />
                          <label className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-[#EAF2FE] border border-[#09226C]/25 text-xs font-bold cursor-pointer">
                            <Upload className="w-3.5 h-3.5" /> Mobile
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) =>
                                handleUploadImage(e.target.files?.[0], 'banners', (url) =>
                                  updateMidBanner(idx, { mobile_image: url })
                                )
                              }
                            />
                          </label>
                          <MediaPickButton
                            onClick={() =>
                              openMediaPicker(
                                (url) => updateMidBanner(idx, { mobile_image: url }),
                                'banners',
                                `Mid Slide ${idx + 1} (Mobile)`
                              )
                            }
                          />
                          <FrameFitButton
                            label="Fit"
                            onClick={() =>
                              setFrameFitter({
                                src: mb.mobile_image || mb.desktop_image || mb.image,
                                targetWidth: 1080,
                                targetHeight: 1350,
                                label: `Mid Slide ${idx + 1} (Mobile)`,
                                folder: 'banners',
                                onApply: (url) => updateMidBanner(idx, { mobile_image: url }),
                              })
                            }
                          />
                        </div>
                        {mb.mobile_image && (
                          <div className="mt-1">
                            <ImageFitStatus src={mb.mobile_image} targetWidth={1080} targetHeight={1350} />
                          </div>
                        )}
                      </div>
                      <div>
                        <label className="block text-xs font-bold mb-1">SEO Alt Text</label>
                        <input
                          value={mb.alt_text || ''}
                          placeholder="Alt text"
                          onChange={(e) => updateMidBanner(idx, { alt_text: e.target.value })}
                          className="w-full rounded-xl border border-[#09226C]/20 px-3 py-1.5 text-xs bg-white"
                        />
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <select
                          value={mb.focal_point || 'center'}
                          onChange={(e) => updateMidBanner(idx, { focal_point: e.target.value })}
                          className="rounded-xl border border-[#09226C]/20 px-2 py-1.5 text-xs bg-white"
                        >
                          <option value="center">Focus: Center</option>
                          <option value="top">Focus: Top</option>
                          <option value="bottom">Focus: Bottom</option>
                        </select>
                        <input
                          type="date"
                          value={mb.start_at || ''}
                          onChange={(e) => updateMidBanner(idx, { start_at: e.target.value })}
                          className="rounded-xl border border-[#09226C]/20 px-2 py-1.5 text-xs bg-white"
                        />
                        <input
                          type="date"
                          value={mb.end_at || ''}
                          onChange={(e) => updateMidBanner(idx, { end_at: e.target.value })}
                          className="rounded-xl border border-[#09226C]/20 px-2 py-1.5 text-xs bg-white"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-bold mb-1">Banner Image Display Fit</label>
                      <select
                        value={mb.fit_mode || 'contain'}
                        onChange={(e) => updateMidBanner(idx, { fit_mode: e.target.value })}
                        className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-xs bg-white"
                      >
                        <option value="contain">Auto Smart Fit (Show Complete Artwork · No Crop)</option>
                        <option value="cover">Fill Full Width (Edge-to-Edge Cover)</option>
                      </select>
                    </div>

                    <BannerDestinationField
                      banner={mb}
                      categories={categories}
                      collections={collections}
                      products={products}
                      onUpdateBanner={(patch) => updateMidBanner(idx, patch)}
                    />

                    <BannerButtonStyler
                      banner={mb}
                      onUpdateBanner={(patch) => updateMidBanner(idx, patch)}
                      allowHideToggle
                      showPositionCanvas
                    />
                  </div>
                </div>
              ))}
              {midBanners.length === 0 && (
                <div className="rounded-2xl border border-dashed border-[#09226C]/25 bg-[#FFFDF8] p-6 text-center text-xs text-[#09226C]/70">
                  No middle banner slides added. Nothing is displayed below Shop by Category until you add a slide above.
                </div>
              )}
            </div>
          </div>

          <div id="category-banners-section" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#09226C]/10 pb-2">
              <div>
                <h2 className="font-display text-2xl text-[#09226C]">
                  Category Page Carousel Banners (Plain Image, No Link, Max 5)
                </h2>
                <p className="text-xs text-[#09226C]/70">
                  Manage up to 5 plain banner slides per category page.{' '}
                  <span className="font-semibold text-[#09226C]">Suggested: {SUGGESTED_MEDIA.CATEGORY_CAROUSEL}</span> — any image size is accepted &amp; auto-optimized cleanly.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingCategory({ ...EMPTY_CATEGORY, sort_order: categories.length + 1 })}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#FEB50D] text-[#09226C] text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add New Category
                </button>
                <button
                  type="button"
                  onClick={() => setTab('categories')}
                  className="px-3 py-1.5 rounded-full bg-[#FFF9EB] text-[#09226C] border border-[#09226C]/15 text-xs font-bold"
                >
                  Open Full Categories Tab →
                </button>
              </div>
            </div>
            <div className="grid md:grid-cols-2 gap-4">
              {categories.map((cat) => (
                <div
                  key={cat.id}
                  id={`category-banner-${cat.id}`}
                  className={`rounded-2xl border p-4 space-y-3 transition-all ${
                    highlightCategoryId === cat.id
                      ? 'border-[#FEB50D] ring-2 ring-[#FEB50D] bg-[#FFF4D6]/60 shadow-md'
                      : 'border-[#09226C]/15 bg-[#FFF9EB]/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-display text-xl text-[#09226C]">{cat.name}</span>
                      {highlightCategoryId === cat.id && (
                        <span className="px-2 py-0.5 rounded-full bg-[#FEB50D] text-[#09226C] text-[10px] font-bold">
                          Newly Added
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        setError('');
                        try {
                          await apiRequest(`/admin/categories/${cat.id}`, {
                            method: 'PUT',
                            body: JSON.stringify(cat),
                          });
                          setHighlightCategoryId(null);
                          setDirtyCategoryIds((ids) => ids.filter((id) => id !== cat.id));
                          await Promise.all([refreshStorefront(), loadAll()]);
                          showToast(`${cat.name} carousel banners saved & published!`);
                        } catch (err) {
                          setError(err.message);
                          showToast(err.message);
                        }
                      }}
                      className="px-3 py-1.5 rounded-full bg-[#09226C] text-white text-xs font-bold hover:bg-[#FEB50D] hover:text-[#09226C] cursor-pointer"
                    >
                      Save {cat.name} Banners
                    </button>
                  </div>
                  <BannerCarouselEditor
                    label={`${cat.name} Carousel Slides`}
                    slidesJson={cat.banner_images_json}
                    fallbackSingle={cat.banner_image_url}
                    onChange={(nextJson, firstUrl) => {
                      setSettingsDirty(true);
                      setDirtyCategoryIds((ids) => (ids.includes(cat.id) ? ids : [...ids, cat.id]));
                      setCategories((prev) =>
                        prev.map((item) =>
                          item.id === cat.id
                            ? {
                                ...item,
                                banner_images_json: nextJson,
                                banner_image_url: firstUrl || '',
                              }
                            : item
                        )
                      );
                    }}
                    onUpload={(file, cb) => handleUploadImage(file, 'banners', cb)}
                    onFrameFit={(opts) => setFrameFitter(opts)}
                    onPickMedia={openMediaPicker}
                    categories={categories}
                    collections={collections}
                    products={products}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <h2 className="font-display text-2xl text-[#09226C] border-b border-[#09226C]/10 pb-2">
              Site-Wide Font, Dynamic Section Links &amp; Theme Artwork
            </h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1">Display Font (Site-Wide)</label>
                <select
                  value={settingsForm.hero_font_family || 'Caveat Brush'}
                  onChange={(e) => setSettingsForm({ ...settingsForm, hero_font_family: e.target.value })}
                  className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-sm bg-white"
                >
                  <option value="Caveat Brush">Caveat Brush (Banner Match)</option>
                  <option value="Shantell Sans">Shantell Sans (Playful Marker)</option>
                  <option value="Fredoka">Fredoka (Rounded Bold)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">New Arrivals Button Text</label>
                <input
                  value={settingsForm.arrivals_btn_text || 'VIEW ALL NEW ARRIVALS'}
                  onChange={(e) => setSettingsForm({ ...settingsForm, arrivals_btn_text: e.target.value })}
                  className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-sm"
                />
              </div>

              <DynamicLinkField
                label="New Arrivals Button Link"
                value={settingsForm.arrivals_btn_link}
                categories={categories}
                collections={collections}
                onChange={(val) => setSettingsForm({ ...settingsForm, arrivals_btn_link: val })}
              />

              <div>
                <label className="block text-xs font-bold mb-1">Promo Card Title</label>
                <input
                  value={settingsForm.promo_banner_title || ''}
                  onChange={(e) => setSettingsForm({ ...settingsForm, promo_banner_title: e.target.value })}
                  className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-sm"
                />
              </div>

              <DynamicLinkField
                label="Promo Card Click Link"
                value={settingsForm.promo_banner_link}
                categories={categories}
                collections={collections}
                onChange={(val) => setSettingsForm({ ...settingsForm, promo_banner_link: val })}
              />

              <div className="sm:col-span-2 lg:col-span-3">
                <BannerCarouselEditor
                  label="MOWS Everyday Fit Card Carousel Slides (75% Frame)"
                  slidesJson={settingsForm.promo_banners_json}
                  fallbackSingle={settingsForm.promo_banner_image}
                  onChange={(nextJson, firstUrl) => {
                    setSettingsDirty(true);
                    setSettingsForm({
                      ...settingsForm,
                      promo_banners_json: nextJson,
                      ...(firstUrl ? { promo_banner_image: firstUrl } : {}),
                    });
                  }}
                  onUpload={(file, cb) => handleUploadImage(file, 'banners', cb)}
                  onFrameFit={(opts) =>
                    setFrameFitter({
                      ...opts,
                      targetWidth: 1000,
                      targetHeight: 1250,
                      label: 'MOWS Everyday Fit Slide (1000×1250)',
                    })
                  }
                  onPickMedia={openMediaPicker}
                  categories={categories}
                  collections={collections}
                  products={products}
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">
                  About Preview Photo{' '}
                  <span className="font-normal text-[#09226C]/60">(Suggested: {SUGGESTED_MEDIA.ABOUT_BANNER})</span>
                </label>
                <div className="flex gap-2">
                  <input
                    value={settingsForm.about_preview_image || ''}
                    onChange={(e) => setSettingsForm({ ...settingsForm, about_preview_image: e.target.value })}
                    className="flex-1 rounded-xl border border-[#09226C]/20 px-3 py-2 text-xs"
                  />
                  <label className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#FFF4D6] text-xs font-bold cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) =>
                        handleUploadImage(e.target.files?.[0], 'banners', (url) =>
                          setSettingsForm((prev) => ({ ...prev, about_preview_image: url }))
                        )
                      }
                    />
                  </label>
                  <MediaPickButton
                    onClick={() =>
                      openMediaPicker(
                        (url) => setSettingsForm((prev) => ({ ...prev, about_preview_image: url })),
                        'banners',
                        'About MOWS Preview Photo'
                      )
                    }
                  />
                  <FrameFitButton
                    label="Fit"
                    onClick={() =>
                      setFrameFitter({
                        src: settingsForm.about_preview_image,
                        targetWidth: 1000,
                        targetHeight: 1250,
                        label: 'About MOWS Preview Photo',
                        folder: 'banners',
                        onApply: (url) => setSettingsForm((prev) => ({ ...prev, about_preview_image: url })),
                      })
                    }
                  />
                </div>
                <div className="mt-1">
                  <ImageFitStatus src={settingsForm.about_preview_image} targetWidth={1000} targetHeight={1250} />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">About Button Text</label>
                <input
                  value={settingsForm.about_btn_text || 'DISCOVER OUR STORY'}
                  onChange={(e) => setSettingsForm({ ...settingsForm, about_btn_text: e.target.value })}
                  className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-sm"
                />
              </div>

              <DynamicLinkField
                label="About Button Link"
                value={settingsForm.about_btn_link}
                categories={categories}
                collections={collections}
                onChange={(val) => setSettingsForm({ ...settingsForm, about_btn_link: val })}
              />

              <DynamicLinkField
                label="Quality Standard Link"
                value={settingsForm.quality_btn_link}
                categories={categories}
                collections={collections}
                onChange={(val) => setSettingsForm({ ...settingsForm, quality_btn_link: val })}
              />

              <DynamicLinkField
                label="Announcement Bar Click Link"
                value={settingsForm.announcement_link}
                categories={categories}
                collections={collections}
                onChange={(val) => setSettingsForm({ ...settingsForm, announcement_link: val })}
              />

              <div>
                <label className="block text-xs font-bold mb-1">Footer Brush Background Texture (Optional)</label>
                <div className="flex flex-wrap sm:flex-nowrap gap-2 items-center">
                  <input
                    value={settingsForm.theme_footer_bg || ''}
                    onChange={(e) => {
                      setSettingsDirty(true);
                      setSettingsForm({ ...settingsForm, theme_footer_bg: e.target.value });
                    }}
                    placeholder="/assets/theme/footer-bg.png or leave empty"
                    className="flex-1 min-w-36 rounded-xl border border-[#09226C]/20 px-3 py-2 text-xs"
                  />
                  <label className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#FFF4D6] border border-[#FEB50D] text-xs font-bold cursor-pointer shrink-0">
                    <Upload className="w-3.5 h-3.5" /> Upload
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) =>
                        handleUploadImage(e.target.files?.[0], 'brand', (url) => {
                          setSettingsDirty(true);
                          setSettingsForm((prev) => ({ ...prev, theme_footer_bg: url }));
                        })
                      }
                    />
                  </label>
                  <MediaPickButton
                    onClick={() =>
                      openMediaPicker(
                        (url) => {
                          setSettingsDirty(true);
                          setSettingsForm((prev) => ({ ...prev, theme_footer_bg: url }));
                        },
                        'brand',
                        'Footer Brush Background Texture'
                      )
                    }
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            {/* Brand Logo & Style Uploader */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#09226C]/10 pb-2">
                <div>
                  <h2 className="font-display text-2xl text-[#09226C]">Brand Logo &amp; Style</h2>
                  <p className="text-xs text-[#09226C]/70">
                    Upload your own custom logo artwork anytime and toggle motion accents. Remember to click Save Store Settings &amp; Banners below.
                  </p>
                  <div className="mt-2 inline-flex flex-wrap items-center gap-2 rounded-xl bg-[#FFF9EB] border border-[#FEB50D]/60 px-3 py-1.5 text-[11px] text-[#09226C]">
                    <span className="font-extrabold">Suggested Size &amp; Spec:</span>
                    <span><strong>640 × 350 px</strong> (or 800 × 440 px landscape, ~16:9)</span>
                    <span>·</span>
                    <span><strong>Formats:</strong> Transparent PNG (recommended), SVG, WebP, JPG</span>
                    <span>·</span>
                    <span><strong>File Size:</strong> Ideal under <strong>300 KB</strong> (max <strong>8 MB</strong>)</span>
                  </div>
                </div>
                <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#FFF9EB] border border-[#09226C]/15 text-xs font-bold text-[#09226C] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settingsForm.logo_animated !== '0'}
                    onChange={(e) => {
                      setSettingsDirty(true);
                      setSettingsForm({
                        ...settingsForm,
                        logo_animated: e.target.checked ? '1' : '0',
                      });
                    }}
                    className="accent-[#09226C]"
                  />
                  Animated Crown &amp; Spark Accents
                </label>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-[#09226C]/15 bg-[#FFFDF8] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#09226C]">
                      Primary Logo (Header &amp; Hero Light Surfaces)
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setSettingsDirty(true);
                        setSettingsForm({ ...settingsForm, logo_url: '/assets/mows-logo.png' });
                        showToast('Reset primary logo to default — click Save Store Settings & Banners.');
                      }}
                      className="text-[11px] font-bold text-[#09226C]/70 underline cursor-pointer"
                    >
                      Reset Default
                    </button>
                  </div>
                  <div className="h-24 rounded-xl bg-[#FFF9EB] border border-[#09226C]/10 flex items-center justify-center p-2">
                    <img
                      src={settingsForm.logo_url || '/assets/mows-logo.png'}
                      alt="Primary logo preview"
                      className="max-h-20 w-auto object-contain"
                    />
                  </div>
                  <p className="text-[11px] text-[#09226C]/70">
                    Suggested: <strong>{SUGGESTED_MEDIA.BRAND_LOGO}</strong>. Use dark/full-color artwork with transparent background for light headers.
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="px-3.5 py-1.5 rounded-full bg-[#09226C] text-white text-xs font-bold cursor-pointer hover:bg-[#FEB50D] hover:text-[#09226C] transition">
                      Upload Logo File
                      <input
                        type="file"
                        accept="image/*,.svg"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          e.target.value = '';
                          if (!f) return;
                          handleUploadImage(
                            f,
                            'brand',
                            (url) => {
                              setSettingsDirty(true);
                              setSettingsForm((prev) => ({ ...prev, logo_url: url }));
                            },
                            true
                          );
                        }}
                      />
                    </label>
                    <MediaPickButton
                      onClick={() =>
                        openMediaPicker(
                          (url) => {
                            setSettingsDirty(true);
                            setSettingsForm((prev) => ({ ...prev, logo_url: url }));
                          },
                          'brand',
                          'Primary Brand Logo'
                        )
                      }
                    />
                    <input
                      value={settingsForm.logo_url || ''}
                      onChange={(e) => {
                        setSettingsDirty(true);
                        setSettingsForm({ ...settingsForm, logo_url: e.target.value });
                      }}
                      placeholder="/assets/mows-logo.png or https://..."
                      className="flex-1 min-w-36 rounded-xl border border-[#09226C]/20 px-3 py-1.5 text-xs bg-white"
                    />
                  </div>
                </div>

                <div className="rounded-2xl border border-[#09226C]/15 bg-[#FFFDF8] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#09226C]">
                      Footer Logo (Dark Navy Background — Optional)
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setSettingsDirty(true);
                        setSettingsForm({ ...settingsForm, logo_light_url: '' });
                        showToast('Reset footer logo to default — click Save Store Settings & Banners.');
                      }}
                      className="text-[11px] font-bold text-[#09226C]/70 underline cursor-pointer"
                    >
                      Reset Default
                    </button>
                  </div>
                  <div className="h-24 rounded-xl bg-[#09226C] border border-[#09226C]/15 flex items-center justify-center p-2">
                    <img
                      src={
                        settingsForm.logo_light_url ||
                        (!settingsForm.logo_url || settingsForm.logo_url === '/assets/mows-logo.png'
                          ? '/assets/mows-logo-light.png'
                          : settingsForm.logo_url)
                      }
                      alt="Footer light logo preview"
                      className="max-h-20 w-auto object-contain"
                    />
                  </div>
                  <p className="text-[11px] text-[#09226C]/70">
                    Suggested: <strong>640 × 350 px</strong> transparent <strong>PNG / SVG</strong> (&lt; 300 KB, max 8 MB) in light/white ink so it stands out on the dark navy footer.
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="px-3.5 py-1.5 rounded-full bg-[#09226C] text-white text-xs font-bold cursor-pointer hover:bg-[#FEB50D] hover:text-[#09226C] transition">
                      Upload Footer Logo
                      <input
                        type="file"
                        accept="image/*,.svg"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          e.target.value = '';
                          if (!f) return;
                          handleUploadImage(
                            f,
                            'brand',
                            (url) => {
                              setSettingsDirty(true);
                              setSettingsForm((prev) => ({ ...prev, logo_light_url: url }));
                            },
                            true
                          );
                        }}
                      />
                    </label>
                    <MediaPickButton
                      onClick={() =>
                        openMediaPicker(
                          (url) => {
                            setSettingsDirty(true);
                            setSettingsForm((prev) => ({ ...prev, logo_light_url: url }));
                          },
                          'brand',
                          'Footer Light Brand Logo'
                        )
                      }
                    />
                    <input
                      value={settingsForm.logo_light_url || ''}
                      onChange={(e) => {
                        setSettingsDirty(true);
                        setSettingsForm({ ...settingsForm, logo_light_url: e.target.value });
                      }}
                      placeholder="Leave blank to match primary/default"
                      className="flex-1 min-w-36 rounded-xl border border-[#09226C]/20 px-3 py-1.5 text-xs bg-white"
                    />
                  </div>
                </div>
              </div>
            </div>

            <h2 className="font-display text-2xl text-[#09226C] border-b border-[#09226C]/10 pb-2">
              Announcement Bar, Shipping &amp; Business Details
            </h2>
            <div className="grid sm:grid-cols-2 gap-4">
              {[
                ['announcement_enabled', 'Show Announcement Bar (1 = Yes, 0 = No)'],
                ['announcement_text', 'Announcement Bar Text'],
                ['free_shipping_threshold', 'Free Shipping Threshold (₹)'],
                ['shipping_flat_rate', 'Flat Shipping Rate Below Threshold (₹)'],
                ['cod_fee', 'Cash on Delivery (COD) Extra Fee (₹) — leave empty or 0 for no extra charge'],
                ['cod_fee_message', 'COD Extra Fee Notice Message (leave empty for default; hidden if COD fee is empty/0)'],
                ['upi_discount', 'Extra Prepaid / UPI Instant Discount (₹)'],
                ['show_best_sellers_label', 'Menu Label (0 = Featured Styles, 1 = Best Sellers)'],
                ['support_email', 'Customer Support Email'],
                ['support_phone', 'Customer Support Phone'],
                ['whatsapp_number', 'WhatsApp Number for Enquiries (with country code, e.g. 919632526052)'],
                ['business_address', 'Business Address'],
                ['instagram_url', 'Instagram URL'],
                ['youtube_url', 'YouTube URL'],
                ['facebook_url', 'Facebook URL'],
                ['google_site_verification', 'Google Search Console Verification Code'],
                ['bing_site_verification', 'Bing Webmaster Verification Code'],
                ['ga4_measurement_id', 'Google Analytics 4 (GA4) ID (e.g. G-XXXXXXXXXX)'],
                ['meta_pixel_id', 'Meta / Facebook Pixel ID'],
              ].map(([key, label]) => (
                <div key={key}>
                  <label className="block text-xs font-bold mb-1">{label}</label>
                  <input
                    value={settingsForm[key] || ''}
                    onChange={(e) => setSettingsForm({ ...settingsForm, [key]: e.target.value })}
                    className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-sm"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <div className="border-b border-[#09226C]/10 pb-2">
              <h2 className="font-display text-2xl text-[#09226C]">
                Optional Homepage Sections &amp; Recommendations
              </h2>
              <p className="text-xs text-[#09226C]/70">
                Keep your homepage clean by enabling optional showcase sections only when needed.
              </p>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-2xl border border-[#09226C]/15 bg-[#FFF9EB]/70 p-4 space-y-2">
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="font-bold text-xs text-[#09226C]">Verified Product Reviews</span>
                  <input
                    type="checkbox"
                    checked={settingsForm.reviews_enabled !== '0'}
                    onChange={(e) => {
                      setSettingsDirty(true);
                      setSettingsForm({
                        ...settingsForm,
                        reviews_enabled: e.target.checked ? '1' : '0',
                      });
                    }}
                    className="accent-[#09226C]"
                  />
                </label>
                <p className="text-[11px] text-[#09226C]/70 leading-snug">
                  Only customers with a delivered order can submit reviews.
                </p>
                <label className="flex items-center justify-between gap-2 cursor-pointer pt-1">
                  <span className="font-bold text-[11px] text-[#09226C]">Require Admin Approval First</span>
                  <input
                    type="checkbox"
                    checked={settingsForm.reviews_require_approval === '1'}
                    onChange={(e) => {
                      setSettingsDirty(true);
                      setSettingsForm({
                        ...settingsForm,
                        reviews_require_approval: e.target.checked ? '1' : '0',
                      });
                    }}
                    className="accent-[#09226C]"
                  />
                </label>
              </div>
              <div className="rounded-2xl border border-[#09226C]/15 bg-[#FFF9EB]/70 p-4 space-y-2">
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="font-bold text-xs text-[#09226C]">Recently Viewed by You</span>
                  <input
                    type="checkbox"
                    checked={settingsForm.show_recently_viewed !== '0'}
                    onChange={(e) => {
                      setSettingsDirty(true);
                      setSettingsForm({
                        ...settingsForm,
                        show_recently_viewed: e.target.checked ? '1' : '0',
                      });
                    }}
                    className="accent-[#09226C]"
                  />
                </label>
                <p className="text-[11px] text-[#09226C]/70 leading-snug">
                  Shows personalized Amazon/Flipkart style picks based on each shopper&apos;s viewed products and recent searches.
                </p>
              </div>
              <div className="rounded-2xl border border-[#09226C]/15 bg-[#FFF9EB]/70 p-4 space-y-2">
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="font-bold text-xs text-[#09226C]">Recently Purchased Row</span>
                  <input
                    type="checkbox"
                    checked={settingsForm.show_recently_purchased !== '0'}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        show_recently_purchased: e.target.checked ? '1' : '0',
                      })
                    }
                    className="accent-[#09226C]"
                  />
                </label>
                <p className="text-[11px] text-[#09226C]/70 leading-snug">
                  Shows recently bought items from MOWS orders (or top popular picks until orders arrive).
                </p>
                <p className="text-[11px] font-semibold text-emerald-700 pt-1">
                  ✓ Duplicates with Just Landed are removed automatically on the storefront by default.
                </p>
                <div>
                  <label className="block text-[11px] font-bold text-[#09226C] mb-1">
                    Custom Recently Purchased Products (Optional, pick up to 5)
                  </label>
                  <select
                    multiple
                    size={4}
                    value={(() => {
                      try {
                        const arr = JSON.parse(settingsForm.recent_product_ids_json || '[]');
                        return Array.isArray(arr) ? arr.map(String) : [];
                      } catch {
                        return [];
                      }
                    })()}
                    onChange={(e) => {
                      setSettingsDirty(true);
                      const vals = Array.from(e.target.selectedOptions).map((o) => Number(o.value)).slice(0, 5);
                      setSettingsForm({ ...settingsForm, recent_product_ids_json: JSON.stringify(vals) });
                    }}
                    className="w-full rounded-xl border border-[#09226C]/20 p-1.5 text-[11px] bg-white"
                  >
                    {products.filter((p) => p.status === 'active').map((p) => (
                      <option key={p.id} value={String(p.id)}>
                        {p.sku} — {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <DynamicLinkField
                  label="View All Link (Category / Products)"
                  value={settingsForm.recent_view_all_link ?? '/best-sellers'}
                  categories={categories}
                  collections={collections}
                  onChange={(val) => {
                    setSettingsDirty(true);
                    setSettingsForm({ ...settingsForm, recent_view_all_link: val });
                  }}
                />
              </div>

              <div className="rounded-2xl border border-[#09226C]/15 bg-[#FFF9EB]/70 p-4 space-y-2">
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="font-bold text-xs text-[#09226C]">Shop the Look (Optional)</span>
                  <input
                    type="checkbox"
                    checked={settingsForm.show_shop_the_look === '1'}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        show_shop_the_look: e.target.checked ? '1' : '0',
                      })
                    }
                    className="accent-[#09226C]"
                  />
                </label>
                <p className="text-[11px] text-[#09226C]/70 leading-snug">
                  <strong>When to enable:</strong> Use during seasonal launches or festive drops when featuring paired outfit combos. Kept hidden by default to avoid repetition.
                </p>
                <DynamicLinkField
                  label="Section Header Link"
                  value={settingsForm.shop_the_look_link ?? '/collections'}
                  categories={categories}
                  collections={collections}
                  onChange={(val) => setSettingsForm({ ...settingsForm, shop_the_look_link: val })}
                />
              </div>

              <div className="rounded-2xl border border-[#09226C]/15 bg-[#FFF9EB]/70 p-4 space-y-2">
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="font-bold text-xs text-[#09226C]">Little Explorers Gallery (Optional)</span>
                  <input
                    type="checkbox"
                    checked={settingsForm.show_customer_gallery === '1'}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        show_customer_gallery: e.target.checked ? '1' : '0',
                      })
                    }
                    className="accent-[#09226C]"
                  />
                </label>
                <p className="text-[11px] text-[#09226C]/70 leading-snug">
                  <strong>When to enable:</strong> Turn ON once you have real parent-approved customer photos ready to showcase at the bottom of the homepage.
                </p>
                <DynamicLinkField
                  label="Section Header Link"
                  value={settingsForm.customer_gallery_link ?? '/shop'}
                  categories={categories}
                  collections={collections}
                  onChange={(val) => setSettingsForm({ ...settingsForm, customer_gallery_link: val })}
                />
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <div className="rounded-2xl border border-[#09226C]/15 bg-[#FFFDF8] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-sm text-[#09226C]">
                      Homepage Section Display Order (Which Section Shows First)
                    </h3>
                    <p className="text-[11px] text-[#09226C]/65">
                      Move sections Up or Down to control their exact display sequence below the Hero banner. By default, <strong>Little Explorers in MOWS</strong> displays above <strong>About MOWS &amp; Quality Standard</strong>.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setSettingsForm({
                        ...settingsForm,
                        homepage_section_order: JSON.stringify(DEFAULT_HOMEPAGE_SECTION_ORDER),
                      })
                    }
                    className="px-3 py-1 rounded-full border border-[#09226C]/25 bg-white text-[11px] font-bold text-[#09226C] hover:bg-[#FFF9EB] cursor-pointer"
                  >
                    Reset Default Order
                  </button>
                </div>

                <div className="grid sm:grid-cols-2 gap-2">
                  {resolveHomepageSectionOrder(settingsForm.homepage_section_order).map((secKey, idx, arr) => {
                    const meta = HOMEPAGE_SECTION_META[secKey] || { label: secKey, desc: '' };
                    const move = (dir) => {
                      const next = [...arr];
                      const target = idx + dir;
                      if (target < 0 || target >= next.length) return;
                      [next[idx], next[target]] = [next[target], next[idx]];
                      setSettingsForm({
                        ...settingsForm,
                        homepage_section_order: JSON.stringify(next),
                      });
                    };
                    return (
                      <div
                        key={secKey}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[#09226C]/12 bg-white px-3 py-2 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-6 h-6 rounded-full bg-[#09226C] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="font-bold text-[#09226C] truncate">{meta.label}</p>
                            <p className="text-[10px] text-[#09226C]/60 truncate">{meta.desc}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => move(-1)}
                            title="Move Up"
                            className="px-2 py-1 rounded-lg border border-[#09226C]/20 font-bold hover:bg-[#FFF4D6] disabled:opacity-35 cursor-pointer"
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            disabled={idx === arr.length - 1}
                            onClick={() => move(1)}
                            title="Move Down"
                            className="px-2 py-1 rounded-lg border border-[#09226C]/20 font-bold hover:bg-[#FFF4D6] disabled:opacity-35 cursor-pointer"
                          >
                            ↓
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl border border-[#09226C]/15 bg-white p-4">
                <BannerCarouselEditor
                  label="Recently Purchased 'View All' Optional Banners (Leave empty to jump directly to linked Category / Products)"
                  slidesJson={settingsForm.recent_banners_json}
                  fallbackSingle=""
                  onChange={(nextJson) => {
                    setSettingsDirty(true);
                    setSettingsForm({ ...settingsForm, recent_banners_json: nextJson });
                  }}
                  onUpload={(file, cb) => handleUploadImage(file, 'banners', cb)}
                  onFrameFit={(opts) => setFrameFitter(opts)}
                  onPickMedia={openMediaPicker}
                  categories={categories}
                  collections={collections}
                  products={products}
                />
              </div>

              {/* Subcategory Showcase Cards Admin Editor (Auto-synced from Product Subcategories) */}
              <div className="rounded-2xl border border-[#09226C]/15 bg-white p-4 space-y-4">
                <div>
                  <h3 className="font-bold text-sm text-[#09226C]">
                    Category Subcategory Showcase Cards (Synced from Product Subcategories)
                  </h3>
                  <p className="text-[11px] text-[#09226C]/65">
                    New subcategories added in Products appear here automatically. Empty subcategories (0 active products) auto-hide on the storefront. Upload a custom photo, choose from <strong>Library</strong>, or click <strong>Product</strong> to select from products assigned to that subcategory.{' '}
                    <span className="font-semibold text-[#09226C]">Suggested: {SUGGESTED_MEDIA.SUBCATEGORY_CARD}</span>
                  </p>
                </div>
                {(() => {
                  let parsedOverrides = {};
                  try {
                    const p = JSON.parse(settingsForm.subcategory_showcase_json || '{}');
                    if (p && typeof p === 'object') parsedOverrides = p;
                  } catch {}

                  const getCardsForParent = (catKey) => {
                    const serverCards = subcategoryShowcase?.[catKey]?.subcategories;
                    const savedCards = parsedOverrides?.[catKey]?.subcategories;
                    return savedCards || serverCards || DEFAULT_SUBCATEGORY_SHOWCASE[catKey].subcategories;
                  };

                  const commitParentPatch = (catKey, patch) => {
                    setSettingsDirty(true);
                    const curCat = parsedOverrides[catKey] || {};
                    const nextAll = { ...parsedOverrides, [catKey]: { ...curCat, ...patch } };
                    setSettingsForm({ ...settingsForm, subcategory_showcase_json: JSON.stringify(nextAll) });
                  };

                  const commitParentCards = (catKey, nextList) => {
                    commitParentPatch(catKey, { subcategories: nextList });
                  };

                  const updateSubCard = (catKey, cardIdx, patch) => {
                    const baseList = getCardsForParent(catKey);
                    commitParentCards(
                      catKey,
                      baseList.map((sc, i) => (i === cardIdx ? { ...sc, ...patch } : sc))
                    );
                  };

                  const moveSubCard = (catKey, cardIdx, dir) => {
                    const list = [...getCardsForParent(catKey)];
                    const target = cardIdx + dir;
                    if (target < 0 || target >= list.length) return;
                    [list[cardIdx], list[target]] = [list[target], list[cardIdx]];
                    commitParentCards(catKey, list);
                  };

                  return (
                    <div className="grid lg:grid-cols-2 gap-4">
                      {Object.entries(DEFAULT_SUBCATEGORY_SHOWCASE).map(([catKey, catCfg]) => {
                        const cards = getCardsForParent(catKey);
                        const serverMap = new Map(
                          (subcategoryShowcase?.[catKey]?.subcategories || []).map((s) => [
                            String(s.sub || s.title || '').toLowerCase(),
                            s,
                          ])
                        );
                        return (
                          <div key={catKey} className="rounded-2xl border border-[#09226C]/12 bg-[#FFFDF8] p-3.5 space-y-2.5">
                            <p className="font-bold text-xs uppercase tracking-wider text-[#09226C]">{catCfg.heading}</p>
                            {cards.map((sc, cIdx) => {
                              const liveMeta = serverMap.get(String(sc.sub || sc.title || '').toLowerCase());
                              const activeCount = liveMeta?.active_count;
                              const prodImages = liveMeta?.product_images || [];
                              return (
                                <div key={`${sc.sub}-${cIdx}`} className="p-2.5 rounded-xl bg-white border border-[#09226C]/10 text-[11px] space-y-2">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex items-center gap-1.5">
                                      <img
                                        src={sc.img || prodImages[0]?.image_url || '/assets/products/mini-rebels-tee.jpg'}
                                        alt={sc.title}
                                        className="w-10 h-11 rounded-lg object-cover border border-[#09226C]/15 shrink-0"
                                      />
                                      <input
                                        value={sc.title}
                                        placeholder="Card Title"
                                        onChange={(e) => updateSubCard(catKey, cIdx, { title: e.target.value })}
                                        className="w-32 rounded-lg border border-[#09226C]/15 px-2 py-1 font-bold"
                                      />
                                      {activeCount !== undefined && (
                                        <span
                                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                            activeCount > 0
                                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                              : 'bg-gray-100 text-gray-500 border border-gray-200'
                                          }`}
                                        >
                                          {activeCount > 0 ? `${activeCount} active` : '0 active (hidden)'}
                                        </span>
                                      )}
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                      <label className="inline-flex items-center gap-1 font-bold text-[#09226C] cursor-pointer">
                                        <input
                                          type="checkbox"
                                          checked={sc.enabled !== false}
                                          onChange={(e) => updateSubCard(catKey, cIdx, { enabled: e.target.checked })}
                                          className="accent-[#09226C]"
                                        />
                                        {sc.enabled !== false ? 'Show' : 'Hide'}
                                      </label>
                                      {cIdx > 0 && (
                                        <button
                                          type="button"
                                          onClick={() => moveSubCard(catKey, cIdx, -1)}
                                          className="px-1.5 py-0.5 rounded border border-[#09226C]/20 font-bold cursor-pointer"
                                          title="Move up"
                                        >
                                          ↑
                                        </button>
                                      )}
                                      {cIdx < cards.length - 1 && (
                                        <button
                                          type="button"
                                          onClick={() => moveSubCard(catKey, cIdx, 1)}
                                          className="px-1.5 py-0.5 rounded border border-[#09226C]/20 font-bold cursor-pointer"
                                          title="Move down"
                                        >
                                          ↓
                                        </button>
                                      )}
                                    </div>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <input
                                      value={sc.img || ''}
                                      placeholder="Image URL"
                                      onChange={(e) => updateSubCard(catKey, cIdx, { img: e.target.value, custom_img: true })}
                                      className="flex-1 min-w-[120px] rounded-lg border border-[#09226C]/15 px-2 py-1"
                                    />
                                    <label className="px-2 py-1 rounded-lg bg-[#FFF4D6] border border-[#FEB50D] font-bold cursor-pointer shrink-0">
                                      Upload
                                      <input
                                        type="file"
                                        accept="image/*"
                                        className="hidden"
                                        onChange={(e) =>
                                          handleUploadImage(e.target.files?.[0], 'subcategories', (url) =>
                                            updateSubCard(catKey, cIdx, { img: url, custom_img: true })
                                          )
                                        }
                                      />
                                    </label>
                                    <MediaPickButton
                                      onClick={() =>
                                        openMediaPicker(
                                          (url) => updateSubCard(catKey, cIdx, { img: url, custom_img: true }),
                                          'subcategories',
                                          `Subcategory: ${sc.title}`
                                        )
                                      }
                                    />
                                    {prodImages.length > 0 && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setSubImgPickerTarget({
                                            catKey,
                                            cIdx,
                                            title: sc.title,
                                            sub: sc.sub,
                                            productImages: prodImages,
                                            onSelect: (url) => updateSubCard(catKey, cIdx, { img: url, custom_img: true }),
                                          })
                                        }
                                        className="px-2 py-1 rounded-lg bg-[#EAF2FA] border border-[#09226C]/20 text-[#09226C] font-bold cursor-pointer shrink-0"
                                        title="Pick photo from products in this subcategory"
                                      >
                                        Products ({prodImages.length})
                                      </button>
                                    )}
                                    <FrameFitButton
                                      label="Fit"
                                      onClick={() =>
                                        setFrameFitter({
                                          src: sc.img,
                                          targetWidth: 1000,
                                          targetHeight: 1250,
                                          label: `Subcategory: ${sc.title}`,
                                          folder: 'subcategories',
                                          defaultBg: sc.bg || '#FFFDF8',
                                          onApply: (url) => updateSubCard(catKey, cIdx, { img: url, custom_img: true }),
                                        })
                                      }
                                    />
                                  </div>
                                </div>
                              );
                            })}

                            {/* Bottom Category Banner Editor (e.g. Little Explorers. Big Dreams. / Play More. Grow More.) */}
                            {(() => {
                              const curCat = parsedOverrides[catKey] || {};
                              const bottomImg = curCat.bottomBanner || catCfg.bottomBanner || '';
                              const bottomTitle = curCat.bottomTitle ?? catCfg.bottomTitle ?? '';
                              const bottomSubtitle = curCat.bottomSubtitle ?? catCfg.bottomSubtitle ?? '';
                              const bottomBtn = curCat.bottomBtn ?? catCfg.bottomBtn ?? 'Shop All';
                              const bottomShowBtn = curCat.bottomShowBtn !== false;
                              const bottomBannerMode = curCat.bottomBannerMode || 'split';
                              const bottomBtnLink = curCat.bottomBtnLink;

                              return (
                                <div className="p-3 rounded-xl bg-[#FFF9EB]/70 border border-[#FEB50D]/45 text-[11px] space-y-2.5 mt-2">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div>
                                      <p className="font-bold text-xs text-[#09226C]">
                                        Bottom Category Banner ({catCfg.bottomTitle})
                                      </p>
                                      <p className="text-[10px] text-[#09226C]/65">
                                        Suggested size: <strong>1920 × 800 px (12:5 wide)</strong> · Current artwork stays as default until changed.
                                      </p>
                                    </div>
                                    <select
                                      value={bottomBannerMode}
                                      onChange={(e) => commitParentPatch(catKey, { bottomBannerMode: e.target.value })}
                                      className="rounded-lg border border-[#09226C]/20 px-2 py-1 text-[11px] font-semibold bg-white"
                                    >
                                      <option value="split">Text Overlay + Banner Artwork</option>
                                      <option value="full_banner">Full Banner Image Only</option>
                                    </select>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {bottomImg && (
                                      <img
                                        src={bottomImg}
                                        alt={bottomTitle || catCfg.heading}
                                        className="w-20 h-9 rounded-lg object-cover border border-[#09226C]/15 shrink-0 bg-white"
                                      />
                                    )}
                                    <input
                                      value={bottomImg}
                                      placeholder="Banner URL (1920×800)"
                                      onChange={(e) => commitParentPatch(catKey, { bottomBanner: e.target.value })}
                                      className="flex-1 min-w-[140px] rounded-lg border border-[#09226C]/15 px-2.5 py-1.5 bg-white"
                                    />
                                    <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FFF4D6] border border-[#FEB50D] font-bold cursor-pointer shrink-0">
                                      <Upload className="w-3 h-3" /> Upload
                                      <input
                                        type="file"
                                        accept="image/*"
                                        className="hidden"
                                        onChange={(e) =>
                                          handleUploadImage(e.target.files?.[0], 'banners', (url) =>
                                            commitParentPatch(catKey, { bottomBanner: url })
                                          )
                                        }
                                      />
                                    </label>
                                    <MediaPickButton
                                      onClick={() =>
                                        openMediaPicker(
                                          (url) => commitParentPatch(catKey, { bottomBanner: url }),
                                          'banners',
                                          `${catCfg.heading} Bottom Banner`
                                        )
                                      }
                                    />
                                    <FrameFitButton
                                      label="Fit"
                                      onClick={() =>
                                        setFrameFitter({
                                          src: bottomImg,
                                          targetWidth: 1920,
                                          targetHeight: 800,
                                          label: `${catCfg.heading} Bottom Banner`,
                                          folder: 'banners',
                                          defaultBg: '#09226C',
                                          onApply: (url) => commitParentPatch(catKey, { bottomBanner: url }),
                                        })
                                      }
                                    />
                                  </div>
                                  <ImageFitStatus src={bottomImg} targetWidth={1920} targetHeight={800} />

                                  {bottomBannerMode !== 'full_banner' && (
                                    <div className="grid sm:grid-cols-2 gap-2">
                                      <input
                                        value={bottomTitle}
                                        placeholder="Banner Heading"
                                        onChange={(e) => commitParentPatch(catKey, { bottomTitle: e.target.value })}
                                        className="rounded-lg border border-[#09226C]/15 px-2.5 py-1.5 bg-white font-bold"
                                      />
                                      <input
                                        value={bottomSubtitle}
                                        placeholder="Banner Subtitle"
                                        onChange={(e) => commitParentPatch(catKey, { bottomSubtitle: e.target.value })}
                                        className="rounded-lg border border-[#09226C]/15 px-2.5 py-1.5 bg-white"
                                      />
                                    </div>
                                  )}

                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <label className="inline-flex items-center gap-1.5 font-bold text-[#09226C] cursor-pointer">
                                      <input
                                        type="checkbox"
                                        checked={bottomShowBtn}
                                        onChange={(e) => commitParentPatch(catKey, { bottomShowBtn: e.target.checked })}
                                        className="accent-[#09226C]"
                                      />
                                      <span>{bottomShowBtn ? 'Show CTA Button on Banner' : 'No Button — Whole Banner Clickable'}</span>
                                    </label>
                                    {bottomShowBtn && (
                                      <input
                                        value={bottomBtn}
                                        placeholder="Button Text"
                                        onChange={(e) => commitParentPatch(catKey, { bottomBtn: e.target.value })}
                                        className="w-44 rounded-lg border border-[#09226C]/15 px-2.5 py-1 bg-white font-bold"
                                      />
                                    )}
                                  </div>

                                  <BannerDestinationField
                                    banner={{
                                      title: bottomTitle || catCfg.heading,
                                      image: bottomImg,
                                      primary_btn_link: bottomBtnLink ?? '',
                                      offer_product_ids: curCat.bottomOfferIds || [],
                                      offer_title: curCat.bottomOfferTitle || bottomTitle || catCfg.heading,
                                    }}
                                    categories={categories}
                                    collections={collections}
                                    products={products}
                                    onUpdateBanner={(patch) =>
                                      commitParentPatch(catKey, {
                                        ...(patch.primary_btn_link !== undefined ? { bottomBtnLink: patch.primary_btn_link } : {}),
                                        ...(patch.offer_product_ids !== undefined ? { bottomOfferIds: patch.offer_product_ids } : {}),
                                        ...(patch.offer_title !== undefined ? { bottomOfferTitle: patch.offer_title } : {}),
                                      })
                                    }
                                  />
                                </div>
                              );
                            })()}
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>

              {/* About Us Page Images: "Welcome to the World of MOWS" & "What We Stand For" */}
              <div className="rounded-2xl border border-[#09226C]/15 bg-white p-4 space-y-4">
                <div>
                  <h3 className="font-bold text-sm text-[#09226C]">
                    About Us Page — &quot;Welcome to the World of MOWS&quot; &amp; &quot;What We Stand For&quot; Images
                  </h3>
                  <p className="text-[11px] text-[#09226C]/65">
                    Existing photos stay active as default images. Upload custom photos or choose from Media Library anytime.
                  </p>
                </div>

                {/* Story Portrait Image */}
                <div className="rounded-2xl border border-[#09226C]/12 bg-[#FFFDF8] p-3.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-xs text-[#09226C]">
                        &quot;Welcome to the World of MOWS&quot; Story Photo
                      </p>
                      <p className="text-[10px] text-[#09226C]/65">
                        Suggested size: <strong>1000 × 1250 px (4:5 portrait)</strong> · Leave blank to keep default photo.
                      </p>
                    </div>
                    {settingsForm.about_story_image && (
                      <button
                        type="button"
                        onClick={() => {
                          setSettingsDirty(true);
                          setSettingsForm({ ...settingsForm, about_story_image: '' });
                        }}
                        className="px-2.5 py-1 rounded-full border border-[#09226C]/20 text-[10px] font-bold text-[#09226C] hover:bg-[#FFF4D6] cursor-pointer"
                      >
                        Reset to Default
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <img
                      src={settingsForm.about_story_image || settingsForm.about_preview_image || '/assets/about-preview.jpg'}
                      alt="Welcome to the World of MOWS Story"
                      className="w-14 h-16 rounded-xl object-cover object-top border border-[#09226C]/15 shrink-0 bg-[#FFF9EB]"
                    />
                    <input
                      value={settingsForm.about_story_image || ''}
                      placeholder="Default (/assets/about-preview.jpg) — or paste / upload URL"
                      onChange={(e) => {
                        setSettingsDirty(true);
                        setSettingsForm({ ...settingsForm, about_story_image: e.target.value });
                      }}
                      className="flex-1 min-w-[160px] rounded-xl border border-[#09226C]/20 px-3 py-2 text-xs bg-white"
                    />
                    <label className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#FFF4D6] border border-[#FEB50D] text-xs font-bold cursor-pointer">
                      <Upload className="w-3.5 h-3.5" /> Upload
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) =>
                          handleUploadImage(e.target.files?.[0], 'banners', (url) => {
                            setSettingsDirty(true);
                            setSettingsForm((prev) => ({ ...prev, about_story_image: url }));
                          })
                        }
                      />
                    </label>
                    <MediaPickButton
                      onClick={() =>
                        openMediaPicker(
                          (url) => {
                            setSettingsDirty(true);
                            setSettingsForm((prev) => ({ ...prev, about_story_image: url }));
                          },
                          'banners',
                          'Welcome to the World of MOWS Story Photo'
                        )
                      }
                    />
                    <FrameFitButton
                      label="Fit"
                      onClick={() =>
                        setFrameFitter({
                          src: settingsForm.about_story_image || settingsForm.about_preview_image || '/assets/about-preview.jpg',
                          targetWidth: 1000,
                          targetHeight: 1250,
                          label: 'Welcome to the World of MOWS Story Photo',
                          folder: 'banners',
                          defaultBg: '#FFF9EB',
                          onApply: (url) => {
                            setSettingsDirty(true);
                            setSettingsForm((prev) => ({ ...prev, about_story_image: url }));
                          },
                        })
                      }
                    />
                  </div>
                  <ImageFitStatus
                    src={settingsForm.about_story_image || settingsForm.about_preview_image || '/assets/about-preview.jpg'}
                    targetWidth={1000}
                    targetHeight={1250}
                  />
                </div>

                {/* What We Stand For — 5 Value Cards */}
                {(() => {
                  let savedVals = [];
                  try {
                    const parsed = JSON.parse(settingsForm.about_values_json || '[]');
                    if (Array.isArray(parsed)) savedVals = parsed;
                  } catch {}

                  const mergedValues = DEFAULT_ABOUT_VALUES.map((def, idx) => {
                    const found = savedVals.find((x) => x && (x.key === def.key || x.title === def.title)) || savedVals[idx];
                    return found ? { ...def, ...found } : { ...def };
                  });

                  const commitValues = (nextVals) => {
                    setSettingsDirty(true);
                    setSettingsForm({
                      ...settingsForm,
                      about_values_json: JSON.stringify(nextVals),
                    });
                  };

                  const updateValCard = (idx, patch) => {
                    commitValues(mergedValues.map((item, i) => (i === idx ? { ...item, ...patch } : item)));
                  };

                  return (
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="font-bold text-xs text-[#09226C]">
                            &quot;What We Stand For&quot; 5 Value Cards (Creativity · Comfort · Quality · Individuality · Confidence)
                          </p>
                          <p className="text-[10px] text-[#09226C]/65">
                            Suggested image size: <strong>1000 × 1000 px (1:1 square · 1000 × 1250 px portrait also fits)</strong>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => commitValues(DEFAULT_ABOUT_VALUES)}
                          className="px-2.5 py-1 rounded-full border border-[#09226C]/20 text-[10px] font-bold text-[#09226C] hover:bg-[#FFF9EB] cursor-pointer"
                        >
                          Reset Default Value Cards
                        </button>
                      </div>

                      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {mergedValues.map((valItem, vIdx) => (
                          <div key={valItem.key || vIdx} className="rounded-xl border border-[#09226C]/12 bg-[#FFFDF8] p-3 space-y-2 text-[11px]">
                            <div className="flex items-center gap-2.5">
                              <img
                                src={valItem.img || DEFAULT_ABOUT_VALUES[vIdx]?.img}
                                alt={valItem.title}
                                className="w-12 h-12 rounded-xl object-cover object-top border border-[#09226C]/15 shrink-0"
                              />
                              <div className="flex-1 min-w-0 space-y-1">
                                <input
                                  value={valItem.title || ''}
                                  onChange={(e) => updateValCard(vIdx, { title: e.target.value })}
                                  placeholder="Value Title"
                                  className="w-full rounded-lg border border-[#09226C]/15 px-2 py-1 font-bold bg-white"
                                />
                                <input
                                  value={valItem.desc || ''}
                                  onChange={(e) => updateValCard(vIdx, { desc: e.target.value })}
                                  placeholder="Short Description"
                                  className="w-full rounded-lg border border-[#09226C]/15 px-2 py-1 bg-white text-[10px]"
                                />
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <input
                                value={valItem.img || ''}
                                onChange={(e) => updateValCard(vIdx, { img: e.target.value })}
                                placeholder="Image URL"
                                className="flex-1 min-w-[100px] rounded-lg border border-[#09226C]/15 px-2 py-1 bg-white"
                              />
                              <label className="px-2 py-1 rounded-lg bg-[#FFF4D6] border border-[#FEB50D] font-bold cursor-pointer shrink-0">
                                Upload
                                <input
                                  type="file"
                                  accept="image/*"
                                  className="hidden"
                                  onChange={(e) =>
                                    handleUploadImage(e.target.files?.[0], 'banners', (url) =>
                                      updateValCard(vIdx, { img: url })
                                    )
                                  }
                                />
                              </label>
                              <MediaPickButton
                                onClick={() =>
                                  openMediaPicker(
                                    (url) => updateValCard(vIdx, { img: url }),
                                    'banners',
                                    `About Value: ${valItem.title}`
                                  )
                                }
                              />
                              <FrameFitButton
                                label="Fit"
                                onClick={() =>
                                  setFrameFitter({
                                    src: valItem.img || DEFAULT_ABOUT_VALUES[vIdx]?.img,
                                    targetWidth: 1000,
                                    targetHeight: 1000,
                                    label: `Value Card: ${valItem.title}`,
                                    folder: 'banners',
                                    defaultBg: valItem.bg || '#FFFDF8',
                                    onApply: (url) => updateValCard(vIdx, { img: url }),
                                  })
                                }
                              />
                            </div>
                            <ImageFitStatus
                              src={valItem.img || DEFAULT_ABOUT_VALUES[vIdx]?.img}
                              targetWidth={1000}
                              targetHeight={1000}
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}
              </div>

              <OptionalShowcaseEditor
                title="Shop the Look Cards, Banners & Category/Product Links"
                items={parseJsonList(settingsForm.shop_the_look_json, DEFAULT_SHOP_THE_LOOK)}
                defaultImg="/assets/collections/mini-rebels.jpg"
                recommendedSize={SUGGESTED_MEDIA.LOOK_CARD}
                targetDims={[1000, 1250]}
                showBadgeField
                categories={categories}
                collections={collections}
                products={products}
                onChangeItems={(nextItems) => {
                  setSettingsDirty(true);
                  setSettingsForm({ ...settingsForm, shop_the_look_json: JSON.stringify(nextItems) });
                }}
                onUpload={handleUploadImage}
                onFrameFit={(opts) => setFrameFitter(opts)}
                onPickMedia={openMediaPicker}
              />

              <OptionalShowcaseEditor
                title="Little Explorers Gallery Cards, Banners & Category/Product Links"
                items={parseJsonList(settingsForm.customer_gallery_json, DEFAULT_CUSTOMER_GALLERY)}
                defaultImg="/assets/categories/tshirts.jpg"
                recommendedSize={SUGGESTED_MEDIA.GALLERY_CARD}
                targetDims={[1000, 1250]}
                showBadgeField={false}
                categories={categories}
                collections={collections}
                products={products}
                onChangeItems={(nextItems) => {
                  setSettingsDirty(true);
                  setSettingsForm({ ...settingsForm, customer_gallery_json: JSON.stringify(nextItems) });
                }}
                onUpload={handleUploadImage}
                onFrameFit={(opts) => setFrameFitter(opts)}
                onPickMedia={openMediaPicker}
              />
            </div>
          </div>

          <div className="sticky bottom-3 z-40 flex flex-wrap items-center justify-between gap-3 bg-[#09226C] text-white rounded-2xl px-5 py-3 shadow-xl border border-[#FEB50D]/40">
            <span className="text-xs font-bold">
              {notice ? (
                <span className="text-emerald-300">✓ {notice}</span>
              ) : error ? (
                <span className="text-red-300">⚠ {error}</span>
              ) : settingsDirty || dirtyCategoryIds.length > 0 ? (
                '● Unsaved banner or store settings changes — click Save to publish'
              ) : (
                'All storefront settings & banners loaded'
              )}
            </span>
            <button
              type="submit"
              disabled={settingsSaving}
              className="px-6 py-2 rounded-full bg-[#FEB50D] text-[#09226C] font-extrabold text-xs sm:text-sm cursor-pointer hover:brightness-95 disabled:opacity-60"
            >
              {settingsSaving ? 'Saving Settings & Banners...' : 'Save Store Settings & Banners'}
            </button>
          </div>
        </form>

        {/* Admin Login Security: Change Password & Email (Never display plain-text credentials) */}
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setError('');
            if (pwForm.new_password.length < 8) {
              setError('New admin password must be at least 8 characters long.');
              return;
            }
            if (pwForm.new_password !== pwForm.confirm_password) {
              setError('New password and confirmation do not match.');
              return;
            }
            setPwSaving(true);
            try {
              const res = await apiRequest('/auth/change-password', {
                method: 'POST',
                body: JSON.stringify({
                  current_password: pwForm.current_password,
                  new_email: pwForm.new_email.trim() || undefined,
                  new_password: pwForm.new_password,
                }),
              });
              if (res?.token && res?.user) {
                loginUser(res.token, res.user);
              }
              setPwForm({ current_password: '', new_email: '', new_password: '', confirm_password: '' });
              showToast('Admin password & login credentials updated cleanly!');
            } catch (err) {
              setError(err.message);
            } finally {
              setPwSaving(false);
            }
          }}
          className="mt-6 bg-white rounded-3xl border border-[#09226C]/15 p-6 sm:p-8 space-y-4"
        >
          <div>
            <h2 className="font-display text-2xl text-[#09226C]">Admin Login Security — Change Password</h2>
            <p className="text-xs text-[#09226C]/70">
              Signed in as <span className="font-bold text-[#09226C]">{user?.email}</span>. Change your default admin password before or right after deploying live.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div>
              <label className="block text-xs font-bold mb-1">Current Password *</label>
              <input
                type="password"
                required
                value={pwForm.current_password}
                onChange={(e) => setPwForm({ ...pwForm, current_password: e.target.value })}
                placeholder="Enter your current password"
                className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Admin Email (Optional)</label>
              <input
                type="email"
                value={pwForm.new_email}
                onChange={(e) => setPwForm({ ...pwForm, new_email: e.target.value })}
                placeholder={user?.email || 'admin@mowskids.com'}
                className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">New Password (8+ chars) *</label>
              <input
                type="password"
                required
                minLength={8}
                value={pwForm.new_password}
                onChange={(e) => setPwForm({ ...pwForm, new_password: e.target.value })}
                className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Confirm New Password *</label>
              <input
                type="password"
                required
                minLength={8}
                value={pwForm.confirm_password}
                onChange={(e) => setPwForm({ ...pwForm, confirm_password: e.target.value })}
                className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={pwSaving}
            className="px-6 py-2.5 rounded-full bg-[#09226C] text-white font-bold text-xs cursor-pointer disabled:opacity-60"
          >
            {pwSaving ? 'Updating Password...' : 'Update Admin Password'}
          </button>
        </form>

        {/* Owner Access: Staff Roles & Audit Trail */}
        <div className="mt-6 grid lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-3xl border border-[#09226C]/15 p-6 space-y-4">
            <div>
              <h2 className="font-display text-2xl text-[#09226C]">Admin &amp; Staff Access Roles</h2>
              <p className="text-xs text-[#09226C]/70">
                Staff members can manage products, categories, styles &amp; orders, but cannot touch security settings, passwords, or payment configs.
              </p>
            </div>
            <div className="space-y-2 text-xs">
              {staffList.map((st) => (
                <div key={st.id} className="flex items-center justify-between p-2.5 rounded-xl bg-[#FFF9EB]">
                  <div>
                    <span className="font-bold text-[#09226C]">{st.name}</span>{' '}
                    <span className="text-[#09226C]/70">({st.email})</span>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#09226C] text-white text-[10px] font-bold uppercase">
                    {st.role}
                  </span>
                </div>
              ))}
            </div>
            <div className="pt-2 border-t border-[#09226C]/10 grid sm:grid-cols-2 gap-2 text-xs">
              <input
                placeholder="Staff Name"
                value={staffForm.name}
                onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })}
                className="rounded-xl border border-[#09226C]/20 px-3 py-2"
              />
              <input
                type="email"
                placeholder="Staff Email"
                value={staffForm.email}
                onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
                className="rounded-xl border border-[#09226C]/20 px-3 py-2"
              />
              <input
                type="password"
                placeholder="Password (min 8 chars)"
                value={staffForm.password}
                onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })}
                className="rounded-xl border border-[#09226C]/20 px-3 py-2"
              />
              <button
                type="button"
                onClick={async () => {
                  try {
                    await apiRequest('/admin/staff', { method: 'POST', body: JSON.stringify(staffForm) });
                    setStaffForm({ name: '', email: '', password: '', role: 'staff' });
                    await loadAll();
                    showToast('Staff account added!');
                  } catch (err) {
                    setError(err.message);
                  }
                }}
                className="rounded-xl bg-[#FEB50D] text-[#09226C] font-bold py-2 cursor-pointer"
              >
                + Add Staff Login
              </button>
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-[#09226C]/15 p-6 space-y-3">
            <h2 className="font-display text-2xl text-[#09226C]">Recent Admin Audit Log</h2>
            <div className="space-y-2 max-h-64 overflow-y-auto text-xs">
              {auditLogs.length === 0 ? (
                <p className="text-[#09226C]/65">No recorded admin changes yet.</p>
              ) : (
                auditLogs.map((log, i) => (
                  <div key={i} className="p-2.5 rounded-xl bg-[#FFF9EB]/80 border border-[#09226C]/10 flex justify-between gap-2">
                    <div>
                      <span className="font-bold text-[#09226C]">{log.action}</span> ·{' '}
                      <span className="font-mono">{log.target}</span>
                      {log.details && <span className="text-[#09226C]/70 block">{log.details}</span>}
                    </div>
                    <span className="text-[10px] text-[#09226C]/60 shrink-0 text-right">
                      {log.actor_email}<br />
                      {String(log.created_at || '').slice(0, 16).replace('T', ' ')}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
        </>
      )}

      {/* 7. Coupons */}
      {tab === 'coupons' && (
        <div className="grid md:grid-cols-2 gap-6">
          <form onSubmit={handleAddCoupon} className="bg-white rounded-3xl border border-[#09226C]/10 p-6 space-y-3 h-fit">
            <h2 className="font-display text-2xl text-[#09226C]">Create / Update Coupon</h2>
            <input
              required
              placeholder="Code (e.g. MOWS10, YEAREND20)"
              value={couponForm.code}
              onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value.toUpperCase() })}
              className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-sm uppercase"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={couponForm.discount_type}
                onChange={(e) => setCouponForm({ ...couponForm, discount_type: e.target.value })}
                className="rounded-xl border border-[#09226C]/20 px-3 py-2 text-sm"
              >
                <option value="percent">Percent (%)</option>
                <option value="fixed">Fixed (₹)</option>
              </select>
              <input
                required
                type="number"
                placeholder="Value"
                value={couponForm.discount_value}
                onChange={(e) => setCouponForm({ ...couponForm, discount_value: e.target.value })}
                className="rounded-xl border border-[#09226C]/20 px-3 py-2 text-sm"
              />
            </div>
            <input
              type="number"
              placeholder="Minimum Order Amount (₹)"
              value={couponForm.min_order_amount}
              onChange={(e) => setCouponForm({ ...couponForm, min_order_amount: e.target.value })}
              className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-sm"
            />
            <button type="submit" className="px-6 py-2.5 rounded-full bg-[#09226C] text-white text-xs font-bold cursor-pointer">
              Save Coupon
            </button>
          </form>

          <div className="bg-white rounded-3xl border border-[#09226C]/10 p-6 space-y-3">
            <h2 className="font-display text-2xl text-[#09226C]">Coupons ({coupons.length})</h2>
            {coupons.map((c) => (
              <div key={c.id} className="flex items-center justify-between p-3 rounded-2xl bg-[#FFF9EB] text-sm">
                <div>
                  <span className="font-bold">{c.code}</span>
                  <span className="text-xs text-[#09226C]/70 ml-2">
                    {c.discount_type === 'percent' ? `${c.discount_value}% off` : `${formatINR(c.discount_value)} off`} (Min {formatINR(c.min_order_amount)})
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await apiRequest(`/admin/coupons/${c.id}`, { method: 'PATCH' });
                      loadAll();
                    }}
                    className={`px-2.5 py-0.5 rounded-full text-xs font-bold cursor-pointer ${
                      c.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-200 text-gray-600'
                    }`}
                  >
                    {c.is_active ? 'Active' : 'Paused'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiRequest(`/admin/coupons/${c.id}`, { method: 'DELETE' });
                      loadAll();
                    }}
                    className="text-red-600 text-xs font-bold cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 8. Customers, Reviews, Campaigns & Inbox */}
      {tab === 'engagement' && (
        <div className="space-y-6">
          {/* Offer & New Arrival Broadcaster + Sent History */}
          <div className="grid lg:grid-cols-12 gap-6">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setCampaignSending(true);
                try {
                  const res = await apiRequest('/admin/campaigns/send', {
                    method: 'POST',
                    body: JSON.stringify(campaignForm),
                  });
                  showToast(res.message || 'Campaign processed!');
                  setCampaignForm((prev) => ({ ...prev, subject: '', heading: '', message: '' }));
                  loadAll();
                } catch (err) {
                  setError(err.message);
                } finally {
                  setCampaignSending(false);
                }
              }}
              className="lg:col-span-7 bg-white rounded-3xl border border-[#09226C]/10 p-6 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#09226C]/10 pb-3">
                <div>
                  <h2 className="font-display text-2xl text-[#09226C]">
                    Send Offer &amp; New Arrival Messages
                  </h2>
                  <p className="text-xs text-[#09226C]/65">
                    Broadcast discount offers or new drop announcements directly to customers &amp; Style Club subscribers.{' '}
                    <span className={campaignsData.smtp_configured ? 'text-emerald-700 font-bold' : 'text-amber-700 font-bold'}>
                      ({campaignsData.smtp_configured ? 'SMTP Email Active' : 'Staging Mode — logs campaigns cleanly'})
                    </span>
                  </p>
                </div>
                <div className="flex gap-1.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() =>
                      setCampaignForm((f) => ({
                        ...f,
                        campaign_type: 'offer',
                        subject: 'Special Offer on MOWS Boys Wear — Up to 50% OFF!',
                        heading: 'Exclusive MOWS Offer Just for You!',
                        message: 'Upgrade your little one’s everyday wardrobe with our Korean-inspired tees, cargos & co-ord sets.\nShop today and enjoy extra savings at checkout!',
                        cta_label: 'Shop Offers Now',
                        cta_url: '/shop?on_sale=1',
                      }))
                    }
                    className="px-3 py-1 rounded-full bg-[#FFF4D6] border border-[#FEB50D] font-bold text-[#09226C] cursor-pointer"
                  >
                    Use Offer Template
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setCampaignForm((f) => ({
                        ...f,
                        campaign_type: 'new_arrival',
                        subject: 'Just Landed at MOWS — Fresh Boys Streetwear Drops!',
                        heading: 'Fresh MOWS New Arrivals Are Live!',
                        message: 'New Korean-inspired oversized tees, parachute cargos & cozy co-ords just dropped for boys aged 4–16.\nExplore the latest styles before sizes sell out!',
                        cta_label: 'Explore New Arrivals',
                        cta_url: '/new-arrivals',
                      }))
                    }
                    className="px-3 py-1 rounded-full bg-[#EAF2FA] border border-[#09226C]/20 font-bold text-[#09226C] cursor-pointer"
                  >
                    Use New Arrival Template
                  </button>
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block font-bold mb-1">Campaign Type</label>
                  <select
                    value={campaignForm.campaign_type}
                    onChange={(e) => setCampaignForm({ ...campaignForm, campaign_type: e.target.value })}
                    className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 bg-white"
                  >
                    <option value="offer">Offer / Discount Alert</option>
                    <option value="new_arrival">New Arrival Drop</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Audience</label>
                  <select
                    value={campaignForm.audience}
                    onChange={(e) => setCampaignForm({ ...campaignForm, audience: e.target.value })}
                    className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 bg-white"
                  >
                    <option value="all">All Customers + Subscribers</option>
                    <option value="subscribers">Style Club Subscribers ({engagement.subscribers.length})</option>
                    <option value="customers">Registered Customers ({customers.length})</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Attach Coupon (Optional)</label>
                  <select
                    value={campaignForm.coupon_code}
                    onChange={(e) => setCampaignForm({ ...campaignForm, coupon_code: e.target.value })}
                    className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 bg-white"
                  >
                    <option value="">No Coupon</option>
                    {coupons.filter((c) => c.is_active).map((c) => (
                      <option key={c.id} value={c.code}>
                        {c.code} ({c.discount_type === 'percent' ? `${c.discount_value}%` : `₹${c.discount_value}`} OFF)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-bold mb-1">Email Subject *</label>
                  <input
                    required
                    value={campaignForm.subject}
                    onChange={(e) => setCampaignForm({ ...campaignForm, subject: e.target.value })}
                    placeholder="e.g. Weekend Offer: Flat 20% Off New Arrivals!"
                    className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Banner Headline</label>
                  <input
                    value={campaignForm.heading}
                    onChange={(e) => setCampaignForm({ ...campaignForm, heading: e.target.value })}
                    placeholder="Headline shown inside message"
                    className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2"
                  />
                </div>
              </div>

              <div className="text-xs">
                <label className="block font-bold mb-1">Message Body *</label>
                <textarea
                  required
                  rows={3}
                  value={campaignForm.message}
                  onChange={(e) => setCampaignForm({ ...campaignForm, message: e.target.value })}
                  placeholder="Write your offer details or new arrival highlights..."
                  className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-3 text-xs items-end">
                <DynamicLinkField
                  label="Action Button Destination"
                  value={campaignForm.cta_url}
                  categories={categories}
                  collections={collections}
                  onChange={(val) => setCampaignForm({ ...campaignForm, cta_url: val })}
                />
                <div className="flex gap-2">
                  <input
                    value={campaignForm.cta_label}
                    onChange={(e) => setCampaignForm({ ...campaignForm, cta_label: e.target.value })}
                    placeholder="Button Text (e.g. Shop Now)"
                    className="flex-1 rounded-xl border border-[#09226C]/20 px-3 py-2"
                  />
                  <button
                    type="submit"
                    disabled={campaignSending}
                    className="px-5 py-2 rounded-full bg-[#09226C] text-white font-bold hover:bg-[#FEB50D] hover:text-[#09226C] cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    {campaignSending ? 'Sending...' : 'Send Message'}
                  </button>
                </div>
              </div>
            </form>

            <div className="lg:col-span-5 bg-white rounded-3xl border border-[#09226C]/10 p-6 space-y-3">
              <h3 className="font-display text-2xl text-[#09226C]">
                Sent Campaigns ({campaignsData.campaigns.length})
              </h3>
              {campaignsData.campaigns.length === 0 ? (
                <p className="text-xs text-[#09226C]/65">No offer or new-arrival messages sent yet.</p>
              ) : (
                <div className="space-y-2.5 max-h-80 overflow-y-auto text-xs">
                  {campaignsData.campaigns.map((cm) => (
                    <div key={cm.id} className="p-3 rounded-2xl bg-[#FFF9EB] border border-[#09226C]/10 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2 py-0.5 rounded-full bg-[#FEB50D] text-[#09226C] text-[10px] font-extrabold uppercase">
                          {cm.campaign_type === 'new_arrival' ? 'New Arrival' : 'Offer'}
                        </span>
                        <span className="text-[10px] text-[#09226C]/60">{String(cm.created_at || '').slice(0, 10)}</span>
                      </div>
                      <p className="font-bold text-[#09226C]">{cm.subject}</p>
                      <p className="text-[11px] text-[#09226C]/70">
                        Audience: {cm.audience} · {cm.total_recipients} recipients ({cm.sent_count} emailed · {cm.delivery_mode})
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Product Reviews Moderation Panel */}
          <div className="bg-white rounded-3xl border border-[#09226C]/10 p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-2xl text-[#09226C]">
                  Customer Product Reviews ({adminReviews.length})
                </h2>
                <p className="text-xs text-[#09226C]/65">
                  Add customer reviews with photos on behalf of buyers, or approve/hide submitted reviews anytime.
                </p>
              </div>
              <span className="px-3 py-1 rounded-full bg-[#FFF4D6] text-xs font-bold text-[#09226C]">
                {adminReviews.filter((r) => r.status === 'pending').length} Pending Approval
              </span>
            </div>

            {/* Admin Multi-User Review Creator */}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setAdminReviewSaving(true);
                setError('');
                try {
                  await apiRequest('/admin/reviews', {
                    method: 'POST',
                    body: JSON.stringify(adminReviewForm),
                  });
                  setAdminReviewForm((prev) => ({
                    ...prev,
                    user_name: '',
                    user_email: '',
                    title: '',
                    comment: '',
                    images: [],
                  }));
                  setAdminReviewImgUrlDraft('');
                  await loadAll();
                  showToast('Customer review with images added!');
                } catch (err) {
                  setError(err.message);
                } finally {
                  setAdminReviewSaving(false);
                }
              }}
              className="rounded-2xl border border-[#FEB50D]/60 bg-[#FFFDF8] p-4 space-y-3 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-extrabold uppercase tracking-wider text-[#09226C]">
                  + Add Multi-User Review with Photos (Admin)
                </p>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setAdminReviewForm((f) => ({ ...f, rating: n }))}
                      aria-label={`Admin review ${n} stars`}
                      className={`px-1.5 py-0.5 rounded font-bold cursor-pointer ${
                        n <= Number(adminReviewForm.rating) ? 'text-[#FEB50D] text-sm' : 'text-gray-300 text-sm'
                      }`}
                    >
                      ★
                    </button>
                  ))}
                  <span className="ml-1 font-bold text-[#09226C]">{adminReviewForm.rating}/5</span>
                </div>
              </div>

              <div className="grid sm:grid-cols-4 gap-3">
                <label className="block sm:col-span-2">
                  <span className="font-bold text-[#09226C] block mb-1">Product *</span>
                  <select
                    required
                    value={adminReviewForm.product_id}
                    onChange={(e) => setAdminReviewForm((f) => ({ ...f, product_id: e.target.value }))}
                    className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 bg-white"
                  >
                    <option value="">Select a product...</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.sku || `#${p.id}`})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="font-bold text-[#09226C] block mb-1">Customer Name *</span>
                  <input
                    required
                    value={adminReviewForm.user_name}
                    onChange={(e) => setAdminReviewForm((f) => ({ ...f, user_name: e.target.value }))}
                    placeholder="e.g. Priya Sundaram"
                    className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 bg-white"
                  />
                </label>
                <label className="block">
                  <span className="font-bold text-[#09226C] block mb-1">Review Date</span>
                  <input
                    type="date"
                    value={adminReviewForm.created_at}
                    onChange={(e) => setAdminReviewForm((f) => ({ ...f, created_at: e.target.value }))}
                    className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 bg-white"
                  />
                </label>
              </div>

              <div className="grid sm:grid-cols-3 gap-3">
                <input
                  value={adminReviewForm.title}
                  onChange={(e) => setAdminReviewForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="Headline (e.g. Super soft & holds color after washes!)"
                  className="sm:col-span-2 w-full rounded-xl border border-[#09226C]/20 px-3 py-2 bg-white"
                />
                <input
                  type="email"
                  value={adminReviewForm.user_email}
                  onChange={(e) => setAdminReviewForm((f) => ({ ...f, user_email: e.target.value }))}
                  placeholder="Customer email (optional)"
                  className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 bg-white"
                />
              </div>

              <textarea
                required
                rows={2}
                value={adminReviewForm.comment}
                onChange={(e) => setAdminReviewForm((f) => ({ ...f, comment: e.target.value }))}
                placeholder="Write customer feedback (fabric feel, fit for age, print quality)..."
                className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 bg-white"
              />

              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="px-3 py-1.5 rounded-full bg-[#09226C] text-white font-bold cursor-pointer hover:bg-[#FEB50D] hover:text-[#09226C] transition">
                    + Upload Review Images (up to 6)
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      disabled={(adminReviewForm.images?.length || 0) >= 6}
                      className="hidden"
                      onChange={async (e) => {
                        const files = Array.from(e.target.files || []).slice(0, 6 - (adminReviewForm.images?.length || 0));
                        e.target.value = '';
                        for (const file of files) {
                          await handleUploadImage(
                            file,
                            'reviews',
                            (url) =>
                              setAdminReviewForm((f) => ({
                                ...f,
                                images: [...(f.images || []), url].slice(0, 6),
                              })),
                            true
                          );
                        }
                      }}
                    />
                  </label>
                  <input
                    value={adminReviewImgUrlDraft}
                    onChange={(e) => setAdminReviewImgUrlDraft(e.target.value)}
                    placeholder="Or paste image URL & click Add..."
                    className="flex-1 min-w-44 rounded-xl border border-[#09226C]/20 px-3 py-1.5 bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const u = adminReviewImgUrlDraft.trim();
                      if (!u) return;
                      setAdminReviewForm((f) => ({ ...f, images: [...(f.images || []), u].slice(0, 6) }));
                      setAdminReviewImgUrlDraft('');
                    }}
                    className="px-3 py-1.5 rounded-full border border-[#09226C]/25 font-bold text-[#09226C] bg-white hover:bg-[#FFF4D6] cursor-pointer"
                  >
                    + Add URL
                  </button>
                </div>

                {(adminReviewForm.images?.length || 0) > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {adminReviewForm.images.map((url, idx) => (
                      <div key={url + idx} className="relative w-14 h-14 rounded-xl overflow-hidden border border-[#09226C]/15 bg-white">
                        <img src={url} alt={`Admin review attachment ${idx + 1}`} className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() =>
                            setAdminReviewForm((f) => ({
                              ...f,
                              images: (f.images || []).filter((_, i) => i !== idx),
                            }))
                          }
                          aria-label="Remove attachment"
                          className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/70 text-white text-[10px] flex items-center justify-center cursor-pointer"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-4">
                  <label className="inline-flex items-center gap-1.5 font-semibold text-[#09226C] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(adminReviewForm.verified_purchase)}
                      onChange={(e) => setAdminReviewForm((f) => ({ ...f, verified_purchase: e.target.checked }))}
                      className="accent-[#09226C]"
                    />
                    Show &ldquo;Verified Purchase&rdquo; Badge
                  </label>
                  <select
                    value={adminReviewForm.status}
                    onChange={(e) => setAdminReviewForm((f) => ({ ...f, status: e.target.value }))}
                    className="rounded-xl border border-[#09226C]/20 px-2.5 py-1 bg-white font-semibold text-[#09226C]"
                  >
                    <option value="approved">Publish Immediately</option>
                    <option value="pending">Save as Pending</option>
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={adminReviewSaving}
                  className="px-5 py-2 rounded-full bg-[#09226C] text-white font-bold hover:bg-[#FEB50D] hover:text-[#09226C] cursor-pointer disabled:opacity-50"
                >
                  {adminReviewSaving ? 'Saving Review...' : 'Add Customer Review'}
                </button>
              </div>
            </form>

            {adminReviews.length === 0 ? (
              <p className="text-xs text-[#09226C]/65">No customer reviews submitted yet.</p>
            ) : (
              <div className="grid md:grid-cols-2 gap-3 text-xs max-h-96 overflow-y-auto pr-1">
                {adminReviews.map((rev) => (
                  <div key={rev.id} className="p-3.5 rounded-2xl bg-[#FFFDF8] border border-[#09226C]/12 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#09226C]">
                        {rev.product_name} · {'★'.repeat(Number(rev.rating || 5))}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          rev.status === 'approved'
                            ? 'bg-emerald-100 text-emerald-700'
                            : rev.status === 'pending'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {rev.status}
                      </span>
                    </div>
                    {rev.title && <p className="font-semibold text-[#09226C]">{rev.title}</p>}
                    <p className="text-[#09226C]/80">{rev.comment}</p>
                    {Array.isArray(rev.images) && rev.images.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {rev.images.map((imgUrl, idx) => (
                          <img
                            key={imgUrl + idx}
                            src={imgUrl}
                            alt={`Review photo ${idx + 1}`}
                            className="w-11 h-11 rounded-lg object-cover border border-[#09226C]/15 bg-white"
                          />
                        ))}
                      </div>
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-[#09226C]/65">
                      <span>By {rev.user_name} ({rev.order_number})</span>
                      <div className="flex gap-1.5">
                        {rev.status !== 'approved' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await apiRequest(`/admin/reviews/${rev.id}`, {
                                method: 'PATCH',
                                body: JSON.stringify({ status: 'approved' }),
                              });
                              loadAll();
                              showToast('Review approved & published!');
                            }}
                            className="px-2.5 py-0.5 rounded-full bg-emerald-600 text-white font-bold cursor-pointer"
                          >
                            Approve
                          </button>
                        )}
                        {rev.status === 'approved' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await apiRequest(`/admin/reviews/${rev.id}`, {
                                method: 'PATCH',
                                body: JSON.stringify({ status: 'rejected' }),
                              });
                              loadAll();
                              showToast('Review hidden from storefront.');
                            }}
                            className="px-2.5 py-0.5 rounded-full bg-amber-500 text-white font-bold cursor-pointer"
                          >
                            Hide
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={async () => {
                            if (!confirm('Delete this review?')) return;
                            await apiRequest(`/admin/reviews/${rev.id}`, { method: 'DELETE' });
                            loadAll();
                          }}
                          className="px-2 py-0.5 rounded-full text-red-600 border border-red-200 font-bold cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid lg:grid-cols-3 gap-6">
          <div className="bg-white rounded-3xl border border-[#09226C]/10 p-6 space-y-3">
            <h2 className="font-display text-2xl text-[#09226C]">Customers ({customers.length})</h2>
            {customers.length === 0 ? (
              <p className="text-xs text-[#09226C]/65">No registered customers yet.</p>
            ) : (
              <div className="space-y-2 max-h-96 overflow-y-auto text-xs">
                {customers.map((cu) => (
                  <div key={cu.id} className="p-3 rounded-xl bg-[#FFF9EB] space-y-1">
                    <div className="flex items-center justify-between gap-2 font-bold">
                      <span className="inline-flex items-center gap-1.5">
                        {cu.name}
                        {Number(cu.email_verified) === 1 && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold">
                            OTP Verified
                          </span>
                        )}
                      </span>
                      <span>{formatINR(cu.total_spent)}</span>
                    </div>
                    <p className="text-[#09226C]/70">
                      {cu.email}{cu.phone ? ` · ${cu.phone}` : ''} · {cu.order_count} orders
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-3xl border border-[#09226C]/10 p-6 space-y-3">
            <div className="flex justify-between items-center">
              <h2 className="font-display text-2xl text-[#09226C]">
                Style Club ({engagement.subscribers.length})
              </h2>
              {engagement.subscribers.length > 0 && (
                <button
                  type="button"
                  onClick={exportSubscribersCsv}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#FFF4D6] text-xs font-bold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> CSV
                </button>
              )}
            </div>
            <div className="space-y-2 max-h-96 overflow-y-auto text-sm">
              {engagement.subscribers.map((s) => (
                <div key={s.id} className="p-2.5 rounded-xl bg-[#FFF9EB] flex justify-between text-xs">
                  <span className="font-medium">{s.email}</span>
                  <span className="text-[#09226C]/60">{s.created_at}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-[#09226C]/10 p-6 space-y-3">
            <h2 className="font-display text-2xl text-[#09226C]">
              Inbox ({engagement.messages.length})
            </h2>
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {engagement.messages.map((m) => (
                <div key={m.id} className="p-3.5 rounded-2xl bg-[#FFF9EB] text-xs space-y-1.5">
                  <div className="flex justify-between font-bold">
                    <span>{m.name}</span>
                    <select
                      value={m.status}
                      onChange={async (e) => {
                        await apiRequest(`/admin/messages/${m.id}`, {
                          method: 'PATCH',
                          body: JSON.stringify({ status: e.target.value }),
                        });
                        loadAll();
                      }}
                      className="rounded-full border border-[#09226C]/20 px-2 py-0.5 text-[10px] uppercase bg-white"
                    >
                      <option value="new">New</option>
                      <option value="read">Read</option>
                      <option value="replied">Replied</option>
                    </select>
                  </div>
                  <p className="text-[#09226C]/65">{m.email} {m.phone ? `· ${m.phone}` : ''}</p>
                  <p className="font-semibold">{m.subject}</p>
                  <p className="text-[#09226C]/85">{m.message}</p>
                </div>
              ))}
            </div>
          </div>
          </div>
        </div>
      )}

      {/* Bulk CSV Product Import Modal */}
      {csvModalOpen &&
        createPortal(
          <div className="fixed inset-0 z-[999] bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4">
            <form
              onSubmit={handleImportProductsCsv}
              className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl border border-[#09226C]/15"
            >
              <div className="px-6 py-4 border-b border-[#09226C]/10 flex items-center justify-between">
                <h2 className="font-display text-2xl text-[#09226C]">Bulk Import Products (CSV)</h2>
                <button
                  type="button"
                  onClick={() => setCsvModalOpen(false)}
                  className="p-1.5 rounded-full hover:bg-[#FFF9EB] text-[#09226C] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-6 space-y-4 overflow-y-auto text-xs">
                <p className="text-[#09226C]/75">
                  Paste CSV rows or load a `.csv` file. Matching SKUs update cleanly without duplicating products; use pipe (`|`) for variant sizes, stocks &amp; prices (`4-8Y|9-12Y|13-16Y`).
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadCsvTemplate}
                    className="px-3.5 py-1.5 rounded-full bg-[#FFF4D6] border border-[#FEB50D] font-bold text-[#09226C] cursor-pointer"
                  >
                    Download Sample CSV Template
                  </button>
                  <label className="px-3.5 py-1.5 rounded-full bg-[#09226C] text-white font-bold cursor-pointer">
                    Choose .CSV File
                    <input
                      type="file"
                      accept=".csv,text/csv"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        setCsvText(await file.text());
                      }}
                    />
                  </label>
                </div>
                <textarea
                  rows={8}
                  required
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  placeholder="sku,name,category,collection_slug,mrp,price,..."
                  className="w-full rounded-2xl border border-[#09226C]/20 p-3 font-mono text-[11px] bg-[#FFFDF8]"
                />
                {csvReport && (
                  <div className="rounded-2xl border border-[#09226C]/15 bg-[#FFF9EB] p-3.5 space-y-2">
                    <p className="font-bold text-[#09226C]">
                      Result: {csvReport.created} created · {csvReport.updated} updated · {csvReport.errors?.length || 0} errors
                    </p>
                    {csvReport.errors?.length > 0 && (
                      <ul className="space-y-1 text-red-700 max-h-32 overflow-y-auto">
                        {csvReport.errors.map((er, i) => (
                          <li key={i}>
                            Row {er.row} ({er.sku}): {er.message}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
              <div className="px-6 py-4 border-t border-[#09226C]/10 flex justify-end gap-2 bg-[#FFF9EB]/50">
                <button
                  type="button"
                  onClick={() => setCsvModalOpen(false)}
                  className="px-5 py-2 rounded-full border border-[#09226C]/25 bg-white text-xs font-bold cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 rounded-full bg-[#FEB50D] text-[#09226C] text-xs font-bold cursor-pointer"
                >
                  Run CSV Import
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}

      {/* Media Library & Interactive Media Picker Modal */}
      {mediaModalOpen &&
        createPortal(
          <div className="fixed inset-0 z-[1010] bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-5xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl border border-[#09226C]/15">
              <div className="px-6 py-4 border-b border-[#09226C]/10 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl text-[#09226C]">
                    {mediaPickerTarget ? `Select Image — ${mediaPickerTarget.label}` : `Cloud Media Library (${mediaLibrary.length})`}
                  </h2>
                  <p className="text-[11px] text-[#09226C]/65">
                    {mediaPickerTarget
                      ? 'Click "Use Image" on any uploaded photo, or upload a new file right here.'
                      : 'Search, filter, upload, copy URLs, or see where each cloud image is used across MOWS.'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#09226C] text-white text-xs font-bold cursor-pointer hover:bg-[#FEB50D] hover:text-[#09226C] transition">
                    <Upload className="w-3.5 h-3.5" />
                    <span>+ Upload Image</span>
                    <input
                      type="file"
                      accept="image/*,.svg"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (!f) return;
                        const targetFolder = mediaFolderFilter !== 'all' ? mediaFolderFilter : mediaPickerTarget?.folder || 'uploads';
                        await handleUploadImage(
                          f,
                          targetFolder,
                          async (url) => {
                            if (mediaPickerTarget) {
                              mediaPickerTarget.onSelect(url);
                              setMediaModalOpen(false);
                              setMediaPickerTarget(null);
                            } else {
                              await loadMediaItems(mediaFolderFilter, mediaSearch);
                            }
                          },
                          targetFolder === 'brand' || targetFolder === 'reviews'
                        );
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setMediaModalOpen(false);
                      setMediaPickerTarget(null);
                    }}
                    className="p-1.5 rounded-full hover:bg-[#FFF9EB] text-[#09226C] cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="px-6 py-3 border-b border-[#09226C]/10 bg-[#FFF9EB]/50 flex flex-wrap items-center gap-2">
                <input
                  value={mediaSearch}
                  onChange={(e) => {
                    const val = e.target.value;
                    setMediaSearch(val);
                    loadMediaItems(mediaFolderFilter, val);
                  }}
                  placeholder="Search filename, folder, or /api/media/..."
                  className="flex-1 min-w-48 rounded-xl border border-[#09226C]/20 px-3 py-1.5 text-xs bg-white"
                />
                <div className="flex flex-wrap gap-1.5">
                  {['all', 'banners', 'products', 'colors', 'categories', 'collections', 'subcategories', 'brand', 'reviews'].map((fld) => (
                    <button
                      key={fld}
                      type="button"
                      onClick={() => {
                        setMediaFolderFilter(fld);
                        loadMediaItems(fld, mediaSearch);
                      }}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold capitalize cursor-pointer ${
                        mediaFolderFilter === fld
                          ? 'bg-[#09226C] text-white'
                          : 'bg-white border border-[#09226C]/15 text-[#09226C] hover:bg-[#FFF4D6]'
                      }`}
                    >
                      {fld}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-6 overflow-y-auto flex-1">
                {mediaLoading ? (
                  <p className="text-xs text-[#09226C]/65 text-center py-8">Loading Media Library...</p>
                ) : mediaLibrary.length === 0 ? (
                  <p className="text-xs text-[#09226C]/65 text-center py-8">
                    No matching images found in this folder. Upload an image above or switch to &ldquo;All&rdquo;.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
                    {mediaLibrary.map((m) => (
                      <div key={m.id} className="rounded-2xl border border-[#09226C]/12 p-2 bg-[#FFF9EB]/50 space-y-1.5 text-[10px] flex flex-col justify-between">
                        <div className="space-y-1">
                          <img src={m.url} alt={m.original_name} className="w-full aspect-square object-cover rounded-xl bg-white" />
                          <div className="flex items-center justify-between gap-1">
                            <span className="px-1.5 py-0.2 rounded bg-white border border-[#09226C]/15 font-bold text-[#09226C] uppercase text-[9px]">
                              {m.folder || 'uploads'}
                            </span>
                            <span className="text-[#09226C]/55">{Math.max(1, Math.round((m.size || 0) / 1024))} KB</span>
                          </div>
                          <p className="font-bold truncate text-[#09226C]" title={m.original_name || m.url}>
                            {m.original_name || m.url}
                          </p>
                          {Array.isArray(m.used_in) && m.used_in.length > 0 && (
                            <p className="text-[9px] text-emerald-700 font-semibold truncate" title={m.used_in.join(', ')}>
                              ✓ Used: {m.used_in[0]}
                              {m.used_in.length > 1 ? ` +${m.used_in.length - 1}` : ''}
                            </p>
                          )}
                        </div>
                        <div className="flex justify-between items-center gap-1 pt-1">
                          {mediaPickerTarget ? (
                            <button
                              type="button"
                              onClick={() => {
                                mediaPickerTarget.onSelect(m.url);
                                setMediaModalOpen(false);
                                setMediaPickerTarget(null);
                                showToast(`Selected ${m.original_name || m.url}`);
                              }}
                              className="flex-1 px-2 py-1 rounded-lg bg-[#FEB50D] text-[#09226C] font-extrabold cursor-pointer hover:brightness-95"
                            >
                              Use Image
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(m.url);
                                showToast(`Copied ${m.url}`);
                              }}
                              className="px-2 py-1 rounded bg-[#09226C] text-white font-bold cursor-pointer"
                            >
                              Copy URL
                            </button>
                          )}
                          {isOwner && !mediaPickerTarget && (
                            <button
                              type="button"
                              onClick={async () => {
                                const warn = m.used_in?.length
                                  ? `Warning: this image is currently used in ${m.used_in.join(', ')}. Delete anyway?`
                                  : 'Delete this uploaded image?';
                                if (!confirm(warn)) return;
                                await apiRequest(`/admin/media/${m.id}`, { method: 'DELETE' });
                                loadMediaItems(mediaFolderFilter, mediaSearch);
                              }}
                              className="text-red-600 font-bold cursor-pointer px-1"
                            >
                              Del
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Subcategory Product-Photo Picker Modal */}
      {subImgPickerTarget &&
        createPortal(
          <div className="fixed inset-0 z-[1015] bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[85vh] flex flex-col overflow-hidden shadow-2xl border border-[#09226C]/15">
              <div className="px-6 py-4 border-b border-[#09226C]/10 flex items-center justify-between">
                <div>
                  <h2 className="font-display text-2xl text-[#09226C]">
                    Pick Photo from {subImgPickerTarget.title} Products
                  </h2>
                  <p className="text-xs text-[#09226C]/65">
                    Updates only this subcategory card — does not modify product galleries.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSubImgPickerTarget(null)}
                  className="p-1.5 rounded-full hover:bg-[#FFF9EB] text-[#09226C] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-6 overflow-y-auto grid grid-cols-2 sm:grid-cols-4 gap-3">
                {subImgPickerTarget.productImages.map((pi, idx) => (
                  <button
                    key={`${pi.image_url}-${idx}`}
                    type="button"
                    onClick={() => {
                      subImgPickerTarget.onSelect(pi.image_url);
                      setSubImgPickerTarget(null);
                      showToast(`Subcategory card photo updated from ${pi.product_name}`);
                    }}
                    className="group rounded-2xl border border-[#09226C]/12 p-2 bg-[#FFFDF8] hover:border-[#09226C] hover:bg-[#FFF9EB] text-left cursor-pointer space-y-1.5"
                  >
                    <img src={pi.image_url} alt={pi.product_name} className="w-full aspect-[4/5] object-cover object-top rounded-xl bg-white" />
                    <p className="text-[11px] font-bold text-[#09226C] truncate">{pi.product_name}</p>
                    <span className="inline-block px-2 py-0.5 rounded-full bg-[#FEB50D] text-[#09226C] text-[10px] font-bold">
                      Select Photo
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>,
          document.body
        )}
      {frameFitter && (
        <ImageFrameFitterModal
          config={frameFitter}
          onClose={() => setFrameFitter(null)}
          onSaveFile={async (file, folder) => {
            await handleUploadImage(file, folder || frameFitter.folder || 'banners', frameFitter.onApply, true);
          }}
        />
      )}
    </div>
  );
}
