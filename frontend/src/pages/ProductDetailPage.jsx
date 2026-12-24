import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Heart,
  MapPin,
  Minus,
  Plus,
  RefreshCw,
  Ruler,
  ShieldCheck,
  ShoppingBag,
  Star,
  Truck,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { apiRequest, formatINR } from '../lib/api';
import { FALLBACK_PRODUCTS } from '../lib/fallbackData';
import { useStore } from '../context/StoreContext';
import ProductCard from '../components/ProductCard';
import SeoHead from '../components/SeoHead';
import { MowsYellowCrown } from '../components/MowsMotionElements';
import { buildWhatsAppUrl, WhatsAppIcon } from '../components/WhatsAppIcon';

export default function ProductDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { addToCart, toggleWishlist, isWishlisted, settings, recordViewedProduct, user } = useStore();

  const [product, setProduct] = useState(null);
  const [related, setRelated] = useState([]);
  const [alsoLiked, setAlsoLiked] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [reviewStats, setReviewStats] = useState({ average_rating: 0, review_count: 0, reviews_enabled: true });
  const [canReview, setCanReview] = useState(false);
  const [alreadyReviewed, setAlreadyReviewed] = useState(false);
  const [reviewForm, setReviewForm] = useState({ rating: 5, title: '', comment: '', images: [] });
  const [reviewPhotoUploading, setReviewPhotoUploading] = useState(false);
  const [reviewPhotoPreview, setReviewPhotoPreview] = useState('');
  const [reviewMsg, setReviewMsg] = useState({ type: '', text: '' });
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [activeImage, setActiveImage] = useState(0);
  const [galleryHovered, setGalleryHovered] = useState(false);
  const [selectedColor, setSelectedColor] = useState('');
  const [selectedSize, setSelectedSize] = useState('');
  const [qty, setQty] = useState(1);
  const [pincode, setPincode] = useState('');
  const [pinStatus, setPinStatus] = useState(null);
  const [activeTab, setActiveTab] = useState('details');
  const [zoomOpen, setZoomOpen] = useState(false);
  const [zoomScale, setZoomScale] = useState(1);
  const [zoomPan, setZoomPan] = useState({ x: 0, y: 0 });
  const [hoverOrigin, setHoverOrigin] = useState({ x: 50, y: 50 });
  const [hoverLensOn, setHoverLensOn] = useState(false);
  const [loadError, setLoadError] = useState('');
  const touchStartXRef = useRef(null);
  const zoomDragRef = useRef(null);

  const imageCount =
    product?.color_galleries?.find(
      (cg) => String(cg.color_name || '').toLowerCase() === String(selectedColor || '').toLowerCase()
    )?.images?.length ||
    product?.images?.length ||
    1;

  useEffect(() => {
    let active = true;
    setLoading(true);
    setActiveImage(0);
    setPinStatus(null);
    setActiveTab('details');
    setZoomOpen(false);
    setZoomScale(1);
    setZoomPan({ x: 0, y: 0 });
    setLoadError('');

    apiRequest(`/products/${slug}`)
      .then((data) => {
        if (!active) return;
        const p = data?.product || null;
        if (!p) {
          setProduct(null);
          return;
        }
        setProduct(p);
        recordViewedProduct(p);
        setRelated(data.related || []);
        setAlsoLiked(data.also_liked || []);
        setReviews(data.reviews || []);
        setReviewStats(data.review_stats || { average_rating: 0, review_count: 0, reviews_enabled: true });
        setCanReview(Boolean(data.can_review));
        setAlreadyReviewed(Boolean(data.already_reviewed));
        const variantsList = p.variants || [];
        const firstVar = variantsList.find((v) => Number(v.stock_qty) > 0) || variantsList[0];
        if (firstVar) {
          setSelectedColor(firstVar.color_name);
          setSelectedSize(firstVar.size);
        }
      })
      .catch((err) => {
        if (!active) return;
        console.error('[ProductDetailPage] Failed to load product:', slug, err);
        setLoadError(err?.message || 'Unable to load product.');
        const found = FALLBACK_PRODUCTS.find((p) => p.slug === slug);
        if (found) {
          setProduct(found);
          recordViewedProduct(found);
          const rel = FALLBACK_PRODUCTS.filter((p) => p.slug !== found.slug && p.category === found.category).slice(0, 4);
          const relIds = new Set(rel.map((r) => r.id));
          setRelated(rel);
          setAlsoLiked(FALLBACK_PRODUCTS.filter((p) => p.id !== found.id && !relIds.has(p.id)).slice(0, 5));
          if (found?.variants?.[0]) {
            setSelectedColor(found.variants[0].color_name);
            setSelectedSize(found.variants[0].size);
          }
        } else {
          setProduct(null);
        }
      })
      .finally(() => active && setLoading(false));

    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    if (!galleryHovered || imageCount <= 1) return undefined;
    let repeatTimer = null;
    const firstTimer = setTimeout(() => {
      setActiveImage((prev) => (prev + 1) % imageCount);
      repeatTimer = setInterval(() => {
        setActiveImage((prev) => (prev + 1) % imageCount);
      }, 1500);
    }, 400);
    return () => {
      clearTimeout(firstTimer);
      if (repeatTimer) clearInterval(repeatTimer);
    };
  }, [galleryHovered, imageCount]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <div className="grid lg:grid-cols-12 gap-8 bg-white rounded-3xl p-6 sm:p-8 border border-[#09226C]/10">
          <div className="lg:col-span-6 aspect-square rounded-2xl bg-[#FFF9EB] animate-pulse" />
          <div className="lg:col-span-6 space-y-4 py-4">
            <div className="h-5 w-36 rounded-full bg-[#FFF9EB] animate-pulse" />
            <div className="h-9 w-3/4 rounded-xl bg-[#FFF9EB] animate-pulse" />
            <div className="h-8 w-40 rounded-xl bg-[#FFF9EB] animate-pulse" />
            <div className="h-24 w-full rounded-2xl bg-[#FFF9EB] animate-pulse" />
            <div className="h-12 w-full rounded-full bg-[#FFF9EB] animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <div className="bg-white rounded-3xl border border-[#09226C]/10 p-8 sm:p-12 space-y-4 shadow-xs">
          <h1 className="font-display text-3xl text-[#09226C]">Product Not Found</h1>
          <p className="text-sm text-[#09226C]/70">
            {loadError || 'This outfit may have sold out or moved to a new link.'}
          </p>
          <Link to="/shop" className="inline-block px-6 py-3 rounded-full bg-[#FEB50D] text-[#09226C] font-bold text-sm">
            Back to Shop
          </Link>
        </div>
      </div>
    );
  }

  const saved = isWishlisted(product.id);
  const variants = product.variants || [];
  const colorGalleries = Array.isArray(product.color_galleries) ? product.color_galleries : [];
  const uniqueColors = [];
  variants.forEach((v) => {
    if (!uniqueColors.some((c) => c.name === v.color_name)) {
      uniqueColors.push({ name: v.color_name, hex: v.color_hex });
    }
  });
  colorGalleries.forEach((cg) => {
    if (cg.color_name && !uniqueColors.some((c) => c.name === cg.color_name)) {
      uniqueColors.push({ name: cg.color_name, hex: cg.color_hex || '#09226C' });
    }
  });
  const sizesForColor = variants
    .filter((v) => !selectedColor || v.color_name === selectedColor)
    .map((v) => v.size);
  const availableSizes = sizesForColor.length ? sizesForColor : product.sizes || [];

  const activeVariant =
    variants.find((v) => v.color_name === selectedColor && v.size === selectedSize) ||
    variants.find((v) => v.color_name === selectedColor) ||
    variants[0];

  const effectivePrice = activeVariant?.price_override ?? product.price;
  const discountPct =
    product.compare_at_price && product.compare_at_price > effectivePrice
      ? Math.round(((product.compare_at_price - effectivePrice) / product.compare_at_price) * 100)
      : 0;
  const inStock = activeVariant ? Number(activeVariant.stock_qty) > 0 : Number(product.total_stock) > 0;
  const activeColorGallery = colorGalleries.find(
    (cg) => String(cg.color_name || '').toLowerCase() === String(selectedColor || '').toLowerCase()
  );
  const images =
    activeColorGallery?.images?.length > 0
      ? activeColorGallery.images
      : product.images?.length
      ? product.images
      : [{ image_url: product.primary_image || '/assets/products/mini-rebels-tee.jpg', alt_text: product.name }];
  const hasDistinctVariantPrices = new Set(
    variants.map((v) => Number(v.price_override ?? product.price))
  ).size > 1;

  const openZoomViewer = (idx = activeImage, initialScale = 1) => {
    setActiveImage(idx);
    setZoomScale(initialScale);
    setZoomPan({ x: 0, y: 0 });
    setZoomOpen(true);
  };
  const handleAdd = (buyNow = false) => {
    if (!activeVariant || activeVariant.is_blocked || activeVariant.is_age_blocked || Number(activeVariant.stock_qty) <= 0) return;
    addToCart(
      {
        product_id: product.id,
        variant_id: activeVariant.id,
        slug: product.slug,
        name: product.name,
        sku: activeVariant.sku,
        color_name: activeVariant.color_name,
        size: activeVariant.size,
        price: effectivePrice,
        compare_at_price: product.compare_at_price || null,
        image: images[0]?.image_url,
        max_stock: activeVariant.stock_qty,
        quantity: qty,
      },
      !buyNow
    );
    if (buyNow) navigate('/checkout');
  };

  const handlePincodeCheck = (e) => {
    e.preventDefault();
    const clean = pincode.replace(/\D/g, '');
    if (clean.length !== 6) {
      setPinStatus({ ok: false, text: 'Enter a valid 6-digit Indian PIN code.' });
      return;
    }
    setPinStatus({
      ok: true,
      text: `Delivery available to ${clean} · Estimated dispatch in 24–48 hrs (3–5 business days delivery).`,
    });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <SeoHead
        title={`${product.name} — MOWS Kids Clothing`}
        description={
          product.short_description ||
          `${product.name} from MOWS Kids Clothing. ${product.fabric_composition || 'Soft cotton'} boys wear for ages ${product.age_range || '4–16 years'}.`
        }
        canonicalPath={`/product/${product.slug}`}
        image={images[0]?.image_url || '/assets/hero-mows-banner.jpg'}
        type="product"
        schema={{
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: product.name,
          image: images.map((im) =>
            /^https?:\/\//i.test(im.image_url)
              ? im.image_url
              : `https://www.mows.co.in${im.image_url?.startsWith('/') ? im.image_url : `/${im.image_url}`}`
          ),
          description: product.description || product.short_description || product.name,
          sku: activeVariant?.sku || product.sku,
          brand: {
            '@type': 'Brand',
            name: 'MOWS Kids Clothing',
          },
          offers: {
            '@type': 'Offer',
            url: `https://www.mows.co.in/product/${product.slug}`,
            priceCurrency: 'INR',
            price: Number(effectivePrice || product.price || 0),
            availability: inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
            itemCondition: 'https://schema.org/NewCondition',
          },
        }}
      />
      {/* Breadcrumb */}
      <nav className="text-xs text-[#09226C]/65 mb-6 flex flex-wrap items-center gap-2 font-nav">
        <Link to="/" className="hover:text-[#09226C]">Home</Link>
        <span>/</span>
        <Link to="/shop" className="hover:text-[#09226C]">Shop</Link>
        {product.collection_slug && (
          <>
            <span>/</span>
            <Link to={`/collections/${product.collection_slug}`} className="hover:text-[#09226C]">
              {product.collection_name}
            </Link>
          </>
        )}
        <span>/</span>
        <span className="text-[#09226C] font-semibold">{product.name}</span>
      </nav>

      <div className="grid lg:grid-cols-12 gap-8 lg:gap-10 bg-white rounded-3xl border border-[#09226C]/10 p-5 sm:p-8 shadow-xs">
        {/* Left: Vertical Thumbnails + Main Gallery (Sample #1 Bottom-Left Layout) */}
        <div className="lg:col-span-6 flex flex-col-reverse sm:flex-row gap-4">
          {images.length > 1 && (
            <div className="flex sm:flex-col gap-3 overflow-x-auto sm:overflow-visible pb-1 shrink-0">
              {images.map((img, i) => (
                <button
                  key={`${img.image_url}-${i}`}
                  type="button"
                  onClick={() => setActiveImage(i)}
                  className={`w-18 h-18 sm:w-20 sm:h-20 rounded-2xl bg-[#FFF9EB] p-1 border-2 shrink-0 cursor-pointer overflow-hidden ${
                    activeImage === i ? 'border-[#FEB50D] ring-2 ring-[#FEB50D]/40' : 'border-[#09226C]/10'
                  }`}
                >
                  <img src={img.image_url} alt={img.alt_text || ''} className="w-full h-full object-cover object-top rounded-xl" />
                </button>
              ))}
            </div>
          )}

          <div
            onMouseEnter={() => setGalleryHovered(true)}
            onMouseLeave={() => {
              setGalleryHovered(false);
              setHoverLensOn(false);
            }}
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              if (!rect.width || !rect.height) return;
              const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
              const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
              setHoverOrigin({ x, y });
              setHoverLensOn(true);
            }}
            onTouchStart={(e) => {
              touchStartXRef.current = e.touches?.[0]?.clientX ?? null;
            }}
            onTouchEnd={(e) => {
              if (touchStartXRef.current === null || images.length <= 1) return;
              const delta = (e.changedTouches?.[0]?.clientX ?? touchStartXRef.current) - touchStartXRef.current;
              touchStartXRef.current = null;
              if (Math.abs(delta) < 35) return;
              if (delta < 0) setActiveImage((prev) => (prev + 1) % images.length);
              else setActiveImage((prev) => (prev - 1 + images.length) % images.length);
            }}
            className="flex-1 aspect-[4/5] self-start w-full rounded-3xl bg-[#FFF9EB] border border-[#09226C]/10 flex items-center justify-center p-2.5 sm:p-3 overflow-hidden relative group"
          >
            <MowsYellowCrown className="w-8 h-7 absolute top-3 left-3 z-10 pointer-events-none" />
            <button
              type="button"
              onClick={() => openZoomViewer(activeImage, 2)}
              aria-label="Zoom product photo"
              className="absolute top-3 right-3 z-20 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/95 text-[#09226C] border border-[#09226C]/15 shadow-xs text-[11px] font-bold hover:bg-[#FEB50D] transition cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
              <span>Zoom</span>
            </button>
            <div className="relative w-full h-full rounded-2xl overflow-hidden cursor-zoom-in" onClick={() => openZoomViewer(activeImage, 2)}>
              {images.map((img, idx) => (
                <img
                  key={`${img.image_url}-${idx}`}
                  src={img.image_url || '/assets/products/mini-rebels-tee.jpg'}
                  alt={img.alt_text || product.name}
                  style={
                    idx === activeImage && hoverLensOn
                      ? { transformOrigin: `${hoverOrigin.x}% ${hoverOrigin.y}%` }
                      : undefined
                  }
                  className={`absolute inset-0 w-full h-full object-cover object-top rounded-2xl transition-opacity duration-300 ease-out ${
                    idx === activeImage
                      ? `opacity-100 z-[1] ${hoverLensOn ? 'scale-[1.65]' : 'scale-100 transition-transform duration-300'}`
                      : 'opacity-0 z-0 scale-100 pointer-events-none'
                  }`}
                  onError={(e) => {
                    e.currentTarget.src = '/assets/products/mini-rebels-tee.jpg';
                  }}
                />
              ))}
            </div>
            {images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveImage((prev) => (prev - 1 + images.length) % images.length);
                  }}
                  aria-label="Previous product photo"
                  className="absolute left-3 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-white/90 text-[#09226C] shadow-sm flex items-center justify-center hover:bg-[#FEB50D] cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveImage((prev) => (prev + 1) % images.length);
                  }}
                  aria-label="Next product photo"
                  className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-white/90 text-[#09226C] shadow-sm flex items-center justify-center hover:bg-[#FEB50D] cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 bg-white/90 px-3 py-1 rounded-full shadow-xs">
                  {images.map((_, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveImage(i);
                      }}
                      aria-label={`View image ${i + 1}`}
                      className={`h-2 rounded-full transition-all cursor-pointer ${
                        activeImage === i ? 'w-5 bg-[#09226C]' : 'w-2 bg-[#09226C]/30'
                      }`}
                    />
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Right: Info & Variant Picker */}
        <div className="lg:col-span-6 space-y-5">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#09226C]/60">
              <span>{product.collection_name || product.category}</span>
              {product.gender && (
                <>
                  <span>•</span>
                  <span className="px-2 py-0.5 rounded-full bg-[#FFF9EB] border border-[#FEB50D]/60 text-[#09226C] text-[10px]">
                    {product.gender}
                  </span>
                </>
              )}
              <span>•</span>
              <span>SKU: {activeVariant?.sku || product.sku}</span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl text-[#09226C] mt-1 leading-tight">
              {product.name}
            </h1>
            {reviewStats.review_count > 0 && (
              <a href="#reviews" className="inline-flex items-center gap-1.5 mt-1.5 text-xs font-bold text-[#09226C] hover:underline">
                <span className="inline-flex items-center gap-0.5 text-[#FEB50D]">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star
                      key={n}
                      className={`w-3.5 h-3.5 ${n <= Math.round(reviewStats.average_rating) ? 'fill-[#FEB50D] text-[#FEB50D]' : 'text-gray-300'}`}
                    />
                  ))}
                </span>
                <span>{reviewStats.average_rating} / 5 ({reviewStats.review_count} verified {reviewStats.review_count === 1 ? 'review' : 'reviews'})</span>
              </a>
            )}
            <div className="flex flex-wrap items-center gap-3 mt-3">
              <span className="text-2xl sm:text-3xl font-extrabold text-[#09226C]">
                {formatINR(effectivePrice)}
              </span>
              {product.compare_at_price && product.compare_at_price > effectivePrice && (
                <span className="text-base text-[#09226C]/45 line-through">
                  {formatINR(product.compare_at_price)}
                </span>
              )}
              {discountPct > 0 && (
                <span className="px-2.5 py-0.5 rounded-full bg-[#FEB50D] text-[#09226C] text-xs font-extrabold">
                  {discountPct}% OFF
                </span>
              )}
              <span className="text-xs text-[#09226C]/65">Inclusive of all taxes</span>
            </div>
          </div>

          <p className="text-sm text-[#09226C]/80 leading-relaxed">{product.description}</p>

          {/* Colour Selector */}
          {uniqueColors.length > 0 && (
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#09226C] mb-2">
                Colour: <span className="font-medium">{selectedColor}</span>
              </p>
              <div className="flex flex-wrap gap-2.5">
                {uniqueColors.map((c) => (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() => {
                      setSelectedColor(c.name);
                      setActiveImage(0);
                      const firstForColor =
                        variants.find((v) => v.color_name === c.name && !v.is_blocked && !v.is_age_blocked && Number(v.stock_qty) > 0) ||
                        variants.find((v) => v.color_name === c.name);
                      if (firstForColor) setSelectedSize(firstForColor.size);
                    }}
                    className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                      selectedColor === c.name
                        ? 'border-[#09226C] bg-[#FFF4D6]'
                        : 'border-[#09226C]/20 bg-white hover:border-[#09226C]'
                    }`}
                  >
                    <span className="w-4 h-4 rounded-full border border-black/20" style={{ backgroundColor: c.hex }} />
                    {c.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Size Selector + Size Guide Link */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-bold uppercase tracking-wider text-[#09226C]">
                Size (Age): <span className="font-medium">{selectedSize}</span>
              </p>
              <Link
                to="/size-guide"
                className="inline-flex items-center gap-1 text-xs font-bold text-[#09226C] underline decoration-[#FEB50D] decoration-2 underline-offset-4"
              >
                <Ruler className="w-3.5 h-3.5" /> Size Guide
              </Link>
            </div>
            <div className="flex flex-wrap gap-2">
              {availableSizes.map((sz) => {
                const match = variants.find((v) => v.color_name === selectedColor && v.size === sz);
                const isBlocked = Boolean(match?.is_blocked || match?.is_age_blocked);
                const disabled = match && (isBlocked || Number(match.stock_qty) <= 0);
                const varPrice = match?.price_override ?? product.price;
                return (
                  <button
                    key={sz}
                    type="button"
                    disabled={disabled}
                    onClick={() => setSelectedSize(sz)}
                    title={isBlocked ? 'Blocked by Admin / Unavailable' : disabled ? 'Out of Stock' : sz}
                    className={`px-3.5 py-2 rounded-2xl text-xs font-bold border transition cursor-pointer inline-flex items-center gap-1.5 ${
                      selectedSize === sz
                        ? 'bg-[#09226C] text-white border-[#09226C]'
                        : disabled
                        ? 'bg-gray-100 text-gray-400 border-gray-200 line-through cursor-not-allowed'
                        : 'bg-white text-[#09226C] border-[#09226C]/25 hover:border-[#09226C]'
                    }`}
                  >
                    <span>{sz}</span>
                    {hasDistinctVariantPrices && !disabled && (
                      <span className={`text-[10px] font-semibold ${selectedSize === sz ? 'text-[#FEB50D]' : 'text-[#09226C]/65'}`}>
                        {formatINR(varPrice)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            {activeVariant && (
              <p className="text-xs mt-2 text-[#09226C]/70">
                {inStock && !activeVariant.is_blocked && !activeVariant.is_age_blocked ? (
                  <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                    <Check className="w-3.5 h-3.5" /> In stock ({activeVariant.stock_qty} available)
                  </span>
                ) : (
                  <span className="text-red-600 font-medium">
                    {activeVariant.is_blocked || activeVariant.is_age_blocked
                      ? 'This age/size is currently unavailable or blocked'
                      : 'Currently out of stock'}
                  </span>
                )}
              </p>
            )}
          </div>

          {/* Quantity + Add to Cart + Wishlist + Buy Now */}
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <div className="inline-flex items-center border-2 border-[#09226C]/20 rounded-full bg-[#FFF9EB] px-1">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="p-2.5 text-[#09226C]"
                aria-label="Decrease quantity"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="px-3 text-sm font-bold">{qty}</span>
              <button
                type="button"
                onClick={() => setQty((q) => Math.min(activeVariant?.stock_qty || 10, q + 1))}
                className="p-2.5 text-[#09226C]"
                aria-label="Increase quantity"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={!inStock}
              onClick={() => handleAdd(false)}
              className="flex-1 min-w-[150px] inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-full bg-[#FEB50D] text-[#09226C] font-bold text-sm hover:brightness-95 transition disabled:opacity-50 cursor-pointer mows-btn-bounce"
            >
              <ShoppingBag className="w-4 h-4" /> Add to Cart
            </button>

            <button
              type="button"
              onClick={() => toggleWishlist(product)}
              aria-label="Toggle wishlist"
              className={`p-3.5 rounded-full border-2 transition cursor-pointer ${
                saved
                  ? 'bg-[#FFF4D6] border-[#FEB50D] text-[#09226C]'
                  : 'bg-white border-[#09226C]/20 text-[#09226C] hover:border-[#09226C]'
              }`}
            >
              <Heart className={`w-4 h-4 ${saved ? 'fill-[#FEB50D] text-[#09226C]' : ''}`} />
            </button>

            <button
              type="button"
              disabled={!inStock}
              onClick={() => handleAdd(true)}
              className="py-3.5 px-6 rounded-full bg-[#09226C] text-white font-bold text-sm hover:bg-[#09226C]/90 transition disabled:opacity-50 cursor-pointer mows-btn-bounce"
            >
              Buy Now →
            </button>
          </div>

          <a
            href={buildWhatsAppUrl(
              settings,
              `Hi MOWS! I'd like to enquire about ${product.name} (SKU: ${activeVariant?.sku || product.sku}, Colour: ${selectedColor || 'Default'}, Size: ${selectedSize || 'Any'}, Price: ₹${effectivePrice}).`
            )}
            target="_blank"
            rel="noreferrer"
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-5 rounded-full bg-[#25D366]/12 border border-[#25D366]/45 text-[#0f6b33] font-bold text-xs sm:text-sm hover:bg-[#25D366] hover:text-white transition"
          >
            <WhatsAppIcon className="w-4 h-4 shrink-0" />
            <span>Enquire About This Product on WhatsApp</span>
          </a>

          {/* Delivery PIN Code Checker (BRD Section 7) */}
          <form onSubmit={handlePincodeCheck} className="bg-[#FFF9EB] rounded-2xl p-3.5 border border-[#09226C]/10 space-y-2">
            <label className="text-xs font-bold text-[#09226C] flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#FEB50D]" /> Check Delivery Availability
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                maxLength={6}
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                placeholder="Enter 6-digit PIN code (e.g. 600001)"
                className="flex-1 min-w-0 rounded-xl border border-[#09226C]/20 bg-white px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#09226C] text-white text-xs font-bold cursor-pointer hover:bg-[#FEB50D] hover:text-[#09226C] transition-colors"
              >
                Check
              </button>
            </div>
            {pinStatus && (
              <p className={`text-[11px] font-medium ${pinStatus.ok ? 'text-emerald-700' : 'text-red-600'}`}>
                {pinStatus.text}
              </p>
            )}
          </form>

          {/* 3-Column Trust Row (Sample #1) */}
          <div className="grid grid-cols-3 gap-2.5 pt-1 text-center text-[11px]">
            <div className="p-2.5 rounded-2xl bg-[#FFF9EB]/70 border border-[#09226C]/10 flex flex-col items-center gap-1">
              <Truck className="w-4 h-4 text-[#09226C]" />
              <span className="font-bold text-[#09226C]">Free Delivery</span>
              <span className="text-[#09226C]/65">above ₹999</span>
            </div>
            <div className="p-2.5 rounded-2xl bg-[#FFF9EB]/70 border border-[#09226C]/10 flex flex-col items-center gap-1">
              <RefreshCw className="w-4 h-4 text-[#09226C]" />
              <span className="font-bold text-[#09226C]">Easy Returns</span>
              <span className="text-[#09226C]/65">within 7 days</span>
            </div>
            <div className="p-2.5 rounded-2xl bg-[#FFF9EB]/70 border border-[#09226C]/10 flex flex-col items-center gap-1">
              <ShieldCheck className="w-4 h-4 text-[#09226C]" />
              <span className="font-bold text-[#09226C]">Secure Payments</span>
              <span className="text-[#09226C]/65">UPI &amp; Cards</span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Tabs: Product Details | Size Guide | Shipping & Returns (Sample #1) */}
      <section className="mt-8 bg-white rounded-3xl border border-[#09226C]/10 p-6 sm:p-8 shadow-xs">
        <div className="flex flex-wrap gap-2 border-b border-[#09226C]/10 pb-3 mb-5">
          {[
            ['details', 'Product Details'],
            ['size', 'Size Guide'],
            ['shipping', 'Shipping & Returns'],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key)}
              className={`px-4 py-2 rounded-full text-xs font-bold font-nav transition cursor-pointer ${
                activeTab === key
                  ? 'bg-[#09226C] text-white'
                  : 'bg-[#FFF9EB] text-[#09226C] hover:bg-[#FFF4D6]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {activeTab === 'details' && (
          <div className="grid sm:grid-cols-2 gap-4 text-xs sm:text-sm">
            <div className="space-y-2">
              <p><strong className="text-[#09226C]">Fabric Composition:</strong> {product.fabric_composition}</p>
              {product.gsm && <p><strong className="text-[#09226C]">Fabric GSM:</strong> {product.gsm}</p>}
              {product.fit_type && <p><strong className="text-[#09226C]">Fit Type:</strong> {product.fit_type}</p>}
            </div>
            <div className="space-y-2">
              {product.neck_style && <p><strong className="text-[#09226C]">Neck / Waist:</strong> {product.neck_style}</p>}
              {product.print_technique && <p><strong className="text-[#09226C]">Print / Finish:</strong> {product.print_technique}</p>}
              <p><strong className="text-[#09226C]">Age Group:</strong> {product.age_range}</p>
              {product.care_instructions && <p><strong className="text-[#09226C]">Care:</strong> {product.care_instructions}</p>}
            </div>
          </div>
        )}

        {activeTab === 'size' && (
          <div className="space-y-3 text-xs sm:text-sm text-[#09226C]/80">
            <p>
              Sizes follow relaxed Korean streetwear proportions for boys aged 4–16 years. Check full garment chest, length, and waist measurements before ordering.
            </p>
            <Link to="/size-guide" className="inline-block px-5 py-2 rounded-full bg-[#FEB50D] text-[#09226C] font-bold text-xs">
              Open Full Size Guide →
            </Link>
          </div>
        )}

        {activeTab === 'shipping' && (
          <div className="space-y-2 text-xs sm:text-sm text-[#09226C]/80">
            <p>Orders dispatch within 24–48 hours across India. Free shipping above ₹999.</p>
            <p>
              Easy 7-day exchanges &amp; returns for unused items with original tags. Read{' '}
              <Link to="/policies/shipping" className="underline font-bold">Shipping Policy</Link> &amp;{' '}
              <Link to="/policies/returns" className="underline font-bold">Returns Policy</Link>.
            </p>
          </div>
        )}
      </section>

      {/* Verified Buyer Product Reviews (Admin Controlled) */}
      {reviewStats.reviews_enabled !== false && (
        <section id="reviews" className="mt-10 bg-white rounded-3xl border border-[#09226C]/10 p-6 sm:p-8 shadow-xs space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#09226C]/10 pb-4">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl text-[#09226C] inline-flex items-center gap-2">
                <Star className="w-6 h-6 fill-[#FEB50D] text-[#FEB50D]" />
                <span>VERIFIED CUSTOMER REVIEWS</span>
              </h2>
              <p className="text-xs sm:text-sm text-[#09226C]/70 mt-0.5">
                {reviewStats.review_count > 0
                  ? `${reviewStats.average_rating} out of 5 stars based on ${reviewStats.review_count} delivered orders.`
                  : 'Verified buyers can rate & review this item once delivered.'}
              </p>
            </div>
            {reviewStats.review_count > 0 && (
              <div className="px-4 py-2 rounded-2xl bg-[#FFF9EB] border border-[#FEB50D]/60 text-center">
                <p className="font-display text-2xl text-[#09226C] leading-none">{reviewStats.average_rating} ★</p>
                <p className="text-[10px] font-bold text-[#09226C]/65 mt-0.5">{reviewStats.review_count} Verified</p>
              </div>
            )}
          </div>

          {canReview ? (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setReviewSubmitting(true);
                setReviewMsg({ type: '', text: '' });
                try {
                  const res = await apiRequest(`/products/${product.slug}/reviews`, {
                    method: 'POST',
                    body: JSON.stringify(reviewForm),
                  });
                  setCanReview(false);
                  setAlreadyReviewed(true);
                  if (!res.requires_approval && res.review) {
                    setReviews((prev) => [res.review, ...prev]);
                    setReviewStats((prev) => {
                      const nextCount = prev.review_count + 1;
                      const nextAvg = Math.round(((prev.average_rating * prev.review_count + Number(reviewForm.rating)) / nextCount) * 10) / 10;
                      return { ...prev, review_count: nextCount, average_rating: nextAvg };
                    });
                  }
                  setReviewMsg({ type: 'ok', text: res.message || 'Thank you for your review!' });
                } catch (err) {
                  setReviewMsg({ type: 'err', text: err.message });
                } finally {
                  setReviewSubmitting(false);
                }
              }}
              className="rounded-2xl border border-[#FEB50D]/60 bg-[#FFFDF8] p-4 sm:p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#09226C]">
                  ✓ Delivered Purchase Eligible — Rate This Product
                </span>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setReviewForm((f) => ({ ...f, rating: n }))}
                      aria-label={`Rate ${n} stars`}
                      className="p-1 cursor-pointer"
                    >
                      <Star
                        className={`w-5 h-5 ${n <= reviewForm.rating ? 'fill-[#FEB50D] text-[#FEB50D]' : 'text-gray-300'}`}
                      />
                    </button>
                  ))}
                </div>
              </div>
              <input
                value={reviewForm.title}
                onChange={(e) => setReviewForm({ ...reviewForm, title: e.target.value })}
                placeholder="Headline (e.g. Super soft fabric for my 7-year-old)"
                className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-xs bg-white"
              />
              <textarea
                required
                rows={3}
                value={reviewForm.comment}
                onChange={(e) => setReviewForm({ ...reviewForm, comment: e.target.value })}
                placeholder="Share quality, fit, and wash feedback..."
                className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-xs bg-white"
              />
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#09226C]/20 bg-white text-[11px] font-bold text-[#09226C] hover:bg-[#FFF9EB] cursor-pointer">
                    <span>{reviewPhotoUploading ? 'Uploading...' : '+ Add Photos (Optional, up to 4)'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      disabled={reviewPhotoUploading || (reviewForm.images?.length || 0) >= 4}
                      className="hidden"
                      onChange={async (e) => {
                        const files = Array.from(e.target.files || []).slice(0, 4 - (reviewForm.images?.length || 0));
                        e.target.value = '';
                        if (files.length === 0) return;
                        setReviewPhotoUploading(true);
                        try {
                          for (const file of files) {
                            const fd = new FormData();
                            fd.append('image', file);
                            const up = await apiRequest('/reviews/upload', { method: 'POST', body: fd });
                            if (up?.url) {
                              setReviewForm((f) => ({ ...f, images: [...(f.images || []), up.url].slice(0, 4) }));
                            }
                          }
                        } catch (err) {
                          setReviewMsg({ type: 'err', text: err.message });
                        } finally {
                          setReviewPhotoUploading(false);
                        }
                      }}
                    />
                  </label>
                  {(reviewForm.images?.length || 0) > 0 && (
                    <span className="text-[11px] text-[#09226C]/60 font-semibold">
                      {reviewForm.images.length}/4 photos attached
                    </span>
                  )}
                </div>
                {(reviewForm.images?.length || 0) > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {reviewForm.images.map((imgUrl, idx) => (
                      <div key={imgUrl + idx} className="relative w-14 h-14 rounded-xl overflow-hidden border border-[#09226C]/15 bg-white">
                        <img src={imgUrl} alt={`Review upload ${idx + 1}`} className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() =>
                            setReviewForm((f) => ({
                              ...f,
                              images: (f.images || []).filter((_, i) => i !== idx),
                            }))
                          }
                          aria-label="Remove review photo"
                          className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/70 text-white text-[10px] flex items-center justify-center cursor-pointer"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <button
                type="submit"
                disabled={reviewSubmitting}
                className="px-5 py-2 rounded-full bg-[#09226C] text-white text-xs font-bold hover:bg-[#FEB50D] hover:text-[#09226C] cursor-pointer disabled:opacity-50"
              >
                {reviewSubmitting ? 'Submitting...' : 'Submit Verified Review'}
              </button>
            </form>
          ) : (
            <div className="rounded-2xl bg-[#FFF9EB]/70 border border-[#09226C]/10 px-4 py-3 text-xs text-[#09226C]/75">
              {reviewMsg.text ? (
                <span className={reviewMsg.type === 'err' ? 'text-red-600 font-bold' : 'text-emerald-700 font-bold'}>
                  {reviewMsg.text}
                </span>
              ) : alreadyReviewed ? (
                <span>✓ You have already submitted a verified review for this product.</span>
              ) : user ? (
                <span>Only customers with a <strong>delivered</strong> order for this product can leave a review.</span>
              ) : (
                <span>
                  Purchased this outfit?{' '}
                  <Link to="/account" className="font-bold text-[#09226C] underline">Sign in</Link> once delivered to share your review.
                </span>
              )}
            </div>
          )}

          {reviews.length > 0 && (
            <div className="grid md:grid-cols-2 gap-4">
              {reviews.map((rev) => (
                <div key={rev.id} className="rounded-2xl border border-[#09226C]/10 bg-[#FFFDF8] p-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star
                          key={n}
                          className={`w-3.5 h-3.5 ${n <= Number(rev.rating) ? 'fill-[#FEB50D] text-[#FEB50D]' : 'text-gray-300'}`}
                        />
                      ))}
                    </div>
                    <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${rev.verified_purchase ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-[#FFF4D6] text-[#09226C] border-[#FEB50D]/50'}`}>
                      {rev.verified_purchase ? '✓ Verified Purchase' : 'Customer Review'}
                    </span>
                  </div>
                  {rev.title && <p className="font-bold text-sm text-[#09226C]">{rev.title}</p>}
                  <p className="text-xs text-[#09226C]/80 leading-relaxed">{rev.comment}</p>
                  {Array.isArray(rev.images) && rev.images.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {rev.images.map((imgUrl, idx) => (
                        <button
                          key={imgUrl + idx}
                          type="button"
                          onClick={() => setReviewPhotoPreview(imgUrl)}
                          className="w-16 h-16 rounded-xl overflow-hidden border border-[#09226C]/15 bg-white cursor-zoom-in hover:scale-105 transition"
                        >
                          <img src={imgUrl} alt={`Customer photo ${idx + 1} by ${rev.user_name}`} className="w-full h-full object-cover" />
                        </button>
                      ))}
                    </div>
                  )}
                  <p className="text-[11px] text-[#09226C]/55">
                    {rev.user_name} · {String(rev.created_at || '').slice(0, 10)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {reviewPhotoPreview &&
        createPortal(
          <div
            className="fixed inset-0 z-1000 bg-black/85 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setReviewPhotoPreview('')}
          >
            <button
              type="button"
              onClick={() => setReviewPhotoPreview('')}
              aria-label="Close review photo"
              className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white text-[#09226C] flex items-center justify-center shadow-lg cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={reviewPhotoPreview}
              alt="Customer review photo enlarged"
              onClick={(e) => e.stopPropagation()}
              className="max-w-full max-h-[85vh] rounded-2xl object-contain shadow-2xl"
            />
          </div>,
          document.body
        )}

      {/* Customers Who Purchased This Also Liked */}
      {alsoLiked.length > 0 && (
        <section className="mt-12">
          <div className="flex items-end justify-between gap-4 mb-5">
            <div>
              <h2 className="font-display text-3xl text-[#09226C] inline-flex items-center gap-2">
                <MowsYellowCrown className="w-7 h-6 -mt-1" />
                <span>CUSTOMERS WHO PURCHASED THIS ALSO LIKED</span>
              </h2>
              <p className="text-xs sm:text-sm text-[#09226C]/70">
                Suggested MOWS outfits &amp; recently bought styles parents pair with this piece.
              </p>
            </div>
            <Link to="/shop" className="font-nav text-xs font-bold text-[#09226C] hover:text-[#FEB50D] shrink-0">
              View All →
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {alsoLiked.map((item) => (
              <ProductCard key={`also-${item.id}`} product={item} />
            ))}
          </div>
        </section>
      )}

      {/* Complete the Look / Related Products */}
      {related.length > 0 && (
        <section className="mt-12 pb-16 lg:pb-0">
          <h2 className="font-display text-3xl text-[#09226C] mb-6">MORE IN THIS VIBE</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 sm:gap-5">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}

      {/* Sticky Mobile Add-to-Cart + Buy Now Bar */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#09226C]/15 px-3 py-2.5 shadow-xl flex items-center gap-2">
        <div className="min-w-0 pr-1">
          <p className="font-extrabold text-sm text-[#09226C] leading-none">{formatINR(effectivePrice)}</p>
          <p className="text-[10px] font-semibold text-[#09226C]/65 truncate mt-0.5">{selectedSize || 'Select Size'}</p>
        </div>
        <button
          type="button"
          disabled={!inStock}
          onClick={() => handleAdd(false)}
          className="flex-1 py-2.5 px-3 rounded-full bg-[#FEB50D] text-[#09226C] font-bold text-xs inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
        >
          <ShoppingBag className="w-3.5 h-3.5" /> Add to Cart
        </button>
        <button
          type="button"
          disabled={!inStock}
          onClick={() => handleAdd(true)}
          className="py-2.5 px-4 rounded-full bg-[#09226C] text-white font-bold text-xs disabled:opacity-50 cursor-pointer"
        >
          Buy Now
        </button>
      </div>

      {/* Interactive Product Lightbox Zoom & Pan Modal (Portal above sticky header) */}
      {zoomOpen &&
        createPortal(
        <div
          className="fixed inset-0 z-[999] bg-black/90 backdrop-blur-xs flex flex-col items-center justify-between p-3 sm:p-5"
          onClick={() => setZoomOpen(false)}
        >
          <div
            className="w-full max-w-4xl flex flex-wrap items-center justify-between gap-2 text-white z-20"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-1.5 bg-white/10 backdrop-blur-md px-2.5 py-1.5 rounded-full">
              <button
                type="button"
                onClick={() => {
                  const next = Math.max(1, Number((zoomScale - 0.5).toFixed(2)));
                  setZoomScale(next);
                  if (next === 1) setZoomPan({ x: 0, y: 0 });
                }}
                aria-label="Zoom out"
                className="p-1.5 rounded-full hover:bg-white/20 cursor-pointer"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              {[1, 2, 3].map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => {
                    setZoomScale(lvl);
                    if (lvl === 1) setZoomPan({ x: 0, y: 0 });
                  }}
                  className={`px-2.5 py-0.5 rounded-full text-xs font-bold cursor-pointer ${
                    Math.abs(zoomScale - lvl) < 0.25 ? 'bg-[#FEB50D] text-[#09226C]' : 'bg-white/15 text-white hover:bg-white/25'
                  }`}
                >
                  {lvl}×
                </button>
              ))}
              <button
                type="button"
                onClick={() => setZoomScale((s) => Math.min(3.5, Number((s + 0.5).toFixed(2))))}
                aria-label="Zoom in"
                className="p-1.5 rounded-full hover:bg-white/20 cursor-pointer"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <span className="text-[11px] text-white/75 px-2 hidden sm:inline">
                {zoomScale > 1 ? 'Drag image to inspect details' : 'Click photo to zoom in'}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setZoomOpen(false)}
              aria-label="Close zoom preview"
              className="w-9 h-9 rounded-full bg-white text-[#09226C] flex items-center justify-center shadow-lg cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div
            className="flex-1 w-full max-w-4xl flex items-center justify-center relative my-2 overflow-hidden rounded-2xl select-none touch-none"
            onClick={(e) => e.stopPropagation()}
            onWheel={(e) => {
              e.preventDefault();
              const delta = e.deltaY < 0 ? 0.35 : -0.35;
              setZoomScale((prev) => {
                const next = Math.max(1, Math.min(3.5, Number((prev + delta).toFixed(2))));
                if (next === 1) setZoomPan({ x: 0, y: 0 });
                return next;
              });
            }}
            onPointerDown={(e) => {
              if (zoomScale <= 1) return;
              e.currentTarget.setPointerCapture?.(e.pointerId);
              zoomDragRef.current = { sx: e.clientX, sy: e.clientY, px: zoomPan.x, py: zoomPan.y, moved: false };
            }}
            onPointerMove={(e) => {
              if (!zoomDragRef.current) return;
              const dx = e.clientX - zoomDragRef.current.sx;
              const dy = e.clientY - zoomDragRef.current.sy;
              if (Math.abs(dx) > 3 || Math.abs(dy) > 3) zoomDragRef.current.moved = true;
              setZoomPan({
                x: Math.max(-320, Math.min(320, zoomDragRef.current.px + dx)),
                y: Math.max(-320, Math.min(320, zoomDragRef.current.py + dy)),
              });
            }}
            onPointerUp={() => {
              const wasMoved = zoomDragRef.current?.moved;
              zoomDragRef.current = null;
              if (!wasMoved) {
                if (zoomScale <= 1) setZoomScale(2);
                else {
                  setZoomScale(1);
                  setZoomPan({ x: 0, y: 0 });
                }
              }
            }}
          >
            <img
              src={images[activeImage]?.image_url || '/assets/products/mini-rebels-tee.jpg'}
              alt={images[activeImage]?.alt_text || product.name}
              draggable={false}
              onClick={() => {
                if (zoomScale <= 1) setZoomScale(2);
              }}
              style={{
                transform: `translate(${zoomPan.x}px, ${zoomPan.y}px) scale(${zoomScale})`,
              }}
              className={`max-h-[70vh] w-auto max-w-full rounded-2xl object-contain bg-[#FFF9EB] transition-transform duration-150 ${
                zoomScale > 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-zoom-in'
              }`}
            />
            {images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setActiveImage((prev) => (prev - 1 + images.length) % images.length);
                    setZoomScale(1);
                    setZoomPan({ x: 0, y: 0 });
                  }}
                  className="absolute left-2 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 text-[#09226C] flex items-center justify-center shadow-md cursor-pointer z-20"
                  aria-label="Previous image"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveImage((prev) => (prev + 1) % images.length);
                    setZoomScale(1);
                    setZoomPan({ x: 0, y: 0 });
                  }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 text-[#09226C] flex items-center justify-center shadow-md cursor-pointer z-20"
                  aria-label="Next image"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}
          </div>

          {images.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto max-w-full py-1 px-2" onClick={(e) => e.stopPropagation()}>
              {images.map((im, idx) => (
                <button
                  key={`${im.image_url}-${idx}`}
                  type="button"
                  onClick={() => {
                    setActiveImage(idx);
                    setZoomPan({ x: 0, y: 0 });
                  }}
                  className={`w-14 h-14 rounded-xl overflow-hidden border-2 shrink-0 cursor-pointer ${
                    activeImage === idx ? 'border-[#FEB50D]' : 'border-white/30 opacity-70 hover:opacity-100'
                  }`}
                >
                  <img src={im.image_url} alt="" className="w-full h-full object-cover object-top" />
                </button>
              ))}
            </div>
          )}
        </div>,
        document.body
      )}
    </div>
  );
}
