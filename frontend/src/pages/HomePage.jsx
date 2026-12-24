import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight, Feather, Gem, History, Search, ShieldCheck, Smile, Sparkles, X } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useStore } from '../context/StoreContext';
import ProductCard from '../components/ProductCard';
import MowsLogo from '../components/MowsLogo';
import HoverImageCarousel from '../components/HoverImageCarousel';
import {
  DEFAULT_AGE_CATEGORIES,
  DEFAULT_CUSTOMER_GALLERY,
  DEFAULT_GENDER_OPTIONS,
  DEFAULT_SHOP_THE_LOOK,
  extractActiveBannerUrls,
  FALLBACK_PRODUCTS,
  isScheduleActive,
  parseJsonList,
  resolveBannerDestinationLink,
  resolveCategoryLink,
  resolveHomepageSectionOrder,
  resolveOptionalLink,
} from '../lib/fallbackData';
import {
  HeroMotionGraphics,
  MowsBrushStroke,
  MowsThreeSparks,
  MowsYellowCrown,
} from '../components/MowsMotionElements';

const DOODLE_ICONS = ['crown', 'sun', 'star', 'crown', 'mountain'];

function getMobileBannerImageClass(fitMode, mobileSrc, desktopSrc) {
  if (fitMode !== 'cover') return 'h-auto object-contain';
  if (mobileSrc && mobileSrc !== desktopSrc) return 'aspect-[4/5] object-cover';
  return 'aspect-[4/3] object-cover';
}

function SmartLink({ to = '/shop', children, className = '', style = {} }) {
  const target = to || '/shop';
  if (/^https?:\/\//i.test(target)) {
    return (
      <a href={target} target="_blank" rel="noreferrer" className={className} style={style}>
        {children}
      </a>
    );
  }
  return (
    <Link to={target} className={className} style={style}>
      {children}
    </Link>
  );
}

