import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { FALLBACK_PRODUCTS } from '../lib/fallbackData';
import HoverImageCarousel from '../components/HoverImageCarousel';

export default function CollectionsPage() {
  const { collections } = useStore();
  const [hoveredSlug, setHoveredSlug] = useState(null);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <div className="text-center max-w-2xl mx-auto mb-10">
        <span className="text-xs font-bold uppercase tracking-widest text-[#FEB50D]">MOWS Style Universes</span>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#09226C] mt-1">
          SHOP BY STYLE
        </h1>
        <p className="text-sm sm:text-base text-[#09226C]/75 mt-2">
          Every little personality has its own style. Explore our Korean-inspired kidswear collections for boys aged 4–16.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {collections.map((col) => {
          const styleImages = Array.isArray(col.preview_images)
            ? col.preview_images
            : FALLBACK_PRODUCTS.filter((p) => p.collection_slug === col.slug && p.total_stock !== 0).map(
                (p) => p.primary_image
              );
          return (
            <Link
              key={col.slug}
              to={`/collections/${col.slug}`}
              onMouseEnter={() => setHoveredSlug(col.slug)}
              onMouseLeave={() => setHoveredSlug(null)}
              className="group rounded-3xl p-6 border border-[#09226C]/10 mows-card-hover flex flex-col justify-between"
              style={{ backgroundColor: col.bg_color || '#FFF4D6' }}
            >
              <div>
                <div className="aspect-[4/5] rounded-2xl bg-white/70 mb-5 overflow-hidden">
                  <img
                    src={col.image_url || '/assets/collections/mini-rebels.jpg'}
                    alt={col.name}
                    loading="lazy"
                    className="w-full h-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                    onError={(e) => {
                      e.currentTarget.src = '/assets/collections/mini-rebels.jpg';
                    }}
                  />
                </div>
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-2xl font-bold text-[#09226C]">{col.name}</h2>
                <span className="px-3 py-1 rounded-full bg-white text-xs font-bold text-[#09226C]">
                  {col.product_count ?? ''} Styles
                </span>
              </div>
              <p className="text-sm font-semibold text-[#09226C]/80 mt-1">{col.tagline}</p>
              {col.description && (
                <p className="text-xs text-[#09226C]/70 mt-2 leading-relaxed">{col.description}</p>
              )}
            </div>

            <div className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-[#09226C]">
              Explore {col.name} <ArrowRight className="w-4 h-4 text-[#FEB50D]" />
            </div>
          </Link>
          );
        })}
      </div>
    </div>
  );
}
