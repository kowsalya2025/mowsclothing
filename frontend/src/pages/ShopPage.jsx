import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { ArrowUpDown, Check, ChevronLeft, ChevronRight, ChevronUp, Feather, Filter, Gem, Search, ShieldCheck, SlidersHorizontal, Smile, X } from 'lucide-react';
import { apiRequest, formatINR } from '../lib/api';
import {
  DEFAULT_AGE_CATEGORIES,
  DEFAULT_CUSTOMER_GALLERY,
  DEFAULT_GENDER_OPTIONS,
  DEFAULT_SHOP_FILTER_HIERARCHY,
  DEFAULT_SHOP_INLINE_FILTERS,
  DEFAULT_SHOP_THE_LOOK,
  DEFAULT_SUBCATEGORY_SHOWCASE,
  extractActiveBannerItems,
  extractActiveBannerUrls,
  FALLBACK_PRODUCTS,
  normalizeCategorySlug,
  parseJsonList,
  resolveBannerDestinationLink,
  resolveShopFilterHierarchy,
  resolveShopInlineFilters,
} from '../lib/fallbackData';
import { useStore } from '../context/StoreContext';
import ProductCard from '../components/ProductCard';
import HoverImageCarousel from '../components/HoverImageCarousel';
import SeoHead from '../components/SeoHead';
import { MowsBrushStroke, MowsThreeSparks, MowsYellowCrown } from '../components/MowsMotionElements';

const PRICE_RANGES = [
  { label: 'All Prices', min: '', max: '' },
  { label: 'Under ₹800', min: '', max: '799' },
  { label: '₹800 – ₹1,200', min: '800', max: '1200' },
  { label: 'Above ₹1,200', min: '1201', max: '' },
];

function getCategoryShowcaseKey(category = '') {
  const s = category.toLowerCase();
  if (s.includes('t-shirt') || s.includes('tshirt')) return 'tshirts';
  if (s.includes('bottom') || s.includes('cargo') || s.includes('jogger') || s.includes('short')) return 'bottoms';
  if (s.includes('co-ord') || s.includes('coord') || s.includes('set')) return 'coords';
  if (s.includes('hoodie') || s.includes('sweatshirt')) return 'hoodies';
  return null;
}

