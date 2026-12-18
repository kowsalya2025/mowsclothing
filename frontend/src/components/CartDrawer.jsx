import { Link } from 'react-router-dom';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatINR } from '../lib/api';

export default function CartDrawer() {
  const { cart, cartOpen, setCartOpen, updateCartQty, removeFromCart, cartSubtotal, settings } = useStore();
  const threshold = Number(settings.free_shipping_threshold || 999);
  const remaining = Math.max(0, threshold - cartSubtotal);
  const progress = Math.min(100, Math.round((cartSubtotal / threshold) * 100));

  if (!cartOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] flex justify-end">
      <div
        className="fixed inset-0 bg-[#09226C]/40 backdrop-blur-xs"
        onClick={() => setCartOpen(false)}
      />

      <aside className="relative z-10 w-full max-w-md bg-[#FFF9EB] h-full shadow-2xl flex flex-col">
        <div className="px-5 py-4 bg-white border-b border-[#09226C]/10 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-[#09226C]" />
            <h2 className="font-display text-lg font-bold text-[#09226C]">Your Shopping Bag</h2>
          </div>
          <button
            type="button"
            onClick={() => setCartOpen(false)}
            className="p-1.5 rounded-full hover:bg-[#FFF9EB] text-[#09226C]"
            aria-label="Close bag"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Free shipping indicator */}
        <div className="px-5 py-3 bg-[#09226C] text-white text-xs">
          <p className="font-medium mb-1.5">
            {remaining === 0
              ? 'Yay! You unlocked FREE shipping on this order.'
              : `Add ${formatINR(remaining)} more for FREE shipping above ${formatINR(threshold)}`}
          </p>
          <div className="w-full h-1.5 bg-white/20 rounded-full overflow-hidden">
            <div className="h-full bg-[#FEB50D] transition-all duration-300" style={{ width: `${progress}%` }} />
          </div>
        </div>

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3.5">
          {cart.length === 0 ? (
            <div className="text-center py-16 space-y-4">
              <div className="w-16 h-16 rounded-full bg-white mx-auto flex items-center justify-center shadow-xs">
                <ShoppingBag className="w-8 h-8 text-[#09226C]/40" />
              </div>
              <p className="font-display text-lg font-semibold text-[#09226C]">Your bag is empty</p>
              <p className="text-sm text-[#09226C]/65">Explore our Korean-inspired kidswear collections.</p>
              <Link
                to="/shop"
                onClick={() => setCartOpen(false)}
                className="inline-block px-6 py-2.5 rounded-full bg-[#FEB50D] text-[#09226C] font-bold text-sm"
              >
                Start Shopping
              </Link>
            </div>
          ) : (
            cart.map((item) => (
              <div
                key={item.variant_id}
                className="bg-white rounded-2xl p-3 border border-[#09226C]/10 flex gap-3.5 items-center"
              >
                <img
                  src={item.image || '/assets/products/tee-navy.svg'}
                  alt={item.name}
                  className="w-20 h-20 rounded-xl bg-[#FFF9EB] object-contain p-1.5 shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <Link
                    to={`/product/${item.slug}`}
                    onClick={() => setCartOpen(false)}
                    className="font-display font-semibold text-sm text-[#09226C] hover:text-[#FEB50D] line-clamp-1"
                  >
                    {item.name}
                  </Link>
                  <p className="text-xs text-[#09226C]/65 mt-0.5">
                    {item.color_name} · Size {item.size}
                  </p>
                  <p className="font-bold text-sm text-[#09226C] mt-1">{formatINR(item.price)}</p>

                  <div className="flex items-center justify-between mt-2">
                    <div className="inline-flex items-center border border-[#09226C]/20 rounded-full bg-[#FFF9EB]">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.variant_id, item.quantity - 1)}
                        className="p-1.5 text-[#09226C] hover:text-[#FEB50D]"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-2.5 text-xs font-bold">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.variant_id, item.quantity + 1)}
                        className="p-1.5 text-[#09226C] hover:text-[#FEB50D]"
                        aria-label="Increase quantity"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeFromCart(item.variant_id)}
                      className="p-1.5 text-[#09226C]/50 hover:text-red-600"
                      aria-label="Remove item"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        {cart.length > 0 && (
          <div className="p-5 bg-white border-t border-[#09226C]/10 space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#09226C]/70">Subtotal</span>
              <span className="font-bold text-lg text-[#09226C]">{formatINR(cartSubtotal)}</span>
            </div>
            <p className="text-xs text-[#09226C]/60">Shipping & discount codes calculated at checkout.</p>
            <div className="grid grid-cols-2 gap-2.5">
              <Link
                to="/cart"
                onClick={() => setCartOpen(false)}
                className="py-3 text-center rounded-full border-2 border-[#09226C] text-[#09226C] font-bold text-sm hover:bg-[#09226C]/5"
              >
                View Cart
              </Link>
              <Link
                to="/checkout"
                onClick={() => setCartOpen(false)}
                className="py-3 text-center rounded-full bg-[#FEB50D] text-[#09226C] font-bold text-sm hover:brightness-95"
              >
                Checkout →
              </Link>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
