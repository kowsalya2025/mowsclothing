import { Link } from 'react-router-dom';
import { ArrowRight, Search, ShoppingBag } from 'lucide-react';
import SeoHead from '../components/SeoHead';
import { MowsYellowCrown } from '../components/MowsMotionElements';

export default function NotFoundPage() {
  return (
    <div className="max-w-2xl mx-auto px-4 py-16 sm:py-24 text-center">
      <SeoHead title="Page Not Found — MOWS Kids Clothing" noindex />
      <div className="bg-white rounded-3xl border border-[#09226C]/12 p-8 sm:p-12 shadow-xs space-y-5">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#FFF9EB] border border-[#FEB50D]/60 text-xs font-bold text-[#09226C]">
          <MowsYellowCrown className="w-5 h-4" />
          <span>404 — PAGE NOT FOUND</span>
        </div>
        <h1 className="font-display text-4xl sm:text-5xl text-[#09226C]">Oops! This outfit wandered off.</h1>
        <p className="text-sm text-[#09226C]/75 max-w-md mx-auto">
          The page you looked for isn’t available or the link changed. Browse our latest MOWS collections for boys aged 4–16 instead!
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link
            to="/shop"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#09226C] text-white text-xs sm:text-sm font-bold hover:bg-[#09226C]/90"
          >
            <ShoppingBag className="w-4 h-4 text-[#FEB50D]" />
            <span>Shop All Products</span>
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#FEB50D] text-[#09226C] text-xs sm:text-sm font-bold hover:brightness-95"
          >
            <span>Back to Home</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
        <div className="pt-3 border-t border-[#09226C]/10 flex flex-wrap justify-center gap-4 text-xs font-semibold text-[#09226C]/75">
          <Link to="/shop?category=t-shirts" className="hover:text-[#09226C] underline">T-Shirts</Link>
          <Link to="/shop?category=bottoms" className="hover:text-[#09226C] underline">Bottoms</Link>
          <Link to="/shop?category=co-ords-sets" className="hover:text-[#09226C] underline">Co-ords &amp; Sets</Link>
          <Link to="/shop?category=hoodies-sweatshirts" className="hover:text-[#09226C] underline">Hoodies &amp; Sweatshirts</Link>
          <Link to="/track-order" className="inline-flex items-center gap-1 hover:text-[#09226C] underline">
            <Search className="w-3 h-3" /> Track Order
          </Link>
        </div>
      </div>
    </div>
  );
}
