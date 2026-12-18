import { Link } from 'react-router-dom';
import { Heart, Trash2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import ProductCard from '../components/ProductCard';
import { MowsBrushStroke, MowsYellowCrown } from '../components/MowsMotionElements';

export default function WishlistPage() {
  const { wishlist, clearWishlist } = useStore();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#09226C]/10 pb-5">
        <div>
          <nav className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#09226C]/60 mb-1">
            <Link to="/" className="hover:text-[#09226C]">Home</Link>
            <span>/</span>
            <span className="text-[#09226C]">Wishlist</span>
          </nav>
          <h1 className="font-display text-3xl sm:text-5xl text-[#09226C] inline-flex items-center gap-2">
            <span>MY MOWS WISHLIST</span>
            <MowsYellowCrown className="w-8 h-7 -mt-2" />
          </h1>
          <MowsBrushStroke className="w-48 h-3 mt-1" />
        </div>

        {wishlist.length > 0 && (
          <button
            type="button"
            onClick={clearWishlist}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#09226C]/20 text-xs font-bold text-[#09226C] hover:bg-red-50 hover:text-red-600 hover:border-red-200 transition cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" /> Clear Wishlist
          </button>
        )}
      </div>

      {wishlist.length === 0 ? (
        <div className="bg-white rounded-3xl border border-[#09226C]/10 p-12 text-center space-y-4 shadow-xs">
          <div className="w-16 h-16 rounded-2xl bg-[#FFF9EB] border border-[#FEB50D]/40 mx-auto flex items-center justify-center">
            <Heart className="w-8 h-8 text-[#FEB50D]" />
          </div>
          <h2 className="font-display text-3xl text-[#09226C]">Your Wishlist is Empty</h2>
          <p className="text-sm text-[#09226C]/70 max-w-md mx-auto">
            Tap the heart icon on any MOWS outfit to save favourites for your little explorer.
          </p>
          <Link
            to="/shop"
            className="inline-block px-7 py-3 rounded-full bg-[#FEB50D] text-[#09226C] font-bold text-sm mows-btn-bounce"
          >
            Explore All Styles →
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 sm:gap-5">
          {wishlist.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