export default function HomePage() {
  const {
    settings,
    collections,
    categories,
    sectionPreviews,
    catalogRules,
    newArrivals,
    featuredStyles,
    recentlyPurchased,
    hasRecentOrders,
    recentlyViewed,
    recentSearches,
    clearBrowsingHistory,
    loading: storeLoading,
  } = useStore();
  const [searchSuggestions, setSearchSuggestions] = useState([]);

  useEffect(() => {
    const latestQuery = recentSearches?.[0];
    if (!latestQuery) {
      setSearchSuggestions([]);
      return undefined;
    }
    let active = true;
    apiRequest(`/products?search=${encodeURIComponent(latestQuery)}&limit=6`)
      .then((res) => {
        if (active) setSearchSuggestions(res?.items || []);
      })
      .catch(() => active && setSearchSuggestions([]));
    return () => {
      active = false;
    };
  }, [recentSearches]);

  const personalRecommendations = useMemo(() => {
    const justLandedIds = new Set(
      (newArrivals?.length ? newArrivals : featuredStyles || []).slice(0, 4).map((p) => Number(p.id))
    );
    const seen = new Set();
    const out = [];
    for (const p of recentlyViewed || []) {
      if (p?.id && !seen.has(Number(p.id))) {
        seen.add(Number(p.id));
        out.push(p);
      }
    }
    for (const p of searchSuggestions || []) {
      if (p?.id && !seen.has(Number(p.id)) && !justLandedIds.has(Number(p.id))) {
        seen.add(Number(p.id));
        out.push(p);
      }
    }
    return out.slice(0, 5);
  }, [recentlyViewed, searchSuggestions, newArrivals, featuredStyles]);
  const displayArrivals = useMemo(() => {
    const allPool = newArrivals?.length ? newArrivals : featuredStyles || [];
    if (settings.just_landed_ids_json) {
      try {
        const picked = JSON.parse(settings.just_landed_ids_json);
        if (Array.isArray(picked) && picked.length > 0) {
          const pickedSet = picked.map(Number);
          const custom = pickedSet.map((id) => allPool.find((p) => Number(p.id) === id)).filter(Boolean);
          if (custom.length > 0) return custom.slice(0, 4);
        }
      } catch {}
    }
    return allPool.slice(0, 4);
  }, [newArrivals, featuredStyles, settings.just_landed_ids_json]);

  const displayRecent = useMemo(() => {
    const justLandedIds = new Set(displayArrivals.map((p) => Number(p.id)));
    const allPool = recentlyPurchased?.length ? recentlyPurchased : featuredStyles?.length ? featuredStyles : newArrivals;
    if (settings.recent_product_ids_json) {
      try {
        const picked = JSON.parse(settings.recent_product_ids_json);
        if (Array.isArray(picked) && picked.length > 0) {
          const pickedSet = picked.map(Number);
          const poolAll = [...(recentlyPurchased || []), ...(featuredStyles || []), ...(newArrivals || [])];
          const custom = pickedSet.map((id) => poolAll.find((p) => Number(p.id) === id)).filter(Boolean);
          if (custom.length > 0) return custom.filter((p) => !justLandedIds.has(Number(p.id))).slice(0, 5);
        }
      } catch {}
    }
    const filtered = allPool.filter((p) => !justLandedIds.has(Number(p.id)));
    return (filtered.length >= 4 ? filtered : allPool).slice(0, 5);
  }, [displayArrivals, recentlyPurchased, featuredStyles, newArrivals, settings.recent_product_ids_json]);
  const shopTheLookItems = parseJsonList(settings.shop_the_look_json, DEFAULT_SHOP_THE_LOOK);
  const galleryItems = parseJsonList(settings.customer_gallery_json, DEFAULT_CUSTOMER_GALLERY);

  const slides = useMemo(() => {
    const fallbackSlide = {
      id: 'default-hero',
      enabled: true,
      mode:
        settings.hero_mode ||
        ((settings.hero_image || '').startsWith('/uploads/') ? 'full_banner' : 'split'),
      image: settings.hero_image || '/assets/hero-mows-banner.jpg',
      desktop_image: settings.hero_image || '/assets/hero-mows-banner.jpg',
      mobile_image: '',
      bg_color: settings.hero_bg_color || '#FDF7EB',
      bg_image: settings.hero_bg_image || '',
      show_logo: settings.hero_show_logo !== '0',
      headline_top: settings.hero_headline_top || 'Little styles.',
      headline_accent: settings.hero_headline_accent || 'Big personalities.',
      subtext: settings.hero_subtext || 'Discover modern everyday fashion for little explorers.',
      primary_btn_text: settings.hero_btn_text || 'Shop New Arrivals',
      primary_btn_link: settings.hero_btn_link || '/new-arrivals',
      primary_btn_bg: settings.hero_btn_bg || '#09226C',
      primary_btn_text_color: settings.hero_btn_text_color || '#FFFFFF',
      secondary_btn_text: settings.hero_secondary_btn_text || '',
      secondary_btn_link: settings.hero_secondary_btn_link || '/collections',
    };

    if (settings.hero_banners_json) {
      try {
        const parsed = JSON.parse(settings.hero_banners_json);
        if (Array.isArray(parsed)) {
          return parsed
            .filter((s) => s && s.enabled !== false && (s.desktop_image || s.image || s.mobile_image) && isScheduleActive(s))
            .slice(0, 10);
        }
      } catch {
        // Ignore malformed JSON and use fallback slide
      }
    }
    return settings.hero_image ? [fallbackSlide] : [];
  }, [settings]);

  const midSlides = useMemo(() => {
    if (settings.show_mid_banner === '0') return [];
    if (settings.mid_banners_json) {
      try {
        const parsed = JSON.parse(settings.mid_banners_json);
        if (Array.isArray(parsed)) {
          return parsed
            .filter((s) => s && s.enabled !== false && (s.desktop_image || s.image || s.mobile_image) && isScheduleActive(s))
            .slice(0, 5);
        }
      } catch {}
    }
    return [];
  }, [settings.show_mid_banner, settings.mid_banners_json]);

  const [slideIdx, setSlideIdx] = useState(0);
  const [heroHovered, setHeroHovered] = useState(false);
  const [midSlideIdx, setMidSlideIdx] = useState(0);
  const [midHovered, setMidHovered] = useState(false);
  const [hoveredKey, setHoveredKey] = useState(null);
  const heroTouchXRef = useRef(null);
  const midTouchXRef = useRef(null);

  useEffect(() => {
    if (slideIdx >= slides.length) setSlideIdx(0);
  }, [slides.length, slideIdx]);

  useEffect(() => {
    if (midSlideIdx >= midSlides.length) setMidSlideIdx(0);
  }, [midSlides.length, midSlideIdx]);

  useEffect(() => {
    if (slides.length <= 1) return undefined;
    if (heroHovered) {
      let repeatTimer = null;
      const firstTimer = setTimeout(() => {
        setSlideIdx((prev) => (prev + 1) % slides.length);
        repeatTimer = setInterval(() => {
          setSlideIdx((prev) => (prev + 1) % slides.length);
        }, 1800);
      }, 450);
      return () => {
        clearTimeout(firstTimer);
        if (repeatTimer) clearInterval(repeatTimer);
      };
    }
    const timer = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % slides.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [slides.length, heroHovered]);

  useEffect(() => {
    if (midSlides.length <= 1) return undefined;
    if (midHovered) {
      let repeatTimer = null;
      const firstTimer = setTimeout(() => {
        setMidSlideIdx((prev) => (prev + 1) % midSlides.length);
        repeatTimer = setInterval(() => {
          setMidSlideIdx((prev) => (prev + 1) % midSlides.length);
        }, 1800);
      }, 450);
      return () => {
        clearTimeout(firstTimer);
        if (repeatTimer) clearInterval(repeatTimer);
      };
    }
    const timer = setInterval(() => {
      setMidSlideIdx((prev) => (prev + 1) % midSlides.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [midSlides.length, midHovered]);

  const activeMidSlide = midSlides[midSlideIdx] || midSlides[0];

  const activeSlide = slides[slideIdx] || slides[0];
  const isFullBanner = activeSlide
    ? activeSlide.mode === 'full_banner' ||
      (!activeSlide.mode && (activeSlide.image || '').startsWith('/uploads/'))
    : false;
  const heroBgColor = activeSlide?.bg_color || '#FDF7EB';
  const heroImage = activeSlide?.desktop_image || activeSlide?.image || '/assets/hero-mows-banner.jpg';
  const heroMobileImage = activeSlide?.mobile_image || '';
  const heroFocal = activeSlide?.focal_point || 'center';

  return (
    <div className="relative z-10 bg-transparent">
      {/* Section 3: Dynamic Hero / Campaign Banner Carousel (Skeleton while hydrating to avoid old-banner flash) */}
      {storeLoading ? (
        <section className="max-w-[1320px] mx-auto sm:px-6 lg:px-8 sm:py-4">
          <div className="w-full aspect-[4/3] sm:aspect-[12/5] sm:rounded-2xl bg-[#FFF4D6]/80 animate-pulse border border-[#09226C]/10" />
        </section>
      ) : activeSlide && (
      <section
        onMouseEnter={() => setHeroHovered(true)}
        onMouseLeave={() => setHeroHovered(false)}
        onTouchStart={(e) => {
          heroTouchXRef.current = e.touches?.[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          if (heroTouchXRef.current === null || slides.length <= 1) return;
          const delta = (e.changedTouches?.[0]?.clientX ?? heroTouchXRef.current) - heroTouchXRef.current;
          heroTouchXRef.current = null;
          if (Math.abs(delta) < 35) return;
          setSlideIdx((prev) => (delta < 0 ? (prev + 1) % slides.length : (prev - 1 + slides.length) % slides.length));
        }}
        className="group relative overflow-hidden border-b border-[#09226C]/10 transition-colors duration-300"
        style={{
          backgroundColor: heroBgColor,
          ...(activeSlide.bg_image
            ? {
                backgroundImage: `url(${activeSlide.bg_image})`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
              }
            : {}),
        }}
      >
        {isFullBanner ? (
          <div className="max-w-[1320px] mx-auto sm:px-6 lg:px-8 sm:py-4">
            <div className="relative overflow-hidden sm:rounded-2xl sm:border sm:border-[#09226C]/10 sm:shadow-xs flex items-center justify-center">
              <HeroMotionGraphics isFullBanner />
              {resolveBannerDestinationLink(activeSlide.primary_btn_link) ? (
                <SmartLink to={resolveBannerDestinationLink(activeSlide.primary_btn_link)} className="block w-full relative z-10">
                  <img
                    src={heroImage}
                    alt={activeSlide.alt_text || activeSlide.headline_top || activeSlide.title || 'MOWS Promotional Banner'}
                    style={{ objectPosition: heroFocal }}
                    className={`hidden sm:block w-full ${
                      activeSlide.fit_mode !== 'cover'
                        ? 'h-auto sm:max-h-[520px] object-contain'
                        : 'aspect-[12/5] object-cover'
                    } mx-auto transition-transform duration-700 ease-out ${
                      heroHovered ? 'scale-[1.02]' : 'scale-100'
                    }`}
                    onError={(e) => {
                      e.currentTarget.src = '/assets/hero-mows-banner.jpg';
                    }}
                  />
                  <img
                    src={heroMobileImage || heroImage}
                    alt={activeSlide.alt_text || activeSlide.headline_top || activeSlide.title || 'MOWS Promotional Banner'}
                    style={{ objectPosition: heroFocal }}
                    className={`sm:hidden w-full mx-auto block ${getMobileBannerImageClass(
                      activeSlide.fit_mode,
                      heroMobileImage,
                      heroImage
                    )}`}
                    onError={(e) => {
                      e.currentTarget.src = '/assets/hero-mows-banner.jpg';
                    }}
                  />
                </SmartLink>
              ) : (
                <>
                  <img
                    src={heroImage}
                    alt={activeSlide.alt_text || activeSlide.headline_top || activeSlide.title || 'MOWS Showcase Banner'}
                    style={{ objectPosition: heroFocal }}
                    className={`hidden sm:block relative z-10 w-full ${
                      activeSlide.fit_mode !== 'cover'
                        ? 'h-auto sm:max-h-[520px] object-contain'
                        : 'aspect-[12/5] object-cover'
                    } mx-auto transition-transform duration-700 ease-out ${
                      heroHovered ? 'scale-[1.02]' : 'scale-100'
                    }`}
                    onError={(e) => {
                      e.currentTarget.src = '/assets/hero-mows-banner.jpg';
                    }}
                  />
                  <img
                    src={heroMobileImage || heroImage}
                    alt={activeSlide.alt_text || activeSlide.headline_top || activeSlide.title || 'MOWS Showcase Banner'}
                    style={{ objectPosition: heroFocal }}
                    className={`sm:hidden relative z-10 w-full mx-auto block ${getMobileBannerImageClass(
                      activeSlide.fit_mode,
                      heroMobileImage,
                      heroImage
                    )}`}
                    onError={(e) => {
                      e.currentTarget.src = '/assets/hero-mows-banner.jpg';
                    }}
                  />
                </>
              )}

              {activeSlide.show_overlay_btn && activeSlide.primary_btn_text && resolveBannerDestinationLink(activeSlide.primary_btn_link) && (
                typeof activeSlide.btn_x === 'number' && typeof activeSlide.btn_y === 'number' ? (
                  <div
                    style={{
                      left: `${Math.max(14, Math.min(86, activeSlide.btn_x))}%`,
                      top: `${Math.max(16, Math.min(86, activeSlide.btn_y))}%`,
                      transform: 'translate(-50%, -50%)',
                    }}
                    className="absolute z-20 pointer-events-none"
                  >
                    <SmartLink
                      to={resolveBannerDestinationLink(activeSlide.primary_btn_link)}
                      style={{
                        backgroundColor: activeSlide.primary_btn_bg || '#09226C',
                        color: activeSlide.primary_btn_text_color || '#FFFFFF',
                      }}
                      className="pointer-events-auto inline-flex items-center gap-2 px-5 sm:px-7 py-2 sm:py-3 rounded-full font-bold text-xs sm:text-sm shadow-lg hover:brightness-110 mows-btn-bounce whitespace-nowrap"
                    >
                      <span>{activeSlide.primary_btn_text}</span>
                      <ArrowRight className="w-4 h-4" />
                    </SmartLink>
                  </div>
                ) : (
                  <div
                    className={`absolute z-20 pointer-events-none flex ${
                      activeSlide.overlay_btn_position === 'center'
                        ? 'inset-0 items-center justify-center'
                        : activeSlide.overlay_btn_position === 'bottom-left'
                        ? 'bottom-5 left-6 sm:bottom-10 sm:left-12'
                        : activeSlide.overlay_btn_position === 'bottom-right'
                        ? 'bottom-5 right-6 sm:bottom-10 sm:right-12'
                        : 'bottom-6 sm:bottom-11 left-1/2 -translate-x-1/2'
                    }`}
                  >
                    <SmartLink
                      to={resolveBannerDestinationLink(activeSlide.primary_btn_link)}
                      style={{
                        backgroundColor: activeSlide.primary_btn_bg || '#09226C',
                        color: activeSlide.primary_btn_text_color || '#FFFFFF',
                      }}
                      className="pointer-events-auto inline-flex items-center gap-2 px-6 sm:px-8 py-2.5 sm:py-3 rounded-full font-bold text-xs sm:text-sm shadow-lg hover:brightness-110 mows-btn-bounce whitespace-nowrap"
                    >
                      <span>{activeSlide.primary_btn_text}</span>
                      <ArrowRight className="w-4 h-4" />
                    </SmartLink>
                  </div>
                )
              )}
            </div>
          </div>
        ) : (
          <div className="max-w-[1320px] mx-auto relative lg:min-h-[430px] xl:min-h-[475px] flex flex-col lg:flex-row items-center">
            <HeroMotionGraphics />
            {/* Desktop Background / Right-side Kids Artwork */}
            <div className="hidden lg:block absolute inset-0 pointer-events-none">
              <img
                src={heroImage}
                alt="MOWS Kids Clothing Collection"
                className="w-full h-full object-cover object-right"
                onError={(e) => {
                  e.currentTarget.src = '/assets/hero-mows-banner.jpg';
                }}
              />
              {heroImage !== '/assets/hero-mows-banner.jpg' && (
                <div
                  className="absolute inset-y-0 left-0 w-1/2"
                  style={{
                    background: `linear-gradient(90deg, ${heroBgColor} 45%, transparent 100%)`,
                  }}
                />
              )}
            </div>

            {/* Left Dynamic Content Column */}
            <div className="relative z-10 w-full lg:w-[40%] xl:w-[37%] px-5 sm:px-10 lg:pl-12 xl:pl-16 py-8 sm:py-10 flex flex-col items-center text-center">
              {activeSlide.show_logo !== false && (
                <div className="mb-2 animate-mows-fade-up">
                  <MowsLogo
                    variant="dark"
                    logoUrl={settings.logo_url}
                    animated={settings.logo_animated !== '0'}
                    className="h-20 sm:h-24 xl:h-28"
                  />
                </div>
              )}

              <h1 className="font-display text-[36px] sm:text-[56px] xl:text-[64px] leading-[0.96] text-[#09226C] animate-mows-fade-up">
                <span className="block">{activeSlide.headline_top || 'Little styles.'}</span>
                <span className="text-[#FEB50D] relative inline-block mt-1">
                  <span>{activeSlide.headline_accent || 'Big personalities.'}</span>
                  <MowsBrushStroke className="w-full h-4 -mt-1" showSecondary />
                </span>
              </h1>

              {activeSlide.subtext && (
                <p className="mt-3 text-sm sm:text-base font-medium text-[#09226C]/90 max-w-xs leading-snug animate-mows-fade-up animate-delay-100">
                  {activeSlide.subtext}
                </p>
              )}

              <div className="mt-5 flex flex-wrap items-center justify-center gap-3 animate-mows-fade-up animate-delay-200">
                {activeSlide.primary_btn_text && resolveBannerDestinationLink(activeSlide.primary_btn_link) && (
                  <SmartLink
                    to={resolveBannerDestinationLink(activeSlide.primary_btn_link)}
                    style={{
                      backgroundColor: activeSlide.primary_btn_bg || '#09226C',
                      color: activeSlide.primary_btn_text_color || '#FFFFFF',
                    }}
                    className="inline-flex items-center gap-2.5 px-7 py-3 rounded-full font-bold text-sm shadow-md hover:brightness-110 mows-btn-bounce"
                  >
                    <span>{activeSlide.primary_btn_text}</span>
                    <ArrowRight className="w-4 h-4" />
                  </SmartLink>
                )}
              </div>
            </div>

            {/* Mobile/Tablet Hero Photo View */}
            <div className="lg:hidden w-full overflow-hidden relative bg-[#FFF9EB] aspect-[4/3] sm:aspect-[8/3]">
              <img
                src={heroImage}
                alt="MOWS Kids Clothing Collection"
                className={`w-full h-full object-cover ${
                  heroImage === '/assets/hero-mows-banner.jpg' ? 'object-right' : 'object-top'
                }`}
                onError={(e) => {
                  e.currentTarget.src = '/assets/hero-mows-banner.jpg';
                }}
              />
            </div>
          </div>
        )}

        {/* Carousel Controls (Edge-tucked hover controls on desktop, touch swipe + safe-zone dots) */}
        {slides.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => setSlideIdx((prev) => (prev - 1 + slides.length) % slides.length)}
              aria-label="Previous banner"
              className="hidden sm:flex absolute left-2 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-white/85 hover:bg-[#FEB50D] text-[#09226C] shadow-md items-center justify-center opacity-0 group-hover:opacity-100 transition cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setSlideIdx((prev) => (prev + 1) % slides.length)}
              aria-label="Next banner"
              className="hidden sm:flex absolute right-2 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-white/85 hover:bg-[#FEB50D] text-[#09226C] shadow-md items-center justify-center opacity-0 group-hover:opacity-100 transition cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 bg-white/85 backdrop-blur-xs px-3 py-1 rounded-full shadow-xs">
              {slides.map((s, idx) => (
                <button
                  key={s.id || idx}
                  type="button"
                  onClick={() => setSlideIdx(idx)}
                  aria-label={`Show banner ${idx + 1}`}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    idx === slideIdx ? 'w-6 bg-[#09226C]' : 'w-2 bg-[#09226C]/30 hover:bg-[#FEB50D]'
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </section>
      )}

      {/* Quick Shop by Age & Gender Chips */}
      {(() => {
        const activeAges = (catalogRules?.age_categories || DEFAULT_AGE_CATEGORIES).filter(
          (a) => !a.effective_blocked && a.enabled !== false && Number(a.in_stock_count ?? 1) > 0
        );
        const activeGenders = (catalogRules?.genders || DEFAULT_GENDER_OPTIONS).filter(
          (g) => !g.effective_blocked && g.enabled !== false && Number(g.product_count ?? 1) > 0
        );
        if (activeAges.length === 0 && activeGenders.length <= 1) return null;
        return (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-5">
            <div className="flex items-center justify-center sm:justify-between flex-wrap gap-2.5 bg-white/85 rounded-2xl border border-[#09226C]/10 px-4 py-2.5 shadow-2xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-nav text-xs font-extrabold uppercase tracking-wider text-[#09226C] inline-flex items-center gap-1.5 mr-1">
                  <Sparkles className="w-3.5 h-3.5 text-[#FEB50D]" />
                  {activeGenders.length > 1 ? 'Shop by Kids Age:' : `Shop by ${activeGenders[0]?.label || 'Kids'} Age:`}
                </span>
                {activeAges.map((a) => (
                  <Link
                    key={a.id}
                    to={`/shop?age_group=${encodeURIComponent(a.id)}`}
                    className="px-3.5 py-1 rounded-full bg-[#FFF9EB] hover:bg-[#FEB50D] text-[#09226C] border border-[#09226C]/15 text-xs font-bold transition-colors"
                  >
                    {a.label}
                  </Link>
                ))}
              </div>
              {activeGenders.length > 1 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-nav text-[11px] font-bold uppercase tracking-wider text-[#09226C]/65 mr-0.5">
                    Gender:
                  </span>
                  {activeGenders.map((g) => (
                    <Link
                      key={g.id}
                      to={`/shop?gender=${encodeURIComponent(g.label)}`}
                      className="px-3 py-1 rounded-full bg-[#EAF2FA] hover:bg-[#09226C] hover:text-white text-[#09226C] border border-[#09226C]/15 text-xs font-bold transition-colors"
                    >
                      {g.label}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* Admin-Controlled Reorderable Homepage Sections */}
      <div className="pt-2 sm:pt-4">
      {(() => {
        const orderedKeys = resolveHomepageSectionOrder(settings.homepage_section_order);
        const sections = {
          find_your_vibe: () => (
            <section id="shop-by-style" className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-4">
              <div className="text-center max-w-xl mx-auto mb-8">
                <div className="inline-flex items-center gap-2.5">
                  <MowsThreeSparks className="w-7 h-7 sm:w-8 sm:h-8 -mt-2" />
                  <h2 className="font-display text-3xl sm:text-4xl lg:text-[42px] text-[#09226C] relative inline-block">
                    FIND YOUR VIBE
                    <MowsBrushStroke className="w-full h-3 -mt-1 opacity-85" />
                  </h2>
                  <MowsYellowCrown className="w-8 h-7 sm:w-9 sm:h-8 -mt-2" />
                </div>
                <p className="text-sm sm:text-base text-[#09226C]/75 mt-2">
                  Every little personality has its own style.
                </p>
              </div>

              <div className="flex lg:grid lg:grid-cols-5 gap-4 overflow-x-auto pb-3 lg:pb-0 snap-x">
                {collections.slice(0, 5).map((col, idx) => {
                  const mainCover = col.image_url || '/assets/collections/mini-rebels.jpg';
                  const styleImages = [mainCover, ...(col.preview_images || [])];
                  return (
                  <Link
                    key={col.slug}
                    to={`/collections/${col.slug}`}
                    onMouseEnter={() => setHoveredKey(`style-${col.slug}`)}
                    onMouseLeave={() => setHoveredKey(null)}
                    className="group min-w-[215px] sm:min-w-[240px] lg:min-w-0 snap-start aspect-[4/5] rounded-2xl border border-[#09226C]/12 mows-card-hover relative overflow-hidden shadow-xs bg-[#FFFDF8]"
                  >
                    <HoverImageCarousel
                      images={styleImages}
                      fallbackSrc={mainCover}
                      alt={col.name}
                      hovered={hoveredKey === `style-${col.slug}`}
                      className="w-full h-full object-cover object-top"
                    />
                    <span className="absolute top-2.5 right-2.5 text-[#FEB50D] text-sm font-bold animate-mows-twinkle z-10 drop-shadow-xs">
                      {DOODLE_ICONS[idx % DOODLE_ICONS.length] === 'crown' ? '♛' : DOODLE_ICONS[idx % DOODLE_ICONS.length] === 'sun' ? '☼' : '★'}
                    </span>
                    <div className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-[#09226C]/90 via-[#09226C]/50 to-transparent px-3.5 pb-3 pt-10 text-center">
                      <span className="inline-block px-3.5 py-1 rounded-full bg-white/95 text-[#09226C] font-display text-base sm:text-lg leading-tight shadow-xs">
                        {col.name}
                      </span>
                      {col.tagline && (
                        <p className="text-[11px] font-semibold text-white/90 mt-1 line-clamp-1">{col.tagline}</p>
                      )}
                    </div>
                  </Link>
                  );
                })}
              </div>
            </section>
          ),

          recently_viewed: () =>
            settings.show_recently_viewed !== '0' &&
            (personalRecommendations.length > 0 || (recentSearches || []).length > 0) && (
              <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 pb-6">
                <div className="bg-white/90 rounded-3xl border border-[#09226C]/12 p-5 sm:p-6 shadow-xs space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#09226C]/65">
                        <History className="w-3.5 h-3.5 text-[#FEB50D]" /> Pick Up Where You Left Off
                      </span>
                      <h2 className="font-display text-2xl sm:text-3xl text-[#09226C] leading-none mt-0.5">
                        {(recentlyViewed || []).length > 0
                          ? 'RECENTLY VIEWED BY YOU'
                          : 'SUGGESTIONS FOR YOUR SEARCH'}
                      </h2>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {(recentSearches || []).slice(0, 4).map((q) => (
                        <Link
                          key={q}
                          to={`/shop?search=${encodeURIComponent(q)}`}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#FFF9EB] hover:bg-[#FEB50D] text-[#09226C] border border-[#09226C]/15 text-xs font-bold transition-colors"
                        >
                          <Search className="w-3 h-3" /> {q}
                        </Link>
                      ))}
                      <button
                        type="button"
                        onClick={clearBrowsingHistory}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold text-[#09226C]/60 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                      >
                        <X className="w-3 h-3" /> Clear
                      </button>
                    </div>
                  </div>

                  {personalRecommendations.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5 sm:gap-4">
                      {personalRecommendations.map((product) => (
                        <ProductCard key={`viewed-${product.id}`} product={product} />
                      ))}
                    </div>
                  )}
                </div>
              </section>
            ),

          just_landed: () => (
            <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 pb-8">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
                <div>
                  <h2 className="font-display text-3xl sm:text-4xl lg:text-[42px] text-[#09226C] inline-flex items-center gap-2">
                    <MowsThreeSparks className="w-6 h-6 -mt-2" />
                    <span>JUST LANDED</span>
                    <MowsYellowCrown className="w-8 h-7 -mt-2" />
                  </h2>
                  <p className="text-sm text-[#09226C]/75 mt-0.5">Fresh looks for every adventure.</p>
                </div>
                <SmartLink
                  to={settings.arrivals_btn_link || '/new-arrivals'}
                  className="inline-flex items-center gap-2 self-start sm:self-auto px-5 py-2.5 rounded-full bg-[#09226C] text-white text-xs font-bold tracking-wide hover:bg-[#09226C]/90 mows-btn-bounce"
                >
                  {settings.arrivals_btn_text || 'VIEW ALL NEW ARRIVALS'}
                  <ArrowRight className="w-3.5 h-3.5 text-[#FEB50D]" />
                </SmartLink>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                <div className="lg:col-span-9 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3.5 sm:gap-4">
                  {displayArrivals.map((product) => (
                    <ProductCard key={product.id} product={product} />
                  ))}
                </div>

                <SmartLink
                  to={settings.promo_banner_link || '/shop'}
                  onMouseEnter={() => setHoveredKey('promo-card')}
                  onMouseLeave={() => setHoveredKey(null)}
                  className="group lg:col-span-3 rounded-3xl bg-gradient-to-br from-[#FEB50D] via-[#FFC947] to-[#FFF4D6] p-4 sm:p-5 border border-[#09226C]/10 shadow-sm mows-card-hover flex flex-col justify-between gap-3 relative overflow-hidden min-h-[420px]"
                >
                  <svg
                    className="absolute bottom-0 right-0 w-full h-16 pointer-events-none opacity-85 z-0 animate-mows-swoosh"
                    viewBox="0 0 280 90"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <path d="M0 64 C90 42, 190 78, 280 34 L280 90 L0 90 Z" fill="#09226C" />
                  </svg>

                  {/* Compact Top Header (~22% height) so Carousel Image Fills ~75%+ of the Card */}
                  <div className="relative z-10 flex items-start justify-between gap-2 shrink-0">
                    <div>
                      <span className="inline-block text-[10px] font-extrabold uppercase tracking-widest text-[#09226C]/80">
                        MOWS Everyday Edit
                      </span>
                      <h3 className="font-display text-2xl sm:text-[26px] text-[#09226C] leading-tight mt-0.5">
                        {settings.promo_banner_title || 'Style. Comfort. Play.'}
                      </h3>
                    </div>
                    <MowsYellowCrown className="w-7 h-6 shrink-0 mt-0.5" />
                  </div>

                  {/* Large Carousel Frame Taking ~75%+ of the Card */}
                  <div className="flex-1 w-full aspect-[4/5] min-h-[290px] sm:min-h-[340px] rounded-2xl overflow-hidden relative z-10 border-2 border-white shadow-sm bg-white">
                    {(() => {
                      const shownImgs = new Set(displayArrivals.map((p) => p.primary_image));
                      const customSlides = extractActiveBannerUrls(settings.promo_banners_json);
                      const pool = sectionPreviews?.promo_banner || [];
                      const nonDup = pool.filter((img) => !shownImgs.has(img));
                      const mainPromo = settings.promo_banner_image || '/assets/promo-style.jpg';
                      const promoImgs =
                        customSlides.length > 0
                          ? [...customSlides, ...nonDup]
                          : [mainPromo, ...(nonDup.length > 0 ? nonDup : pool)];
                      return (
                        <HoverImageCarousel
                          images={promoImgs}
                          fallbackSrc={mainPromo}
                          alt="MOWS Everyday Fit"
                          hovered={hoveredKey === 'promo-card'}
                          autoPlayMs={3800}
                          showDots
                          className="w-full h-full object-cover object-top"
                        />
                      );
                    })()}
                  </div>
                </SmartLink>
              </div>
            </section>
          ),

          shop_by_category: () =>
            categories.length > 0 && (
              <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 pb-6">
                <div className="text-center max-w-xl mx-auto mb-7">
                  <div className="inline-flex items-center gap-2.5">
                    <MowsThreeSparks className="w-6 h-6 sm:w-7 sm:h-7 -mt-2" />
                    <h2 className="font-display text-3xl sm:text-4xl lg:text-[42px] text-[#09226C] relative inline-block">
                      SHOP BY CATEGORY
                      <MowsBrushStroke className="w-full h-3 -mt-1 opacity-85" />
                    </h2>
                    <MowsYellowCrown className="w-8 h-7 sm:w-9 sm:h-8 -mt-2" />
                  </div>
                  <p className="text-sm text-[#09226C]/75 mt-1.5">
                    Modern Korean-inspired silhouettes crafted for boys aged 4–16.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
                  {categories.map((cat, idx) => {
                    const mainCatImg = cat.image_url || '/assets/categories/tshirts.jpg';
                    const catImages = [mainCatImg, ...(cat.preview_images || [])];
                    const catHoverKey = `cat-${cat.id || cat.slug || idx}`;
                    return (
                    <SmartLink
                      key={cat.id || cat.slug}
                      to={resolveCategoryLink(cat)}
                      onMouseEnter={() => setHoveredKey(catHoverKey)}
                      onMouseLeave={() => setHoveredKey(null)}
                      className="group aspect-[4/5] rounded-2xl border border-[#09226C]/12 mows-card-hover relative overflow-hidden shadow-xs bg-[#FFFDF8]"
                    >
                      <HoverImageCarousel
                        images={catImages}
                        fallbackSrc={mainCatImg}
                        alt={cat.name}
                        hovered={hoveredKey === catHoverKey}
                        className="w-full h-full object-cover object-top"
                      />
                      <span className="absolute top-3 right-3 text-[#FEB50D] text-lg font-bold animate-mows-twinkle z-10 drop-shadow-xs">
                        {idx % 2 === 0 ? '☆' : '♛'}
                      </span>
                      <div className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-[#09226C]/85 via-[#09226C]/35 to-transparent px-3 pb-3 pt-10 flex items-end justify-between gap-2">
                        <div className="inline-flex flex-col bg-white/95 backdrop-blur-xs rounded-2xl px-3 py-1.5 shadow-xs min-w-0">
                          <h3 className="font-display text-base sm:text-lg text-[#09226C] leading-none truncate">
                            {cat.name}
                          </h3>
                          {cat.tagline && (
                            <p className="font-nav text-[10px] font-medium text-[#09226C]/65 mt-0.5 truncate">
                              {cat.tagline}
                            </p>
                          )}
                        </div>
                        <span className="w-7 h-7 rounded-full bg-[#FEB50D] text-[#09226C] flex items-center justify-center shrink-0 shadow-xs">
                          <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </SmartLink>
                    );
                  })}
                </div>
              </section>
            ),

          mid_carousel: () =>
            activeMidSlide && (
              <section
                className="max-w-[1320px] mx-auto px-0 sm:px-6 lg:px-8 pb-10"
                onMouseEnter={() => setMidHovered(true)}
                onMouseLeave={() => setMidHovered(false)}
                onTouchStart={(e) => {
                  midTouchXRef.current = e.touches?.[0]?.clientX ?? null;
                }}
                onTouchEnd={(e) => {
                  if (midTouchXRef.current === null || midSlides.length <= 1) return;
                  const delta = (e.changedTouches?.[0]?.clientX ?? midTouchXRef.current) - midTouchXRef.current;
                  midTouchXRef.current = null;
                  if (Math.abs(delta) < 35) return;
                  setMidSlideIdx((prev) => (delta < 0 ? (prev + 1) % midSlides.length : (prev - 1 + midSlides.length) % midSlides.length));
                }}
              >
                <div
                  className="group relative rounded-none sm:rounded-2xl overflow-hidden border-y sm:border border-[#09226C]/12 shadow-sm mows-card-hover flex items-center justify-center"
                  style={{ backgroundColor: activeMidSlide.bg_color || '#FDF7EB' }}
                >
                  <HeroMotionGraphics isFullBanner />

                  {resolveBannerDestinationLink(activeMidSlide.primary_btn_link) ? (
                    <SmartLink to={resolveBannerDestinationLink(activeMidSlide.primary_btn_link)} className="block w-full relative z-10">
                      <img
                        src={activeMidSlide.desktop_image || activeMidSlide.image || '/assets/theme/mega-sale-banner.png'}
                        alt={activeMidSlide.alt_text || activeMidSlide.title || 'Mega Sale — Up to 50% OFF'}
                        style={{ objectPosition: activeMidSlide.focal_point || 'center' }}
                        className={`hidden sm:block w-full ${
                          activeMidSlide.fit_mode !== 'cover'
                            ? 'h-auto sm:max-h-[500px] object-contain'
                            : 'aspect-[12/5] object-cover'
                        } mx-auto transition-transform duration-700 ease-out ${
                          midHovered ? 'scale-[1.02]' : 'scale-100'
                        }`}
                        onError={(e) => {
                          e.currentTarget.src = '/assets/theme/mega-sale-banner.png';
                        }}
                      />
                      <img
                        src={activeMidSlide.mobile_image || activeMidSlide.desktop_image || activeMidSlide.image || '/assets/theme/mega-sale-banner.png'}
                        alt={activeMidSlide.alt_text || activeMidSlide.title || 'Mega Sale — Up to 50% OFF'}
                        style={{ objectPosition: activeMidSlide.focal_point || 'center' }}
                        className={`sm:hidden w-full mx-auto block ${getMobileBannerImageClass(
                          activeMidSlide.fit_mode,
                          activeMidSlide.mobile_image,
                          activeMidSlide.desktop_image || activeMidSlide.image
                        )}`}
                        onError={(e) => {
                          e.currentTarget.src = '/assets/theme/mega-sale-banner.png';
                        }}
                      />
                    </SmartLink>
                  ) : (
                    <>
                      <img
                        src={activeMidSlide.desktop_image || activeMidSlide.image || '/assets/theme/mega-sale-banner.png'}
                        alt={activeMidSlide.alt_text || activeMidSlide.title || 'MOWS Promotional Showcase'}
                        style={{ objectPosition: activeMidSlide.focal_point || 'center' }}
                        className={`hidden sm:block relative z-10 w-full ${
                          activeMidSlide.fit_mode !== 'cover'
                            ? 'h-auto sm:max-h-[500px] object-contain'
                            : 'aspect-[12/5] object-cover'
                        } mx-auto transition-transform duration-700 ease-out ${
                          midHovered ? 'scale-[1.02]' : 'scale-100'
                        }`}
                        onError={(e) => {
                          e.currentTarget.src = '/assets/theme/mega-sale-banner.png';
                        }}
                      />
                      <img
                        src={activeMidSlide.mobile_image || activeMidSlide.desktop_image || activeMidSlide.image || '/assets/theme/mega-sale-banner.png'}
                        alt={activeMidSlide.alt_text || activeMidSlide.title || 'MOWS Promotional Showcase'}
                        style={{ objectPosition: activeMidSlide.focal_point || 'center' }}
                        className={`sm:hidden relative z-10 w-full mx-auto block ${getMobileBannerImageClass(
                          activeMidSlide.fit_mode,
                          activeMidSlide.mobile_image,
                          activeMidSlide.desktop_image || activeMidSlide.image
                        )}`}
                        onError={(e) => {
                          e.currentTarget.src = '/assets/theme/mega-sale-banner.png';
                        }}
                      />
                    </>
                  )}

                  {activeMidSlide.show_overlay_btn && activeMidSlide.primary_btn_text && resolveBannerDestinationLink(activeMidSlide.primary_btn_link) && (
                    typeof activeMidSlide.btn_x === 'number' && typeof activeMidSlide.btn_y === 'number' ? (
                      <div
                        style={{
                          left: `${Math.max(14, Math.min(86, activeMidSlide.btn_x))}%`,
                          top: `${Math.max(16, Math.min(86, activeMidSlide.btn_y))}%`,
                          transform: 'translate(-50%, -50%)',
                        }}
                        className="absolute z-20 pointer-events-none"
                      >
                        <SmartLink
                          to={resolveBannerDestinationLink(activeMidSlide.primary_btn_link)}
                          style={{
                            backgroundColor: activeMidSlide.primary_btn_bg || '#09226C',
                            color: activeMidSlide.primary_btn_text_color || '#FFFFFF',
                          }}
                          className="pointer-events-auto inline-flex items-center gap-2 px-5 sm:px-7 py-2 sm:py-3 rounded-full font-bold text-xs sm:text-sm shadow-lg hover:brightness-110 mows-btn-bounce whitespace-nowrap"
                        >
                          <span>{activeMidSlide.primary_btn_text}</span>
                          <ArrowRight className="w-4 h-4" />
                        </SmartLink>
                      </div>
                    ) : (
                      <div
                        className={`absolute z-20 pointer-events-none flex ${
                          activeMidSlide.overlay_btn_position === 'center'
                            ? 'inset-0 items-center justify-center'
                            : activeMidSlide.overlay_btn_position === 'bottom-left'
                            ? 'bottom-5 left-6 sm:bottom-10 sm:left-12'
                            : activeMidSlide.overlay_btn_position === 'bottom-right'
                            ? 'bottom-5 right-6 sm:bottom-10 sm:right-12'
                            : 'bottom-6 sm:bottom-11 left-1/2 -translate-x-1/2'
                        }`}
                      >
                        <SmartLink
                          to={resolveBannerDestinationLink(activeMidSlide.primary_btn_link)}
                          style={{
                            backgroundColor: activeMidSlide.primary_btn_bg || '#09226C',
                            color: activeMidSlide.primary_btn_text_color || '#FFFFFF',
                          }}
                          className="pointer-events-auto inline-flex items-center gap-2 px-6 sm:px-8 py-2.5 sm:py-3 rounded-full font-bold text-xs sm:text-sm shadow-lg hover:brightness-110 mows-btn-bounce whitespace-nowrap"
                        >
                          <span>{activeMidSlide.primary_btn_text}</span>
                          <ArrowRight className="w-4 h-4" />
                        </SmartLink>
                      </div>
                    )
                  )}

                  {midSlides.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() => setMidSlideIdx((prev) => (prev - 1 + midSlides.length) % midSlides.length)}
                        aria-label="Previous middle banner"
                        className="hidden sm:flex absolute left-2 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-white/85 hover:bg-[#FEB50D] text-[#09226C] shadow-md items-center justify-center opacity-0 group-hover:opacity-100 transition cursor-pointer"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setMidSlideIdx((prev) => (prev + 1) % midSlides.length)}
                        aria-label="Next middle banner"
                        className="hidden sm:flex absolute right-2 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-white/85 hover:bg-[#FEB50D] text-[#09226C] shadow-md items-center justify-center opacity-0 group-hover:opacity-100 transition cursor-pointer"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                      <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 bg-white/85 px-3 py-1 rounded-full shadow-xs">
                        {midSlides.map((s, idx) => (
                          <button
                            key={s.id || idx}
                            type="button"
                            onClick={() => setMidSlideIdx(idx)}
                            aria-label={`Middle banner ${idx + 1}`}
                            className={`h-2 rounded-full transition-all cursor-pointer ${
                              idx === midSlideIdx ? 'w-6 bg-[#09226C]' : 'w-2 bg-[#09226C]/30'
                            }`}
                          />
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </section>
            ),

          shop_the_look: () =>
            settings.show_shop_the_look === '1' &&
            shopTheLookItems.length > 0 && (
              <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-12 sm:pb-14">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-7">
                  <div>
                    <h2 className="font-display text-3xl sm:text-4xl lg:text-[42px] text-[#09226C] inline-flex items-center gap-2">
                      <span>SHOP THE LOOK</span>
                      <MowsYellowCrown className="w-8 h-7 -mt-2" />
                    </h2>
                    <p className="text-sm text-[#09226C]/75">Complete MOWS outfits curated on child models.</p>
                  </div>
                  <SmartLink
                    to={settings.shop_the_look_link || '/collections'}
                    className="font-nav text-xs font-semibold text-[#09226C] hover:text-[#FEB50D] inline-flex items-center gap-1"
                  >
                    View All Outfits <ArrowRight className="w-3.5 h-3.5" />
                  </SmartLink>
                </div>

                <div className="grid sm:grid-cols-3 gap-5">
                  {shopTheLookItems.map((look, idx) => (
                    <SmartLink
                      key={look.id || idx}
                      to={resolveOptionalLink(look.link_url || look.link, look.banner_images_json, 'look', idx)}
                      onMouseEnter={() => setHoveredKey(`look-${look.id || idx}`)}
                      onMouseLeave={() => setHoveredKey(null)}
                      style={{ backgroundColor: look.bg_color || look.bg || '#EAF2FA' }}
                      className="group rounded-3xl p-4 border border-[#09226C]/10 mows-card-hover flex flex-col justify-between shadow-xs"
                    >
                      <div className="aspect-[4/5] rounded-2xl overflow-hidden bg-[#FFFDF8] mb-4 relative flex items-center justify-center">
                        {(() => {
                          const mainLookImg = look.image_url || look.image || '/assets/collections/mini-rebels.jpg';
                          const linkedImgs = sectionPreviews?.shop_the_look?.[String(look.id || idx)] || [];
                          const lookImages = [mainLookImg, ...linkedImgs].filter(Boolean);
                          return (
                            <HoverImageCarousel
                              images={lookImages}
                              fallbackSrc={mainLookImg}
                              alt={look.title}
                              hovered={hoveredKey === `look-${look.id || idx}`}
                              className="w-full h-full object-cover object-top"
                            />
                          );
                        })()}
                        {(look.badge || look.items) && (
                          <span className="absolute bottom-2.5 left-2.5 z-10 px-3 py-1 rounded-full bg-white/95 text-[#09226C] text-[11px] font-bold shadow-xs">
                            {look.badge || look.items}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-3 px-1">
                        <div>
                          <h3 className="font-display text-2xl text-[#09226C] leading-none">{look.title}</h3>
                          <p className="text-xs text-[#09226C]/75 mt-1">{look.subtitle}</p>
                        </div>
                        <span className="px-3.5 py-2 rounded-full bg-[#09226C] text-white text-xs font-bold group-hover:bg-[#FEB50D] group-hover:text-[#09226C] transition-colors shrink-0">
                          Shop →
                        </span>
                      </div>
                    </SmartLink>
                  ))}
                </div>
              </section>
            ),

          recently_purchased: () =>
            settings.show_recently_purchased !== '0' &&
            displayRecent.length > 0 && (
              <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-12 sm:pb-14">
                <div className="flex items-end justify-between gap-4 mb-6">
                  <div>
                    <h2 className="font-display text-3xl sm:text-4xl text-[#09226C] inline-flex items-center gap-2">
                      <MowsYellowCrown className="w-7 h-6 -mt-1" />
                      <span>RECENTLY PURCHASED</span>
                    </h2>
                    <p className="text-sm text-[#09226C]/75">
                      {hasRecentOrders
                        ? 'Trending pieces recently purchased by MOWS parents.'
                        : 'Most-loved MOWS essentials shoppers pick together.'}
                    </p>
                  </div>
                  <SmartLink
                    to={resolveOptionalLink(settings.recent_view_all_link || '/best-sellers', settings.recent_banners_json, 'recent')}
                    className="font-nav text-xs font-bold text-[#09226C] hover:text-[#FEB50D] inline-flex items-center gap-1 shrink-0"
                  >
                    View All <ArrowRight className="w-3.5 h-3.5" />
                  </SmartLink>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5 sm:gap-4">
                  {displayRecent.map((product) => (
                    <ProductCard key={`recent-${product.id}`} product={product} />
                  ))}
                </div>
              </section>
            ),

          little_explorers: () =>
            settings.show_customer_gallery === '1' &&
            galleryItems.length > 0 && (
              <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-12 sm:pb-14">
                <div className="bg-white rounded-3xl border border-[#09226C]/10 p-6 sm:p-8 shadow-xs">
                  <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
                    <div>
                      <h2 className="font-display text-2xl sm:text-3xl text-[#09226C] inline-flex items-center gap-2">
                        <span>LITTLE EXPLORERS IN MOWS</span>
                        <ShieldCheck className="w-5 h-5 text-[#FEB50D]" />
                      </h2>
                      <p className="text-xs text-[#09226C]/70">
                        Real everyday style snapshots · Tag <span className="font-bold text-[#09226C]">@mowskids</span> to share your look.
                      </p>
                    </div>
                    <SmartLink to={settings.customer_gallery_link || '/shop'} className="font-nav text-xs font-bold text-[#09226C] hover:text-[#FEB50D]">
                      Shop Featured Styles →
                    </SmartLink>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                    {galleryItems.map((g, idx) => {
                      const mainGalImg = g.image_url || g.img || '/assets/categories/tshirts.jpg';
                      const linkedImgs = sectionPreviews?.customer_gallery?.[String(g.id || idx)] || [];
                      const galImages = [mainGalImg, ...linkedImgs].filter(Boolean);
                      const galHoverKey = `gallery-${g.id || idx}`;
                      return (
                      <SmartLink
                        key={g.id || idx}
                        to={resolveOptionalLink(g.link_url || '/shop', g.banner_images_json, 'gallery', idx)}
                        onMouseEnter={() => setHoveredKey(galHoverKey)}
                        onMouseLeave={() => setHoveredKey(null)}
                        className="group relative aspect-[4/5] rounded-2xl overflow-hidden bg-[#FFF9EB] border border-[#09226C]/12 shadow-2xs"
                      >
                        <HoverImageCarousel
                          images={galImages}
                          fallbackSrc={mainGalImg}
                          alt={g.title || g.caption}
                          hovered={hoveredKey === galHoverKey}
                          className="w-full h-full object-cover object-top"
                        />
                        <div className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-[#09226C]/85 via-[#09226C]/35 to-transparent p-3 pt-10">
                          <span className="font-nav text-xs font-semibold text-white block">{g.title || g.caption}</span>
                          {g.subtitle && (
                            <span className="text-[10px] text-white/85 block">{g.subtitle}</span>
                          )}
                        </div>
                      </SmartLink>
                      );
                    })}
                  </div>
                </div>
              </section>
            ),

          about_quality: () => (
            <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-12 sm:pb-14 space-y-4 sm:space-y-5">
              {/* Full-Width Landscape About MOWS Banner */}
              <div className="bg-white rounded-3xl border border-[#09226C]/10 overflow-hidden grid grid-cols-1 md:grid-cols-12 items-stretch shadow-xs">
                <div className="md:col-span-7 p-6 sm:p-10 flex flex-col justify-center items-start gap-4">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FFF9EB] border border-[#FEB50D]/50 text-[11px] font-bold uppercase tracking-wider text-[#09226C]">
                    Our Story
                  </div>
                  <h2 className="font-display text-3xl sm:text-4xl text-[#09226C] leading-none relative inline-block">
                    <span>{settings.about_preview_heading || 'WELCOME TO THE WORLD OF MOWS'}</span>
                    <MowsBrushStroke className="w-48 h-3 mt-1.5" />
                  </h2>
                  <p className="text-sm sm:text-[15px] text-[#09226C]/80 leading-relaxed max-w-2xl">
                    {settings.about_preview_text}
                  </p>
                  <SmartLink
                    to={settings.about_btn_link || '/about'}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#FEB50D] text-[#09226C] font-bold text-xs tracking-wide hover:brightness-95 mows-btn-bounce mt-1"
                  >
                    {settings.about_btn_text || 'DISCOVER OUR STORY'}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </SmartLink>
                </div>
                <div className="md:col-span-5 bg-[#FFF9EB] border-t md:border-t-0 md:border-l border-[#09226C]/10 relative aspect-[4/5] md:aspect-auto md:min-h-[340px] overflow-hidden group">
                  <img
                    src={settings.about_preview_image || '/assets/about-preview.jpg'}
                    alt="About MOWS Kids Clothing"
                    className="w-full h-full object-cover object-top transition-transform duration-700 ease-out group-hover:scale-106"
                    onError={(e) => {
                      e.currentTarget.src = '/assets/about-preview.jpg';
                    }}
                  />
                </div>
              </div>

              {/* Single-Line Clickable Quality Standard + Trust Highlights Banner Link */}
              <SmartLink
                to={settings.quality_btn_link || '/quality'}
                className="group w-full rounded-2xl xl:rounded-full bg-white border border-[#09226C]/12 px-5 sm:px-7 py-3.5 shadow-xs hover:border-[#FEB50D] hover:bg-[#FFFDF8] flex flex-wrap xl:flex-nowrap items-center justify-between gap-x-5 gap-y-3 transition-all"
              >
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-display text-lg sm:text-xl text-[#09226C] leading-none">
                    THE MOWS QUALITY STANDARD
                  </span>
                </div>

                <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 sm:gap-5">
                  {[
                    { icon: Gem, label: 'Premium Quality' },
                    { icon: Feather, label: 'Soft & Breathable' },
                    { icon: Sparkles, label: 'Trendy Styles' },
                    { icon: Smile, label: 'Made for Kids' },
                  ].map(({ icon: Icon, label }) => (
                    <span
                      key={label}
                      className="inline-flex items-center gap-2 text-xs font-bold text-[#09226C] whitespace-nowrap"
                    >
                      <span className="w-7 h-7 rounded-full bg-[#FFF9EB] border border-[#FEB50D]/70 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                        <Icon className="w-3.5 h-3.5 text-[#09226C]" />
                      </span>
                      <span>{label}</span>
                    </span>
                  ))}
                </div>

                <span className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#FFF9EB] border border-[#FEB50D] text-xs font-bold text-[#09226C] group-hover:bg-[#FEB50D] transition-colors shrink-0">
                  Read More
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </SmartLink>
            </section>
          ),
        };

        return orderedKeys.map((secKey) => <Fragment key={secKey}>{sections[secKey]?.()}</Fragment>);
      })()}
      </div>
    </div>
  );
}
