import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Heart, ShoppingBag } from 'lucide-react';
import { apiRequest, formatINR } from '../lib/api';
import { useStore } from '../context/StoreContext';
import HoverImageCarousel from './HoverImageCarousel';

function useMemoSizes(variants = [], sizesProp = []) {
  const seen = new Set();
  const out = [];
  variants.forEach((v) => {
    const s = String(v?.size || '').trim();
    if (s && !seen.has(s)) {
      seen.add(s);
      const blocked = Boolean(v?.is_blocked || v?.is_age_blocked);
      out.push({ size: s, inStock: !blocked && Number(v.stock_qty || 0) > 0, blocked });
    }
  });
  if (out.length === 0) {
    (sizesProp || []).forEach((s) => {
      const clean = String(s || '').trim();
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        out.push({ size: clean, inStock: true });
      }
    });
  }
  return out;
}

export default function ProductCard({ product }) {
  const { toggleWishlist, isWishlisted, addToCart } = useStore();
  const [adding, setAdding] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const [hovered, setHovered] = useState(false);
  const variants = product.variants || [];
  const defaultSize =
    variants.find((v) => Number(v.stock_qty) > 0)?.size ||
    product.default_variant?.size ||
    product.sizes?.[0] ||
    '';
  const [selectedSize, setSelectedSize] = useState(defaultSize);
  const saved = isWishlisted(product.id);
  const productImageUrls = [
    product.primary_image,
    ...((product.images || []).map((img) => img?.image_url || img)),
  ];
  const cardSizes = useMemoSizes(variants, product.sizes);
  const activeVariant =
    variants.find((v) => v.size === selectedSize && Number(v.stock_qty) > 0) ||
    variants.find((v) => v.size === selectedSize) ||
    product.default_variant ||
    variants[0] ||
    null;
  const effectivePrice = Number(activeVariant?.price_override ?? activeVariant?.price ?? product.price ?? 0);
  const savingsAmount =
    product.compare_at_price && product.compare_at_price > effectivePrice
      ? Math.round(product.compare_at_price - effectivePrice)
      : 0;
  const discountPct =
    product.compare_at_price && product.compare_at_price > effectivePrice
      ? Math.round((savingsAmount / product.compare_at_price) * 100)
      : 0;

  const handleQuickAdd = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (adding) return;

    let variant = activeVariant;
    if ((!variant?.id || !variant?.size) && product.slug) {
      setAdding(true);
      try {
        const res = await apiRequest(`/products/${product.slug}`);
        const fetchedVars = res?.product?.variants || [];
        variant =
          fetchedVars.find((v) => v.size === selectedSize && Number(v.stock_qty) > 0) ||
          fetchedVars.find((v) => Number(v.stock_qty) > 0) ||
          fetchedVars[0] ||
          null;
      } catch {
        variant = null;
      } finally {
        setAdding(false);
      }
    }

    if (variant && Number(variant.stock_qty) <= 0) return;

    addToCart(
      {
        product_id: product.id,
        variant_id: variant?.id || `${product.id}-default`,
        slug: product.slug,
        name: product.name,
        sku: variant?.sku || product.sku || '',
        color_name: variant?.color_name || product.colors?.[0]?.name || 'Standard',
        size: variant?.size || selectedSize || product.sizes?.[0] || '6-7Y',
        price: variant?.price_override ?? variant?.price ?? effectivePrice,
        compare_at_price: product.compare_at_price || null,
        image: product.primary_image || '/assets/products/mini-rebels-tee.jpg',
        max_stock: variant?.stock_qty ?? 10,
        quantity: 1,
      },
      false
    );
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1500);
  };

  return (
    <Link
      to={`/product/${product.slug}`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="group bg-white rounded-2xl border border-[#09226C]/12 shadow-2xs mows-card-hover flex flex-col justify-between relative overflow-hidden"
    >
      <div className="relative aspect-[2/3] w-full bg-[#F4F7FC] overflow-hidden">
        <HoverImageCarousel
          images={productImageUrls}
          fallbackSrc="/assets/products/mini-rebels-tee.jpg"
          alt={product.name}
          hovered={hovered}
          className="w-full h-full object-cover object-top"
        />

        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 z-10">
          {product.is_new_arrival ? (
            <span className="px-2.5 py-0.5 rounded-full bg-[#FEB50D] text-[#09226C] text-[10px] font-extrabold tracking-wide uppercase shadow-2xs animate-mows-badge">
              New
            </span>
          ) : null}
          {discountPct > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-[#09226C] text-white text-[10px] font-extrabold shadow-2xs">
              -{discountPct}%
            </span>
          )}
        </div>

        {(product.collection_name || product.category || product.gender) && (
          <span className="absolute bottom-2.5 left-2.5 z-10 px-2.5 py-0.5 rounded-full bg-white/88 backdrop-blur-xs text-[#09226C] text-[10px] font-extrabold uppercase tracking-wider border border-[#09226C]/10 shadow-2xs">
            {product.collection_name || product.category}
            {product.gender && product.gender !== 'Boys' ? ` · ${product.gender}` : ''}
          </span>
        )}

        <button
          type="button"
          aria-label={saved ? 'Remove from wishlist' : 'Add to wishlist'}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            toggleWishlist(product);
          }}
          className={`absolute top-2.5 right-2.5 z-10 w-8 h-8 rounded-full flex items-center justify-center shadow-xs border transition-all cursor-pointer ${
            saved
              ? 'bg-[#FEB50D] text-[#09226C] border-[#FEB50D] scale-105'
              : 'bg-white/90 text-[#09226C] border-[#09226C]/15 hover:bg-[#FFF4D6]'
          }`}
        >
          <Heart className={`w-4 h-4 ${saved ? 'fill-[#09226C]' : ''}`} />
        </button>
      </div>

      <div className="p-3 sm:p-3.5 flex-1 flex flex-col justify-between gap-2.5">
        <h3 className="font-nav font-semibold text-sm sm:text-[15px] text-[#09226C] group-hover:text-[#FEB50D] transition-colors line-clamp-1">
          {product.name}
        </h3>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-baseline gap-1.5">
              <span className="font-extrabold text-sm sm:text-base tracking-tight text-[#09226C]">
                {formatINR(effectivePrice)}
              </span>
              {savingsAmount > 0 && (
                <>
                  <span className="text-[11px] sm:text-xs text-[#09226C]/45 line-through">
                    {formatINR(product.compare_at_price)}
                  </span>
                  <span className="text-[11px] sm:text-xs font-extrabold text-[#008C2D]">
                    {formatINR(savingsAmount)} OFF
                  </span>
                </>
              )}
            </div>

            {/* Color Swatches */}
            {product.colors?.length > 0 && (
              <div className="flex items-center gap-1 shrink-0" aria-label="Available colours">
                {product.colors.slice(0, 3).map((color) => (
                  <span
                    key={color.name}
                    title={color.name}
                    className="w-3 h-3 rounded-full border border-[#09226C]/25 inline-block"
                    style={{ backgroundColor: color.hex }}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Quick Age / Size Variant Selector */}
          {cardSizes.length > 0 && (
            <div className="flex flex-wrap items-center gap-1" aria-label="Select size">
              {cardSizes.slice(0, 4).map(({ size, inStock }) => (
                <button
                  key={size}
                  type="button"
                  disabled={!inStock}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setSelectedSize(size);
                  }}
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                    selectedSize === size
                      ? 'bg-[#09226C] text-white border-[#09226C]'
                      : !inStock
                      ? 'bg-gray-100 text-gray-400 border-gray-200 line-through cursor-not-allowed'
                      : 'bg-white text-[#09226C] border-[#09226C]/18 hover:border-[#09226C]'
                  }`}
                >
                  {size}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={handleQuickAdd}
            disabled={adding || product.total_stock === 0}
            className={`w-full py-2 rounded-xl border text-[11px] sm:text-xs font-extrabold tracking-wide uppercase inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              product.total_stock === 0
                ? 'border-[#09226C]/15 bg-[#09226C]/5 text-[#09226C]/40 cursor-not-allowed'
                : justAdded
                ? 'border-emerald-600 bg-emerald-600 text-white'
                : 'border-[#09226C]/15 bg-[#FFF9EB] text-[#09226C] hover:bg-[#09226C] hover:text-white hover:border-[#09226C]'
            }`}
          >
            {justAdded ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Added to Cart</span>
              </>
            ) : product.total_stock === 0 ? (
              <span>Out of Stock</span>
            ) : (
              <>
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>{adding ? 'Adding...' : 'Add to Cart'}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </Link>
  );
}