export default function ShopPage({ mode = 'all' }) {
  const { slug: collectionParam } = useParams();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { collections, categories, subcategoryShowcase, settings, sectionPreviews, catalogRules, recentlyPurchased, featuredStyles, cartCount, cartSavings, setCartOpen, loading: storeLoading, recordSearchQuery } = useStore();

  const [products, setProducts] = useState([]);
  const [facets, setFacets] = useState({
    categories: [],
    collections: [],
    sizes: [],
    colors: [],
    fit_types: [],
    sleeve_types: [],
    neck_styles: [],
    genders: [],
    age_categories: [],
  });
  const [pagination, setPagination] = useState({ page: 1, total_pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [mobileSortOpen, setMobileSortOpen] = useState(false);
  const [showAllInlineColors, setShowAllInlineColors] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);

  useEffect(() => {
    const onScroll = () => setShowScrollTop(window.scrollY > 280);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const selectedCollection = collectionParam || searchParams.get('collection') || '';
  const selectedCategory = searchParams.get('category') || '';
  const selectedSub = searchParams.get('sub') || '';
  const selectedOfferIds = searchParams.get('offer_ids') || '';
  const isOnSaleOnly = searchParams.get('on_sale') === '1';
  const minDiscount = searchParams.get('min_discount') || '';
  const maxDiscount = searchParams.get('max_discount') || '';
  const offerTitle = searchParams.get('offer_title') || '';
  const offerBannerImg = searchParams.get('offer_banner') || '';
  const showcaseKeyParam = searchParams.get('showcase') || '';
  const showcaseIdxParam = searchParams.get('showcase_idx') || '';
  const selectedSize = searchParams.get('size') || '';
  const selectedAgeGroup = searchParams.get('age_group') || '';
  const selectedGender = searchParams.get('gender') || '';
  const inStockOnly = searchParams.get('in_stock') === '1';
  const selectedColor = searchParams.get('color') || '';
  const selectedFit = searchParams.get('fit_type') || '';
  const selectedSleeve = searchParams.get('sleeve_type') || '';
  const selectedNeck = searchParams.get('neck_style') || '';
  const minPrice = searchParams.get('min_price') || '';
  const maxPrice = searchParams.get('max_price') || '';
  const sort = searchParams.get('sort') || 'newest';
  const search = searchParams.get('search') || '';
  const page = Number(searchParams.get('page') || 1);

  const isOfferLanding = Boolean(selectedOfferIds || isOnSaleOnly || minDiscount || maxDiscount);
  const isScopedCategoryOrStyle = Boolean(selectedCategory || selectedCollection || isOfferLanding || mode !== 'all');
  const showcaseKey = getCategoryShowcaseKey(selectedCategory);
  const showcaseOverrides = useMemo(() => {
    if (!settings.subcategory_showcase_json) return null;
    try {
      const parsed = JSON.parse(settings.subcategory_showcase_json);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch {
      return null;
    }
  }, [settings.subcategory_showcase_json]);
  const baseShowcase = showcaseKey ? DEFAULT_SUBCATEGORY_SHOWCASE[showcaseKey] : null;
  const serverShowcase = showcaseKey ? subcategoryShowcase?.[showcaseKey] : null;
  const mergedSubcards = (
    Array.isArray(serverShowcase?.subcategories)
      ? serverShowcase.subcategories
      : Array.isArray(showcaseOverrides?.[showcaseKey]?.subcategories)
      ? showcaseOverrides[showcaseKey].subcategories
      : baseShowcase?.subcategories || []
  ).filter((sc) => sc && sc.enabled !== false && (sc.active_count === undefined || Number(sc.active_count) > 0));
  const showcase = baseShowcase
    ? {
        ...baseShowcase,
        ...(serverShowcase || {}),
        ...(showcaseOverrides?.[showcaseKey] || {}),
        subcategories: mergedSubcards,
      }
    : null;

  useEffect(() => {
    let active = true;
    setLoading(true);

    const qs = new URLSearchParams();
    if (selectedCollection) qs.set('collection', selectedCollection);
    if (selectedCategory) qs.set('category', selectedCategory);
    if (selectedSub) qs.set('sub', selectedSub);
    if (selectedOfferIds) qs.set('offer_ids', selectedOfferIds);
    if (isOnSaleOnly) qs.set('on_sale', '1');
    if (minDiscount) qs.set('min_discount', minDiscount);
    if (maxDiscount) qs.set('max_discount', maxDiscount);
    if (selectedSize) qs.set('size', selectedSize);
    if (selectedAgeGroup) qs.set('age_group', selectedAgeGroup);
    if (selectedGender) qs.set('gender', selectedGender);
    if (inStockOnly) qs.set('in_stock', '1');
    if (selectedColor) qs.set('color', selectedColor);
    if (selectedFit) qs.set('fit_type', selectedFit);
    if (selectedSleeve) qs.set('sleeve_type', selectedSleeve);
    if (selectedNeck) qs.set('neck_style', selectedNeck);
    if (minPrice) qs.set('min_price', minPrice);
    if (maxPrice) qs.set('max_price', maxPrice);
    if (sort) qs.set('sort', sort);
    if (search) {
      qs.set('search', search);
      if (search.trim().length >= 2) recordSearchQuery(search.trim());
    }
    if (mode === 'new-arrivals') qs.set('new_arrivals', '1');
    if (mode === 'best-sellers') qs.set('best_sellers', '1');
    qs.set('page', String(page));

    apiRequest(`/products?${qs.toString()}`)
      .then((data) => {
        if (!active) return;
        setProducts(data.items || []);
        setFacets({
          categories: data.facets?.categories || [],
          collections: data.facets?.collections || [],
          sizes: data.facets?.sizes || [],
          colors: data.facets?.colors || [],
          fit_types: data.facets?.fit_types || [],
          sleeve_types: data.facets?.sleeve_types || [],
          neck_styles: data.facets?.neck_styles || [],
          genders: data.facets?.genders || [],
          age_categories: data.facets?.age_categories || [],
        });
        setPagination(data.pagination || { page: 1, total_pages: 1, total: 0 });
      })
      .catch(() => {
        if (!active) return;
        let filtered = [...FALLBACK_PRODUCTS];
        if (selectedCollection) filtered = filtered.filter((p) => p.collection_slug === selectedCollection);
        if (selectedOfferIds) {
          const idSet = new Set(selectedOfferIds.split(',').map((n) => Number(n.trim())).filter(Boolean));
          filtered = filtered.filter((p) => idSet.has(Number(p.id)));
        }
        if (isOnSaleOnly) {
          filtered = filtered.filter((p) => p.compare_at_price && Number(p.compare_at_price) > Number(p.price));
        }
        if (selectedCategory) {
          const catL = selectedCategory.toLowerCase();
          filtered = filtered.filter((p) =>
            catL === 't-shirts'
              ? p.category.toLowerCase().includes('t-shirt')
              : catL === 'bottoms'
              ? ['cargo pants', 'joggers', 'shorts'].includes(p.category.toLowerCase())
              : p.category.toLowerCase().includes(catL)
          );
        }
        if (selectedSub) {
          const subL = selectedSub.toLowerCase();
          filtered = filtered.filter(
            (p) =>
              p.category.toLowerCase().includes(subL) ||
              (p.fit_type || '').toLowerCase().includes(subL) ||
              p.name.toLowerCase().includes(subL)
          );
        }
        if (selectedSize) filtered = filtered.filter((p) => p.sizes.includes(selectedSize));
        if (search) {
          const q = search.toLowerCase();
          filtered = filtered.filter((p) => p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q));
        }
        setProducts(filtered);
        setPagination({ page: 1, total_pages: 1, total: filtered.length });
      })
      .finally(() => active && setLoading(false));

    return () => {
      active = false;
    };
  }, [
    selectedCollection,
    selectedCategory,
    selectedSub,
    selectedOfferIds,
    isOnSaleOnly,
    minDiscount,
    maxDiscount,
    selectedSize,
    selectedAgeGroup,
    selectedGender,
    inStockOnly,
    selectedColor,
    selectedFit,
    selectedSleeve,
    selectedNeck,
    minPrice,
    maxPrice,
    sort,
    search,
    page,
    mode,
  ]);

  const updateFilter = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') {
      next.delete('page');
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    setSearchParams(next);
  };

  const applyPriceRange = (min, max) => {
    const next = new URLSearchParams(searchParams);
    if (min) next.set('min_price', min);
    else next.delete('min_price');
    if (max) next.set('max_price', max);
    else next.delete('max_price');
    next.delete('page');
    setSearchParams(next);
  };

  const clearAttributeFilters = () => {
    const next = new URLSearchParams();
    if (selectedCategory) next.set('category', selectedCategory);
    if (selectedCollection && !collectionParam) next.set('collection', selectedCollection);
    if (selectedOfferIds) next.set('offer_ids', selectedOfferIds);
    if (isOnSaleOnly) next.set('on_sale', '1');
    if (minDiscount) next.set('min_discount', minDiscount);
    if (maxDiscount) next.set('max_discount', maxDiscount);
    if (offerTitle) next.set('offer_title', offerTitle);
    if (offerBannerImg) next.set('offer_banner', offerBannerImg);
    if (showcaseKeyParam) next.set('showcase', showcaseKeyParam);
    if (showcaseIdxParam !== '') next.set('showcase_idx', showcaseIdxParam);
    if (sort !== 'newest') next.set('sort', sort);
    setSearchParams(next);
  };

  const activeCollectionObj = collections.find((c) => c.slug === selectedCollection);
  const activeCategoryObj = categories.find((c) => {
    if (selectedCategory) {
      const targetSlug = normalizeCategorySlug(selectedCategory);
      return (
        normalizeCategorySlug(c.slug || c.name) === targetSlug ||
        c.name.toLowerCase() === selectedCategory.toLowerCase() ||
        (c.slug || '').toLowerCase() === selectedCategory.toLowerCase() ||
        (c.link_url || '').includes(encodeURIComponent(selectedCategory)) ||
        (c.link_url || '').includes(`category=${selectedCategory}`)
      );
    }
    if (selectedCollection) {
      return (
        (c.link_url || '').endsWith(`/collections/${selectedCollection}`) ||
        (activeCollectionObj && c.name.toLowerCase() === activeCollectionObj.name.toLowerCase())
      );
    }
    return false;
  });

  const bannerSlides = useMemo(() => {
    const hasJsonArray = (raw) => {
      if (!raw) return false;
      try {
        return Array.isArray(typeof raw === 'string' ? JSON.parse(raw) : raw);
      } catch {
        return false;
      }
    };
    const wrapUrl = (url) => ({ url, desktop_image: url, mobile_image: url, alt_text: '', focal_point: 'center' });

    if (showcaseKeyParam === 'recent') {
      if (hasJsonArray(settings.recent_banners_json)) {
        return extractActiveBannerItems(settings.recent_banners_json, 8);
      }
      return [];
    } else if (showcaseKeyParam === 'look') {
      const looks = parseJsonList(settings.shop_the_look_json, DEFAULT_SHOP_THE_LOOK);
      const item = looks[Number(showcaseIdxParam)] || looks.find((x) => String(x.id) === showcaseIdxParam);
      if (hasJsonArray(item?.banner_images_json)) {
        return extractActiveBannerItems(item?.banner_images_json, 8);
      }
      return [];
    } else if (showcaseKeyParam === 'gallery') {
      const gallery = parseJsonList(settings.customer_gallery_json, DEFAULT_CUSTOMER_GALLERY);
      const item = gallery[Number(showcaseIdxParam)] || gallery.find((x) => String(x.id) === showcaseIdxParam);
      if (hasJsonArray(item?.banner_images_json)) {
        return extractActiveBannerItems(item?.banner_images_json, 8);
      }
      return [];
    }

    if (activeCollectionObj) {
      if (hasJsonArray(activeCollectionObj.banner_images_json)) {
        return extractActiveBannerItems(activeCollectionObj.banner_images_json, 8);
      }
      return activeCollectionObj.banner_image_url ? [wrapUrl(activeCollectionObj.banner_image_url)] : [];
    }

    if (activeCategoryObj) {
      if (hasJsonArray(activeCategoryObj.banner_images_json)) {
        return extractActiveBannerItems(activeCategoryObj.banner_images_json, 8);
      }
      return activeCategoryObj.banner_image_url ? [wrapUrl(activeCategoryObj.banner_image_url)] : [];
    }

    if (selectedCategory || selectedCollection) {
      return [];
    }

    if (offerBannerImg) return [wrapUrl(offerBannerImg)];
    if (isOfferLanding) return [wrapUrl('/assets/theme/mega-sale-banner.png')];
    if (mode === 'new-arrivals') return [wrapUrl('/assets/banners/home-new-arrivals-wide.jpg')];
    if (mode === 'best-sellers') return [wrapUrl('/assets/banners/col-vibe-tribe.jpg')];
    return [];
  }, [
    activeCollectionObj,
    activeCategoryObj,
    selectedCategory,
    selectedCollection,
    mode,
    isOfferLanding,
    offerBannerImg,
    showcaseKeyParam,
    showcaseIdxParam,
    settings,
  ]);

  const [bannerIdx, setBannerIdx] = useState(0);
  const [bannerHovered, setBannerHovered] = useState(false);
  const [hoveredSubCard, setHoveredSubCard] = useState(null);

  useEffect(() => {
    setBannerIdx(0);
  }, [selectedCategory, selectedCollection, selectedOfferIds, isOnSaleOnly, mode]);

  useEffect(() => {
    if (bannerSlides.length <= 1) return undefined;
    const hasLinkedBanner = bannerSlides.some((s) =>
      Boolean(resolveBannerDestinationLink(s?.link_url || s?.primary_btn_link || ''))
    );
    if (bannerHovered) {
      if (hasLinkedBanner) return undefined;
      let repeatTimer = null;
      const firstTimer = setTimeout(() => {
        setBannerIdx((prev) => (prev + 1) % bannerSlides.length);
        repeatTimer = setInterval(() => {
          setBannerIdx((prev) => (prev + 1) % bannerSlides.length);
        }, 1800);
      }, 450);
      return () => {
        clearTimeout(firstTimer);
        if (repeatTimer) clearInterval(repeatTimer);
      };
    }
    const t = setInterval(() => {
      setBannerIdx((prev) => (prev + 1) % bannerSlides.length);
    }, hasLinkedBanner ? 7500 : 5000);
    return () => clearInterval(t);
  }, [bannerSlides, bannerHovered]);

  const activeBannerSlide = bannerSlides[bannerIdx] || bannerSlides[0];
  const bannerImage = activeBannerSlide?.desktop_image || activeBannerSlide?.url || '';
  const bannerMobileImage = activeBannerSlide?.mobile_image || bannerImage;
  const topBannerLink = resolveBannerDestinationLink(activeBannerSlide?.link_url || activeBannerSlide?.primary_btn_link || '');

  useEffect(() => {
    if (loading || location.hash !== '#shop-products') return undefined;
    const t = setTimeout(() => {
      const el = document.getElementById('shop-products');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
    return () => clearTimeout(t);
  }, [loading, location.hash, searchParams]);

  const discountHeadingLabel = (() => {
    if (minDiscount && maxDiscount && minDiscount === maxDiscount) return `FLAT ${minDiscount}% OFF`;
    if (minDiscount && !maxDiscount) return `${minDiscount}%+ OFF DEALS`;
    if (maxDiscount && !minDiscount) return `UP TO ${maxDiscount}% OFF`;
    if (isOnSaleOnly) return 'SPECIAL DISCOUNT OFFERS';
    return 'SALE OFFER PICKS';
  })();

  const pageTitle = isOfferLanding
    ? offerTitle || discountHeadingLabel
    : activeCollectionObj
    ? activeCollectionObj.name
    : activeCategoryObj
    ? activeCategoryObj.name
    : selectedCategory
    ? selectedCategory
    : mode === 'new-arrivals'
    ? 'JUST LANDED — NEW ARRIVALS'
    : mode === 'best-sellers'
    ? settings.show_best_sellers_label === '1'
      ? 'THE MOWS FAVOURITES'
      : 'FEATURED STYLES'
    : 'SHOP ALL MOWS';

  const pageSubtitle = isOfferLanding
    ? 'Selected MOWS offer products with exclusive deals across categories.'
    : activeCollectionObj
    ? activeCollectionObj.description || activeCollectionObj.tagline
    : activeCategoryObj?.tagline || 'Modern Korean-inspired kidswear crafted for everyday comfort (Ages 4–16).';

  const activeAttrCount = [selectedSub, selectedSize, selectedAgeGroup, selectedGender, inStockOnly, selectedColor, selectedFit, selectedSleeve, selectedNeck, !collectionParam ? selectedCollection : '', minPrice || maxPrice, search].filter(Boolean).length;

  const activeAgeOptions = useMemo(() => {
    const src = Array.isArray(facets.age_categories) ? facets.age_categories : [];
    return src.filter((a) => !a.effective_blocked && a.enabled !== false && Number(a.in_stock_count ?? 1) > 0);
  }, [facets.age_categories]);

  const activeGenderOptions = useMemo(() => {
    const src = Array.isArray(facets.genders) ? facets.genders : [];
    return src.filter((g) => !g.effective_blocked && g.enabled !== false && Number(g.product_count ?? 1) > 0);
  }, [facets.genders]);

  const currentPriceKey = `${minPrice}|${maxPrice}`;

  const inlineColorOptions = useMemo(() => {
    if (Array.isArray(facets.colors) && facets.colors.length) return facets.colors;
    return [];
  }, [facets.colors]);

  const sortLabelMap = {
    newest: 'Newest',
    popular: 'Popular',
    price_asc: 'Price: Low–High',
    price_desc: 'Price: High–Low',
  };

  const renderInlineColorCard = () => {
    if (!inlineColorOptions.length) return null;
    const visibleColors = showAllInlineColors ? inlineColorOptions : inlineColorOptions.slice(0, 6);
    const hasMoreColors = inlineColorOptions.length > 6;

    return (
      <div className="col-span-full rounded-2xl bg-[#FFF4D6]/65 border border-[#FEB50D]/45 p-4 sm:p-5 shadow-2xs my-1">
        <div className="flex items-center justify-between gap-3 mb-3">
          <div className="inline-flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-[#09226C]" />
            <h3 className="font-nav font-extrabold text-sm sm:text-base text-[#09226C]">
              Filter By Color
            </h3>
            {selectedColor && (
              <span className="px-2.5 py-0.5 rounded-full bg-[#09226C] text-white text-[10px] font-bold">
                {selectedColor}
              </span>
            )}
          </div>
          {selectedColor && (
            <button
              type="button"
              onClick={() => updateFilter('color', '')}
              className="text-xs font-bold text-[#09226C] underline decoration-[#FEB50D] underline-offset-2 cursor-pointer"
            >
              Clear Color
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {visibleColors.map((c, idx) => {
            const active = selectedColor === c.name;
            return (
              <button
                key={`${c.name}-${c.hex || ''}-${idx}`}
                type="button"
                onClick={() => updateFilter('color', active ? '' : c.name)}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold transition cursor-pointer ${
                  active
                    ? 'border-[#09226C] bg-[#09226C] text-white shadow-xs'
                    : 'border-[#09226C]/12 bg-white text-[#09226C] hover:border-[#09226C]/45'
                }`}
              >
                <span
                  className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
                  style={{ backgroundColor: c.hex }}
                />
                <span>{c.name}</span>
              </button>
            );
          })}
          {hasMoreColors && (
            <button
              type="button"
              onClick={() => setShowAllInlineColors((v) => !v)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#09226C]/20 bg-white text-xs font-extrabold text-emerald-700 hover:bg-[#FFF9EB] cursor-pointer"
            >
              {showAllInlineColors ? 'Show Less' : `+ ${inlineColorOptions.length - 6} More`}
            </button>
          )}
        </div>
      </div>
    );
  };

  const renderInlineAgeCard = () => {
    if (!activeAgeOptions.length) return null;
    const selectedAgeObj = activeAgeOptions.find((a) => a.id === selectedAgeGroup);
    return (
      <div className="col-span-full rounded-2xl bg-[#EAF2FA]/75 border border-[#09226C]/20 p-4 sm:p-5 shadow-2xs my-1">
        <div className="flex items-center justify-between gap-3 mb-3">
          <div className="inline-flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-[#09226C]" />
            <h3 className="font-nav font-extrabold text-sm sm:text-base text-[#09226C]">
              Filter By Age
            </h3>
            {selectedAgeObj && (
              <span className="px-2.5 py-0.5 rounded-full bg-[#09226C] text-white text-[10px] font-bold">
                {selectedAgeObj.label}
              </span>
            )}
          </div>
          {selectedAgeGroup && (
            <button
              type="button"
              onClick={() => updateFilter('age_group', '')}
              className="text-xs font-bold text-[#09226C] underline decoration-[#FEB50D] underline-offset-2 cursor-pointer"
            >
              Clear Age
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeAgeOptions.map((ag) => {
            const active = selectedAgeGroup === ag.id;
            return (
              <button
                key={ag.id}
                type="button"
                onClick={() => updateFilter('age_group', active ? '' : ag.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border text-xs font-bold transition cursor-pointer ${
                  active
                    ? 'border-[#09226C] bg-[#09226C] text-white shadow-xs'
                    : 'border-[#09226C]/15 bg-white text-[#09226C] hover:border-[#09226C]/45'
                }`}
              >
                <span>{ag.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const renderInlineStyleCard = () => {
    const fitOptions = Array.isArray(facets.fit_types) ? facets.fit_types : [];
    const styleCollections = !collectionParam
      ? (Array.isArray(facets.collections) && facets.collections.length ? facets.collections : [])
      : [];
    if (!fitOptions.length && !styleCollections.length) return null;
    const activeColLabel = styleCollections.find((c) => c.slug === selectedCollection)?.name || '';
    const hasActiveStyle = Boolean((!collectionParam && selectedCollection) || selectedFit);

    return (
      <div className="col-span-full rounded-2xl bg-[#FFF4D6]/65 border border-[#FEB50D]/45 p-4 sm:p-5 shadow-2xs my-1">
        <div className="flex items-center justify-between gap-3 mb-3">
          <div className="inline-flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-[#09226C]" />
            <h3 className="font-nav font-extrabold text-sm sm:text-base text-[#09226C]">
              Filter By Styles &amp; Fit
            </h3>
            {(activeColLabel || selectedFit) && (
              <span className="px-2.5 py-0.5 rounded-full bg-[#09226C] text-white text-[10px] font-bold">
                {[activeColLabel, selectedFit].filter(Boolean).join(' · ')}
              </span>
            )}
          </div>
          {hasActiveStyle && (
            <button
              type="button"
              onClick={() => {
                const next = new URLSearchParams(searchParams);
                if (!collectionParam) next.delete('collection');
                next.delete('fit_type');
                next.delete('page');
                setSearchParams(next);
              }}
              className="text-xs font-bold text-[#09226C] underline decoration-[#FEB50D] underline-offset-2 cursor-pointer"
            >
              Clear Style
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {styleCollections.map((col) => {
            const active = selectedCollection === col.slug;
            return (
              <button
                key={col.slug}
                type="button"
                onClick={() => updateFilter('collection', active ? '' : col.slug)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition cursor-pointer ${
                  active
                    ? 'border-[#09226C] bg-[#09226C] text-white shadow-xs'
                    : 'border-[#09226C]/15 bg-white text-[#09226C] hover:border-[#09226C]/45'
                }`}
              >
                <span>{col.name}</span>
              </button>
            );
          })}
          {fitOptions.map((fit) => {
            const active = selectedFit === fit;
            return (
              <button
                key={fit}
                type="button"
                onClick={() => updateFilter('fit_type', active ? '' : fit)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition cursor-pointer ${
                  active
                    ? 'border-[#09226C] bg-[#09226C] text-white shadow-xs'
                    : 'border-[#09226C]/15 bg-[#FFF9EB] text-[#09226C] hover:border-[#09226C]/45'
                }`}
              >
                <span>{fit}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const renderInlineGenderCard = () => {
    if (!activeGenderOptions.length && !selectedGender) return null;
    return (
      <div key="inline-gender" className="col-span-full rounded-2xl bg-[#FFFDF8] border border-[#09226C]/15 p-4 sm:p-5 shadow-2xs my-1">
        <div className="flex items-center justify-between gap-3 mb-3">
          <div className="inline-flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-[#09226C]" />
            <h3 className="font-nav font-extrabold text-sm sm:text-base text-[#09226C]">
              Filter By Gender
            </h3>
            {selectedGender && (
              <span className="px-2.5 py-0.5 rounded-full bg-[#09226C] text-white text-[10px] font-bold">
                {selectedGender}
              </span>
            )}
          </div>
          {selectedGender && (
            <button
              type="button"
              onClick={() => updateFilter('gender', '')}
              className="text-xs font-bold text-[#09226C] underline decoration-[#FEB50D] underline-offset-2 cursor-pointer"
            >
              Clear Gender
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeGenderOptions.map((g) => {
            const active = selectedGender.toLowerCase() === String(g.label || '').toLowerCase();
            return (
              <button
                key={g.id || g.label}
                type="button"
                onClick={() => updateFilter('gender', active ? '' : g.label)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border text-xs font-bold transition cursor-pointer ${
                  active
                    ? 'border-[#09226C] bg-[#09226C] text-white shadow-xs'
                    : 'border-[#09226C]/15 bg-[#FFF9EB] text-[#09226C] hover:border-[#09226C]/45'
                }`}
              >
                <span>{g.label}</span>
                {typeof g.product_count === 'number' && g.product_count > 0 && (
                  <span className={`text-[10px] ${active ? 'text-[#FEB50D]' : 'text-[#09226C]/55'}`}>
                    ({g.product_count})
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const renderInlineCategoryCard = () => {
    const catList = Array.isArray(facets.categories) ? facets.categories : [];
    if (!catList.length && !selectedCategory) return null;
    return (
      <div key="inline-category" className="col-span-full rounded-2xl bg-[#FFFDF8] border border-[#09226C]/15 p-4 sm:p-5 shadow-2xs my-1">
        <div className="flex items-center justify-between gap-3 mb-3">
          <div className="inline-flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-[#09226C]" />
            <h3 className="font-nav font-extrabold text-sm sm:text-base text-[#09226C]">
              Filter By Category
            </h3>
            {selectedCategory && (
              <span className="px-2.5 py-0.5 rounded-full bg-[#09226C] text-white text-[10px] font-bold">
                {selectedCategory}
              </span>
            )}
          </div>
          {selectedCategory && (
            <button
              type="button"
              onClick={() => updateFilter('category', '')}
              className="text-xs font-bold text-[#09226C] underline decoration-[#FEB50D] underline-offset-2 cursor-pointer"
            >
              Clear Category
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {catList.map((cat) => {
            const active = selectedCategory.toLowerCase() === cat.toLowerCase();
            return (
              <button
                key={cat}
                type="button"
                onClick={() => updateFilter('category', active ? '' : cat)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition cursor-pointer ${
                  active
                    ? 'border-[#09226C] bg-[#09226C] text-white shadow-xs'
                    : 'border-[#09226C]/15 bg-[#FFF9EB] text-[#09226C] hover:border-[#09226C]/45'
                }`}
              >
                <span>{cat}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const renderInlineSleeveCard = () => {
    const list = Array.isArray(facets.sleeve_types) ? facets.sleeve_types : [];
    if (!list.length && !selectedSleeve) return null;
    return (
      <div key="inline-sleeve" className="col-span-full rounded-2xl bg-[#FFFDF8] border border-[#09226C]/15 p-4 sm:p-5 shadow-2xs my-1">
        <div className="flex items-center justify-between gap-3 mb-3">
          <div className="inline-flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-[#09226C]" />
            <h3 className="font-nav font-extrabold text-sm sm:text-base text-[#09226C]">
              Filter By Sleeve Type
            </h3>
            {selectedSleeve && (
              <span className="px-2.5 py-0.5 rounded-full bg-[#09226C] text-white text-[10px] font-bold">
                {selectedSleeve}
              </span>
            )}
          </div>
          {selectedSleeve && (
            <button
              type="button"
              onClick={() => updateFilter('sleeve_type', '')}
              className="text-xs font-bold text-[#09226C] underline decoration-[#FEB50D] underline-offset-2 cursor-pointer"
            >
              Clear Sleeve
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {list.map((sl) => {
            const active = selectedSleeve === sl;
            return (
              <button
                key={sl}
                type="button"
                onClick={() => updateFilter('sleeve_type', active ? '' : sl)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition cursor-pointer ${
                  active
                    ? 'border-[#09226C] bg-[#09226C] text-white shadow-xs'
                    : 'border-[#09226C]/15 bg-[#FFF9EB] text-[#09226C] hover:border-[#09226C]/45'
                }`}
              >
                <span>{sl}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const renderInlineNeckCard = () => {
    const list = Array.isArray(facets.neck_styles) ? facets.neck_styles : [];
    if (!list.length && !selectedNeck) return null;
    return (
      <div key="inline-neck" className="col-span-full rounded-2xl bg-[#FFFDF8] border border-[#09226C]/15 p-4 sm:p-5 shadow-2xs my-1">
        <div className="flex items-center justify-between gap-3 mb-3">
          <div className="inline-flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-[#09226C]" />
            <h3 className="font-nav font-extrabold text-sm sm:text-base text-[#09226C]">
              Filter By Neck Style
            </h3>
            {selectedNeck && (
              <span className="px-2.5 py-0.5 rounded-full bg-[#09226C] text-white text-[10px] font-bold">
                {selectedNeck}
              </span>
            )}
          </div>
          {selectedNeck && (
            <button
              type="button"
              onClick={() => updateFilter('neck_style', '')}
              className="text-xs font-bold text-[#09226C] underline decoration-[#FEB50D] underline-offset-2 cursor-pointer"
            >
              Clear Neck
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {list.map((nk) => {
            const active = selectedNeck === nk;
            return (
              <button
                key={nk}
                type="button"
                onClick={() => updateFilter('neck_style', active ? '' : nk)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition cursor-pointer ${
                  active
                    ? 'border-[#09226C] bg-[#09226C] text-white shadow-xs'
                    : 'border-[#09226C]/15 bg-[#FFF9EB] text-[#09226C] hover:border-[#09226C]/45'
                }`}
              >
                <span>{nk}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const SidebarAllCategories = ({ showCategoryFilter = true } = {}) => (
    <div className="space-y-6">
      {showCategoryFilter && (
      <div>
        <h3 className="font-bold text-xs uppercase tracking-wider text-[#09226C] mb-2.5">
          Category
        </h3>
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={() => updateFilter('category', '')}
            className={`block w-full text-left px-3 py-1.5 rounded-xl text-sm font-nav ${
              !selectedCategory ? 'bg-[#FEB50D] font-bold text-[#09226C]' : 'hover:bg-[#FFF9EB]'
            }`}
          >
            All Categories
          </button>
          {facets.categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => updateFilter('category', cat === selectedCategory ? '' : cat)}
              className={`block w-full text-left px-3 py-1.5 rounded-xl text-sm font-nav ${
                selectedCategory === cat ? 'bg-[#FEB50D] font-bold text-[#09226C]' : 'hover:bg-[#FFF9EB]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>
      )}

      <div>
        <h3 className="font-bold text-xs uppercase tracking-wider text-[#09226C] mb-2.5">
          Size (Age)
        </h3>
        <div className="flex flex-wrap gap-2">
          {facets.sizes.map((sz) => (
            <button
              key={sz}
              type="button"
              onClick={() => updateFilter('size', sz === selectedSize ? '' : sz)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                selectedSize === sz
                  ? 'bg-[#09226C] text-white border-[#09226C]'
                  : 'bg-white border-[#09226C]/20 text-[#09226C] hover:border-[#09226C]'
              }`}
            >
              {sz}
            </button>
          ))}
        </div>
      </div>

      {facets.colors.length > 0 && (
        <div>
          <h3 className="font-bold text-xs uppercase tracking-wider text-[#09226C] mb-2.5">
            Colour
          </h3>
          <div className="flex flex-wrap gap-2">
            {facets.colors.map((c, idx) => (
              <button
                key={`${c.name}-${c.hex || ''}-${idx}`}
                type="button"
                onClick={() => updateFilter('color', c.name === selectedColor ? '' : c.name)}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs border cursor-pointer ${
                  selectedColor === c.name
                    ? 'border-[#09226C] bg-[#FFF4D6] font-bold'
                    : 'border-[#09226C]/15 bg-white'
                }`}
              >
                <span className="w-3 h-3 rounded-full border border-black/15" style={{ backgroundColor: c.hex }} />
                {c.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {activeAttrCount > 0 && (
        <button
          type="button"
          onClick={clearAttributeFilters}
          className="w-full py-2 rounded-full border border-[#09226C]/30 text-xs font-bold text-[#09226C] hover:bg-[#09226C]/5"
        >
          Clear Filters
        </button>
      )}
    </div>
  );

  return (
    <div className="pb-24 lg:pb-12">
      <SeoHead
        title={`${pageTitle} — Best Kids Clothes India`}
        description={`${pageSubtitle} Shop MOWS Kids Clothing (${pageTitle}) — Korean-inspired boys outfits aged 4–16 at mows.co.in.`}
        canonicalPath={
          selectedCollection
            ? `/collections/${selectedCollection}`
            : mode === 'new-arrivals'
            ? '/new-arrivals'
            : mode === 'best-sellers'
            ? '/best-sellers'
            : '/shop'
        }
        image={bannerImage || '/assets/hero-mows-banner.jpg'}
      />
      {/* Top Plain Carousel Banner (Skeleton while hydrating so fallback banner doesn't flash; hidden if 0 active slides) */}
      {storeLoading ? (
        <section className="max-w-[1320px] mx-auto sm:px-6 lg:px-8 sm:py-3">
          <div className="w-full aspect-[4/3] sm:aspect-[12/5] sm:rounded-2xl bg-[#FFF4D6]/75 animate-pulse border border-[#09226C]/10" />
        </section>
      ) : bannerImage && (
      <section
        onMouseEnter={() => setBannerHovered(true)}
        onMouseLeave={() => setBannerHovered(false)}
        className="relative overflow-hidden bg-[#FFF9EB] border-b border-[#09226C]/10 sm:py-3"
      >
        <div className="max-w-[1320px] mx-auto sm:px-6 lg:px-8">
          <div className="relative overflow-hidden sm:rounded-2xl sm:border sm:border-[#09226C]/10 bg-[#FFF9EB] flex items-center justify-center">
            {(() => {
              const imgNodes = (
                <>
                  <img
                    src={bannerImage}
                    alt={activeBannerSlide?.alt_text || pageTitle}
                    style={{ objectPosition: activeBannerSlide?.focal_point || 'center' }}
                    className={`hidden sm:block relative z-10 w-full h-auto sm:max-h-[500px] object-contain mx-auto transition-transform duration-700 ease-out ${
                      bannerHovered ? 'scale-[1.02]' : 'scale-100'
                    }`}
                    onError={(e) => {
                      e.currentTarget.src = '/assets/theme/brush-frame-doodles.png';
                    }}
                  />
                  <img
                    src={bannerMobileImage}
                    alt={activeBannerSlide?.alt_text || pageTitle}
                    style={{ objectPosition: activeBannerSlide?.focal_point || 'center' }}
                    className={`sm:hidden relative z-10 w-full ${
                      activeBannerSlide?.mobile_image && activeBannerSlide.mobile_image !== bannerImage
                        ? 'aspect-[4/5] object-cover'
                        : 'h-auto object-contain'
                    } mx-auto block`}
                    onError={(e) => {
                      e.currentTarget.src = '/assets/theme/brush-frame-doodles.png';
                    }}
                  />
                </>
              );
              if (!topBannerLink) return imgNodes;
              if (/^https?:\/\//i.test(topBannerLink)) {
                return (
                  <a href={topBannerLink} target="_blank" rel="noreferrer" className="block w-full relative z-10">
                    {imgNodes}
                  </a>
                );
              }
              return (
                <Link to={topBannerLink} className="block w-full relative z-10">
                  {imgNodes}
                </Link>
              );
            })()}

            {bannerSlides.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => setBannerIdx((prev) => (prev - 1 + bannerSlides.length) % bannerSlides.length)}
                  aria-label="Previous category banner"
                  className="hidden sm:flex absolute left-2 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-white/85 hover:bg-[#FEB50D] text-[#09226C] shadow-md items-center justify-center opacity-0 group-hover:opacity-100 transition cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setBannerIdx((prev) => (prev + 1) % bannerSlides.length)}
                  aria-label="Next category banner"
                  className="hidden sm:flex absolute right-2 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-white/85 hover:bg-[#FEB50D] text-[#09226C] shadow-md items-center justify-center opacity-0 group-hover:opacity-100 transition cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 bg-white/85 px-3 py-1 rounded-full shadow-xs">
                  {bannerSlides.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setBannerIdx(idx)}
                      aria-label={`Category slide ${idx + 1}`}
                      className={`h-2 rounded-full transition-all cursor-pointer ${
                        idx === bannerIdx ? 'w-6 bg-[#09226C]' : 'w-2 bg-[#09226C]/30'
                      }`}
                    />
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </section>
      )}

      {/* Navigation Breadcrumb & Category Title Placed Cleanly Below Banner */}
      <div className="bg-[#FFF9EB] border-b border-[#09226C]/10 py-4 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <nav className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#09226C]/65 mb-1">
              <Link to="/" className="hover:text-[#09226C]">Home</Link>
              <span>/</span>
              <Link to="/shop" className="hover:text-[#09226C]">Shop</Link>
              <span>/</span>
              <span className="text-[#09226C]">{pageTitle}</span>
            </nav>
            <h1 className="font-display text-3xl sm:text-4xl text-[#09226C] leading-none">
              {pageTitle}
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-[#09226C]/75 max-w-md">{pageSubtitle}</p>
        </div>
      </div>

      {/* Category Highlights Strip + 4 Subcategory Visual Cards (Sample #2 & #3) */}
      {showcase && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-4 space-y-6">
          <div className="bg-white rounded-2xl border border-[#09226C]/10 px-4 py-3 grid grid-cols-2 sm:grid-cols-4 gap-3 shadow-2xs">
            {showcase.highlights.map((hl, idx) => {
              const Icon = [Gem, Feather, ShieldCheck, Smile][idx % 4];
              return (
                <div key={hl} className="flex items-center justify-center gap-2 sm:border-r sm:last:border-r-0 border-[#09226C]/10">
                  <Icon className="w-4 h-4 text-[#FEB50D] shrink-0" />
                  <span className="font-nav text-xs sm:text-sm font-semibold text-[#09226C]">{hl}</span>
                </div>
              );
            })}
          </div>

          <div>
            <div className="text-center mb-5">
              <div className="inline-flex items-center gap-2">
                <MowsThreeSparks className="w-6 h-6 -mt-1.5" />
                <h2 className="font-display text-2xl sm:text-3xl text-[#09226C] relative inline-block">
                  {showcase.heading}
                  <MowsBrushStroke className="w-full h-2.5 -mt-0.5 opacity-80" />
                </h2>
                <MowsYellowCrown className="w-7 h-6 -mt-1.5" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {showcase.subcategories.map((sc, sIdx) => {
                const isActiveSub = selectedSub.toLowerCase() === sc.sub.toLowerCase();
                const linkedSubImgs = sectionPreviews?.subcategories?.[showcaseKey]?.[sc.sub] || [];
                const subImgs = [sc.img, ...linkedSubImgs].filter(Boolean);
                const toggleSubCard = () => {
                  updateFilter('sub', isActiveSub ? '' : sc.sub);
                  setTimeout(() => {
                    document.getElementById('shop-products')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }, 80);
                };
                return (
                  <div
                    key={`${sc.sub}-${sc.title}-${sIdx}`}
                    role="button"
                    tabIndex={0}
                    onMouseEnter={() => setHoveredSubCard(sc.sub)}
                    onMouseLeave={() => setHoveredSubCard(null)}
                    onClick={toggleSubCard}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        toggleSubCard();
                      }
                    }}
                    className={`group relative aspect-[4/5] rounded-2xl border overflow-hidden text-left transition-all cursor-pointer mows-card-hover bg-[#FFFDF8] ${
                      isActiveSub ? 'border-[#09226C] ring-2 ring-[#FEB50D]' : 'border-[#09226C]/12'
                    }`}
                  >
                    <HoverImageCarousel
                      images={subImgs}
                      fallbackSrc={sc.img}
                      alt={sc.title}
                      hovered={hoveredSubCard === sc.sub}
                      className="w-full h-full object-cover object-top"
                    />
                    <div className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-[#09226C]/90 via-[#09226C]/45 to-transparent p-3 pt-10">
                      <div className="bg-white/95 backdrop-blur-xs rounded-xl px-3 py-2 text-center shadow-xs">
                        <p className="font-display text-lg text-[#09226C] leading-none">{sc.title}</p>
                        <p className="font-nav text-[11px] text-[#09226C]/65 mt-0.5">{sc.subtitle}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Sticky Horizontal Amazon / Flipkart Style Filter Bar (Always visible while scrolling!) */}
      <div className="sticky top-[80px] sm:top-[88px] z-30 bg-white/95 backdrop-blur-md border-y border-[#09226C]/10 shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center gap-2.5 overflow-x-auto">
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#09226C] text-white text-xs font-bold shrink-0">
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#FEB50D]" />
            <span>Filters</span>
            {activeAttrCount > 0 && (
              <span className="ml-1 px-1.5 py-0.2 rounded-full bg-[#FEB50D] text-[#09226C] text-[10px]">
                {activeAttrCount}
              </span>
            )}
          </div>

          {/* Search inside selected category/style */}
          <div className="relative shrink-0">
            <Search className="w-3.5 h-3.5 text-[#09226C]/50 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => updateFilter('search', e.target.value)}
              placeholder="Search in results..."
              className="w-40 sm:w-44 pl-8 pr-3 py-1.5 rounded-full border border-[#09226C]/20 text-xs bg-[#FFF9EB] focus:outline-none focus:border-[#09226C]"
            />
          </div>

          {showcase && (
            <button
              type="button"
              onClick={() => updateFilter('sub', '')}
              className={`px-3 py-1.5 rounded-full border text-xs font-bold shrink-0 cursor-pointer ${
                !selectedSub ? 'bg-[#FEB50D] text-[#09226C] border-[#FEB50D]' : 'bg-white border-[#09226C]/20 text-[#09226C]'
              }`}
            >
              All Styles
            </button>
          )}

          {/* Fit / Style Filter */}
          {facets.fit_types.length > 0 && (
            <select
              value={selectedFit}
              onChange={(e) => updateFilter('fit_type', e.target.value)}
              aria-label="Filter by Fit or Style"
              className={`px-3.5 py-1.5 rounded-full border text-xs font-semibold shrink-0 cursor-pointer ${
                selectedFit ? 'border-[#09226C] bg-[#FFF4D6] text-[#09226C]' : 'border-[#09226C]/20 bg-white text-[#09226C]'
              }`}
            >
              <option value="">Style / Fit: All</option>
              {facets.fit_types.map((f) => (
                <option key={f} value={f}>{f}</option>
              ))}
            </select>
          )}

          {/* Colour Filter */}
          {facets.colors.length > 0 && (
            <select
              value={selectedColor}
              onChange={(e) => updateFilter('color', e.target.value)}
              aria-label="Filter by Colour"
              className={`px-3.5 py-1.5 rounded-full border text-xs font-semibold shrink-0 cursor-pointer ${
                selectedColor ? 'border-[#09226C] bg-[#FFF4D6] text-[#09226C]' : 'border-[#09226C]/20 bg-white text-[#09226C]'
              }`}
            >
              <option value="">Colour: All</option>
              {facets.colors.map((c) => (
                <option key={c.name} value={c.name}>{c.name}</option>
              ))}
            </select>
          )}

          {/* Age Group Filter (Admin-controlled & stock-aware) */}
          {activeAgeOptions.length > 0 && (
            <select
              value={selectedAgeGroup}
              onChange={(e) => updateFilter('age_group', e.target.value)}
              aria-label="Filter by Age Group"
              className={`px-3.5 py-1.5 rounded-full border text-xs font-semibold shrink-0 cursor-pointer ${
                selectedAgeGroup ? 'border-[#09226C] bg-[#FFF4D6] text-[#09226C]' : 'border-[#09226C]/20 bg-white text-[#09226C]'
              }`}
            >
              <option value="">Age: All</option>
              {activeAgeOptions.map((ag) => (
                <option key={ag.id} value={ag.id}>{ag.label}</option>
              ))}
            </select>
          )}

          {/* Gender Filter (shown whenever enabled genders with available products exist) */}
          {(activeGenderOptions.length > 0 || selectedGender) && (
            <select
              value={selectedGender}
              onChange={(e) => updateFilter('gender', e.target.value)}
              aria-label="Filter by Gender"
              className={`px-3.5 py-1.5 rounded-full border text-xs font-semibold shrink-0 cursor-pointer ${
                selectedGender ? 'border-[#09226C] bg-[#FFF4D6] text-[#09226C]' : 'border-[#09226C]/20 bg-white text-[#09226C]'
              }`}
            >
              <option value="">Gender: All</option>
              {activeGenderOptions.map((g) => (
                <option key={g.id} value={g.label}>{g.label}</option>
              ))}
            </select>
          )}

          {/* In Stock Toggle */}
          <button
            type="button"
            onClick={() => updateFilter('in_stock', inStockOnly ? '' : '1')}
            className={`px-3.5 py-1.5 rounded-full border text-xs font-semibold shrink-0 cursor-pointer ${
              inStockOnly ? 'bg-[#09226C] text-white border-[#09226C]' : 'bg-white border-[#09226C]/20 text-[#09226C]'
            }`}
          >
            In Stock Only
          </button>

          {/* Size Filter */}
          {facets.sizes.length > 0 && (
            <select
              value={selectedSize}
              onChange={(e) => updateFilter('size', e.target.value)}
              aria-label="Filter by Size"
              className={`px-3.5 py-1.5 rounded-full border text-xs font-semibold shrink-0 cursor-pointer ${
                selectedSize ? 'border-[#09226C] bg-[#FFF4D6] text-[#09226C]' : 'border-[#09226C]/20 bg-white text-[#09226C]'
              }`}
            >
              <option value="">Size: All Ages</option>
              {facets.sizes.map((sz) => (
                <option key={sz} value={sz}>{sz}</option>
              ))}
            </select>
          )}

          {/* Sleeve / Length Filter */}
          {facets.sleeve_types.length > 0 && (
            <select
              value={selectedSleeve}
              onChange={(e) => updateFilter('sleeve_type', e.target.value)}
              aria-label="Filter by Sleeve"
              className={`px-3.5 py-1.5 rounded-full border text-xs font-semibold shrink-0 cursor-pointer ${
                selectedSleeve ? 'border-[#09226C] bg-[#FFF4D6] text-[#09226C]' : 'border-[#09226C]/20 bg-white text-[#09226C]'
              }`}
            >
              <option value="">Sleeve / Length: All</option>
              {facets.sleeve_types.map((sl) => (
                <option key={sl} value={sl}>{sl}</option>
              ))}
            </select>
          )}

          {/* Neck / Waist Filter */}
          {facets.neck_styles.length > 0 && (
            <select
              value={selectedNeck}
              onChange={(e) => updateFilter('neck_style', e.target.value)}
              aria-label="Filter by Neck or Waist"
              className={`px-3.5 py-1.5 rounded-full border text-xs font-semibold shrink-0 cursor-pointer ${
                selectedNeck ? 'border-[#09226C] bg-[#FFF4D6] text-[#09226C]' : 'border-[#09226C]/20 bg-white text-[#09226C]'
              }`}
            >
              <option value="">Neck / Waist: All</option>
              {facets.neck_styles.map((nk) => (
                <option key={nk} value={nk}>{nk}</option>
              ))}
            </select>
          )}

          {/* Price Range Filter */}
          <select
            value={currentPriceKey}
            onChange={(e) => {
              const [mn, mx] = e.target.value.split('|');
              applyPriceRange(mn, mx);
            }}
            aria-label="Filter by Price"
            className={`px-3.5 py-1.5 rounded-full border text-xs font-semibold shrink-0 cursor-pointer ${
              minPrice || maxPrice ? 'border-[#09226C] bg-[#FFF4D6] text-[#09226C]' : 'border-[#09226C]/20 bg-white text-[#09226C]'
            }`}
          >
            {PRICE_RANGES.map((pr) => (
              <option key={pr.label} value={`${pr.min}|${pr.max}`}>{pr.label}</option>
            ))}
          </select>

          {/* Sort */}
          <select
            value={sort}
            onChange={(e) => updateFilter('sort', e.target.value)}
            aria-label="Sort products"
            className="px-3.5 py-1.5 rounded-full border border-[#09226C]/20 text-xs bg-white font-semibold text-[#09226C] shrink-0 cursor-pointer"
          >
            <option value="newest">Sort: Newest</option>
            <option value="popular">Sort: Popular</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>

          {activeAttrCount > 0 && (
            <button
              type="button"
              onClick={clearAttributeFilters}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-red-50 text-red-700 text-xs font-bold shrink-0 cursor-pointer"
            >
              <X className="w-3 h-3" /> Clear
            </button>
          )}
        </div>
      </div>

      {/* Main Content Area */}
      <div id="shop-products" className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 scroll-mt-36">
        <div className="grid lg:grid-cols-12 gap-8">
          {!isScopedCategoryOrStyle && (
            <aside className="hidden lg:block lg:col-span-3 bg-white rounded-3xl border border-[#09226C]/10 p-5 h-fit sticky top-40">
              <SidebarAllCategories />
            </aside>
          )}

          <div className={isScopedCategoryOrStyle ? 'lg:col-span-12' : 'lg:col-span-9'}>
            <div className="flex items-center justify-between gap-4 mb-5">
              <p className="text-xs font-semibold text-[#09226C]/70">
                Showing {products.length} of {pagination.total} styles
                {selectedSub ? ` · Style: ${selectedSub}` : ''}
              </p>

              {!isScopedCategoryOrStyle && (
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(true)}
                  className="lg:hidden inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#09226C] text-white text-xs font-bold"
                >
                  <Filter className="w-3.5 h-3.5" /> Categories
                </button>
              )}
            </div>

            {loading ? (
              <div className={`grid grid-cols-1 sm:grid-cols-2 ${isScopedCategoryOrStyle ? 'md:grid-cols-4' : 'md:grid-cols-3'} gap-4`}>
                {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <div key={n} className="h-72 rounded-3xl bg-white/70 animate-pulse border border-[#09226C]/5" />
                ))}
              </div>
            ) : products.length === 0 ? (
              <div className="bg-white rounded-3xl border border-[#09226C]/10 p-12 text-center space-y-3">
                <p className="font-display text-2xl text-[#09226C]">No matching products found</p>
                <p className="text-sm text-[#09226C]/70">Try clearing a size, colour, or price filter.</p>
                <button
                  type="button"
                  onClick={clearAttributeFilters}
                  className="px-6 py-2.5 rounded-full bg-[#FEB50D] text-[#09226C] font-bold text-sm cursor-pointer"
                >
                  Reset Attribute Filters
                </button>
              </div>
            ) : (
              <>
                <div className={`grid grid-cols-1 sm:grid-cols-2 ${isScopedCategoryOrStyle ? 'md:grid-cols-4' : 'md:grid-cols-3'} gap-3.5 sm:gap-4`}>
                  {(() => {
                    const inlineRenderers = {
                      color: () => renderInlineColorCard(),
                      age: () => renderInlineAgeCard(),
                      gender: () => renderInlineGenderCard(),
                      style: () => renderInlineStyleCard(),
                      category: () => renderInlineCategoryCard(),
                      sleeve: () => renderInlineSleeveCard(),
                      neck: () => renderInlineNeckCard(),
                    };
                    const hierarchy = resolveShopFilterHierarchy(settings?.shop_filter_hierarchy_json);
                    const isCategoryScope = Boolean(selectedCategory || selectedSub) && !collectionParam;
                    const isCollectionScope = Boolean(collectionParam || (!selectedCategory && selectedCollection));
                    const scopeAllowedKeys = isCollectionScope
                      ? new Set(hierarchy.collection)
                      : isCategoryScope
                      ? new Set(hierarchy.category)
                      : null;

                    const isRedundantSingleInNarrowScope = (k) => {
                      if (!hierarchy.auto_hide_single || !scopeAllowedKeys) return false;
                      if (k === 'gender') return activeGenderOptions.length <= 1;
                      if (k === 'category') return (facets.categories?.length || 0) <= 1;
                      if (k === 'sleeve') return (facets.sleeve_types?.length || 0) <= 1;
                      if (k === 'neck') return (facets.neck_styles?.length || 0) <= 1;
                      if (k === 'style') {
                        const colCnt = !collectionParam ? (facets.collections?.length || 0) : 0;
                        const fitCnt = facets.fit_types?.length || 0;
                        return colCnt + fitCnt <= 1;
                      }
                      return false;
                    };

                    const activeInlineNodes = resolveShopInlineFilters(settings?.shop_inline_filters_json)
                      .filter((f) => (scopeAllowedKeys ? scopeAllowedKeys.has(f.key) : f.enabled))
                      .filter((f) => !isRedundantSingleInNarrowScope(f.key))
                      .map((f) => ({ key: f.key, node: inlineRenderers[f.key]?.() || null }))
                      .filter((x) => Boolean(x.node));

                    const chunks = [];
                    const slotSize = 4;
                    let idx = 0;
                    let slot = 0;
                    const firstSlice = products.length >= 4 ? 4 : products.length >= 2 ? 2 : products.length;
                    if (firstSlice > 0) {
                      products.slice(0, firstSlice).forEach((product) => {
                        chunks.push(<ProductCard key={product.id} product={product} />);
                      });
                      idx = firstSlice;
                      if (activeInlineNodes[slot]) {
                        chunks.push(<div key={`slot-${activeInlineNodes[slot].key}`} className="col-span-full">{activeInlineNodes[slot].node}</div>);
                        slot += 1;
                      }
                    }

                    while (idx < products.length) {
                      products.slice(idx, idx + slotSize).forEach((product) => {
                        chunks.push(<ProductCard key={product.id} product={product} />);
                      });
                      idx += slotSize;
                      if (activeInlineNodes[slot]) {
                        chunks.push(<div key={`slot-${activeInlineNodes[slot].key}`} className="col-span-full">{activeInlineNodes[slot].node}</div>);
                        slot += 1;
                      }
                    }

                    while (slot < activeInlineNodes.length) {
                      chunks.push(<div key={`slot-${activeInlineNodes[slot].key}`} className="col-span-full">{activeInlineNodes[slot].node}</div>);
                      slot += 1;
                    }

                    return chunks;
                  })()}
                </div>

                {pagination.total_pages > 1 && (
                  <div className="mt-8 flex justify-center gap-2">
                    {Array.from({ length: pagination.total_pages }, (_, idx) => idx + 1).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => updateFilter('page', String(p))}
                        className={`w-9 h-9 rounded-full text-sm font-bold cursor-pointer ${
                          p === pagination.page
                            ? 'bg-[#09226C] text-white'
                            : 'bg-white border border-[#09226C]/20 text-[#09226C]'
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                )}

                {/* Complementary "Also Liked / Recently Purchased" Suggestions below Category Results */}
                {(() => {
                  const shownIds = new Set(products.map((p) => Number(p.id)));
                  const pool = [...recentlyPurchased, ...featuredStyles];
                  const seen = new Set();
                  const suggestions = pool
                    .filter((item) => {
                      const nid = Number(item.id);
                      if (shownIds.has(nid) || seen.has(nid)) return false;
                      seen.add(nid);
                      return true;
                    })
                    .slice(0, 4);

                  if (suggestions.length === 0) return null;
                  return (
                    <div className="mt-12 pt-8 border-t border-[#09226C]/10">
                      <div className="flex items-end justify-between gap-4 mb-5">
                        <div>
                          <h2 className="font-display text-2xl sm:text-3xl text-[#09226C] inline-flex items-center gap-2">
                            <MowsYellowCrown className="w-6 h-5 -mt-1" />
                            <span>CUSTOMERS ALSO LIKED</span>
                          </h2>
                          <p className="text-xs text-[#09226C]/70">
                            Popular MOWS picks that pair well with {selectedCategory || activeCollectionObj?.name || 'your selection'}.
                          </p>
                        </div>
                        <Link to="/shop?on_sale=1" className="font-nav text-xs font-bold text-[#09226C] hover:text-[#FEB50D] shrink-0">
                          Explore Offers →
                        </Link>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3.5 sm:gap-4">
                        {suggestions.map((item) => (
                          <ProductCard key={`cat-suggest-${item.id}`} product={item} />
                        ))}
                      </div>
                    </div>
                  );
                })()}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Sample-Style Bottom Category Callout Banner */}
      {showcase && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-12">
          <div className="relative rounded-3xl overflow-hidden border border-[#09226C]/12 bg-[#09226C] text-white shadow-sm">
            <img
              src={showcase.bottomBanner}
              alt={showcase.bottomTitle}
              className="w-full h-auto max-h-[260px] object-cover object-center opacity-35 sm:opacity-45"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#09226C] via-[#09226C]/85 to-transparent flex flex-col justify-center px-6 sm:px-12 py-6">
              <div className="max-w-lg space-y-2.5">
                <h2 className="font-display text-3xl sm:text-4xl text-[#FEB50D] leading-none">
                  {showcase.bottomTitle}
                </h2>
                <p className="text-xs sm:text-sm text-white/90">{showcase.bottomSubtitle}</p>
                <button
                  type="button"
                  onClick={() => {
                    clearAttributeFilters();
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#FEB50D] text-[#09226C] font-bold text-xs cursor-pointer mows-btn-bounce"
                >
                  {showcase.bottomBtn} →
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Floating Scroll-to-Top Button while exploring products */}
      {showScrollTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Scroll to top"
          className="fixed bottom-[70px] left-3 lg:bottom-6 lg:left-6 z-30 w-10 h-10 rounded-xl bg-white border border-[#09226C]/20 text-[#09226C] shadow-md hover:bg-[#FEB50D] flex items-center justify-center transition cursor-pointer"
        >
          <ChevronUp className="w-5 h-5" />
        </button>
      )}

      {/* Floating VIEW CART + SAVINGS Pill when items are in bag */}
      {cartCount > 0 && (
        <button
          type="button"
          onClick={() => setCartOpen(true)}
          className="fixed bottom-[70px] lg:bottom-6 left-1/2 -translate-x-1/2 z-30 inline-flex items-center gap-3 pl-4 pr-2.5 py-2 rounded-full bg-white border border-[#09226C]/15 shadow-lg hover:shadow-xl hover:border-[#FEB50D] transition cursor-pointer"
        >
          <div className="text-left leading-tight">
            <span className="block text-[11px] sm:text-xs font-extrabold text-[#09226C] uppercase tracking-wide whitespace-nowrap">
              View Cart ({cartCount})
            </span>
            {cartSavings > 0 && (
              <span className="block text-[10px] sm:text-[11px] font-bold text-emerald-700 whitespace-nowrap">
                SAVINGS {formatINR(cartSavings)}
              </span>
            )}
          </div>
          <span className="w-7 h-7 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
            <ChevronRight className="w-4 h-4" />
          </span>
        </button>
      )}

      {/* Sticky Bottom Mobile FILTERS | SORT BY Bar */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/98 backdrop-blur-md border-t border-[#09226C]/15 shadow-[0_-4px_20px_rgba(9,34,108,0.08)]">
        <div className="grid grid-cols-2 divide-x divide-[#09226C]/12 h-14">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            className="flex items-center justify-center gap-2 text-xs font-extrabold tracking-wide text-[#09226C] uppercase active:bg-[#FFF9EB] cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4 text-[#09226C]" />
            <span>Filters</span>
            {activeAttrCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-[#FEB50D] text-[#09226C] text-[10px] font-extrabold">
                {activeAttrCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setMobileSortOpen(true)}
            className="flex items-center justify-center gap-2 text-left active:bg-[#FFF9EB] cursor-pointer"
          >
            <ArrowUpDown className="w-4 h-4 text-[#09226C] shrink-0" />
            <div className="leading-tight">
              <span className="block text-xs font-extrabold tracking-wide text-[#09226C] uppercase">
                Sort By
              </span>
              <span className="block text-[10px] font-semibold text-[#09226C]/65">
                {sortLabelMap[sort] || 'Newest'}
              </span>
            </div>
          </button>
        </div>
      </div>

      {/* Full Filters Drawer / Bottom Sheet (Works on All Shop & Category Pages) */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-end lg:items-center lg:justify-end">
          <div className="w-full lg:w-96 max-h-[85vh] lg:max-h-full lg:h-full bg-white rounded-t-3xl lg:rounded-none p-5 sm:p-6 overflow-y-auto space-y-5 shadow-2xl">
            <div className="flex justify-between items-center border-b border-[#09226C]/10 pb-3">
              <h2 className="font-display text-2xl text-[#09226C]">Filters</h2>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="p-1.5 rounded-full hover:bg-[#FFF9EB] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <SidebarAllCategories showCategoryFilter={!isScopedCategoryOrStyle} />
            {/* Style / Fit + Price inside Filter Sheet */}
            <div className="space-y-4 pt-2 border-t border-[#09226C]/10">
              <div>
                <h3 className="font-bold text-xs uppercase tracking-wider text-[#09226C] mb-2">
                  Price Range
                </h3>
                <div className="flex flex-wrap gap-2">
                  {PRICE_RANGES.map((pr) => {
                    const active = currentPriceKey === `${pr.min}|${pr.max}`;
                    return (
                      <button
                        key={pr.label}
                        type="button"
                        onClick={() => applyPriceRange(pr.min, pr.max)}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer ${
                          active
                            ? 'bg-[#09226C] text-white border-[#09226C]'
                            : 'bg-white border-[#09226C]/20 text-[#09226C]'
                        }`}
                      >
                        {pr.label}
                      </button>
                    );
                  })}
                </div>
              </div>
              {facets.fit_types.length > 0 && (
              <div>
                <h3 className="font-bold text-xs uppercase tracking-wider text-[#09226C] mb-2">
                  Style / Fit
                </h3>
                <div className="flex flex-wrap gap-2">
                  {facets.fit_types.map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => updateFilter('fit_type', selectedFit === f ? '' : f)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer ${
                        selectedFit === f
                          ? 'bg-[#09226C] text-white border-[#09226C]'
                          : 'bg-white border-[#09226C]/20 text-[#09226C]'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setMobileFiltersOpen(false)}
              className="w-full py-3 rounded-full bg-[#FEB50D] text-[#09226C] font-extrabold text-xs uppercase tracking-wide shadow-sm cursor-pointer"
            >
              Show {pagination.total || products.length} Styles
            </button>
          </div>
        </div>
      )}

      {/* Mobile Sort By Bottom Sheet */}
      {mobileSortOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-end"
          onClick={() => setMobileSortOpen(false)}
        >
          <div
            className="w-full bg-white rounded-t-3xl p-5 space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#09226C]/10 pb-3">
              <h2 className="font-display text-2xl text-[#09226C]">Sort By</h2>
              <button
                type="button"
                onClick={() => setMobileSortOpen(false)}
                className="p-1.5 rounded-full hover:bg-[#FFF9EB] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-1.5">
              {[
                { key: 'newest', label: 'Newest / Featured' },
                { key: 'popular', label: 'Most Popular' },
                { key: 'price_asc', label: 'Price: Low to High' },
                { key: 'price_desc', label: 'Price: High to Low' },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => {
                    updateFilter('sort', opt.key);
                    setMobileSortOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-4 py-3 rounded-2xl text-sm font-bold transition cursor-pointer ${
                    sort === opt.key
                      ? 'bg-[#FFF9EB] text-[#09226C] border border-[#FEB50D]'
                      : 'text-[#09226C]/80 hover:bg-[#FFF9EB]/60'
                  }`}
                >
                  <span>{opt.label}</span>
                  {sort === opt.key && <Check className="w-4 h-4 text-[#09226C]" />}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
