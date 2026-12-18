import { Link } from 'react-router-dom';
import { Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatINR } from '../lib/api';

export default function CartPage() {
  const { cart, updateCartQty, removeFromCart, cartSubtotal, settings } = useStore();
  const threshold = Number(settings.free_shipping_threshold || 999);
  const flatRate = Number(settings.shipping_flat_rate || 79);
  const shipping = cartSubtotal >= threshold || cartSubtotal === 0 ? 0 : flatRate;
  const total = cartSubtotal + shipping;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <h1 className="font-display text-3xl font-bold text-[#09226C] mb-6">YOUR SHOPPING CART</h1>

      {cart.length === 0 ? (
        <div className="bg-white rounded-3xl border border-[#09226C]/10 p-12 text-center space-y-4">
          <ShoppingBag className="w-12 h-12 text-[#09226C]/35 mx-auto" />
          <p className="font-display text-xl font-bold text-[#09226C]">Your cart is currently empty</p>
          <Link
            to="/shop"
            className="inline-block px-7 py-3 rounded-full bg-[#FEB50D] text-[#09226C] font-bold text-sm"
          >
            Continue Shopping
          </Link>
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 space-y-4">
            {cart.map((item) => (
              <div
                key={item.variant_id}
                className="bg-white rounded-3xl p-4 sm:p-5 border border-[#09226C]/10 flex items-center gap-4"
              >
                <img
                  src={item.image || '/assets/products/tee-navy.svg'}
                  alt={item.name}
                  className="w-24 h-24 rounded-2xl bg-[#FFF9EB] object-contain p-2 shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <Link
                    to={`/product/${item.slug}`}
                    className="font-display text-lg font-bold text-[#09226C] hover:text-[#FEB50D]"
                  >
                    {item.name}
                  </Link>
                  <p className="text-xs text-[#09226C]/65 mt-0.5">
                    {item.color_name} · Size {item.size} · SKU: {item.sku}
                  </p>
                  <p className="font-bold text-base text-[#09226C] mt-1">{formatINR(item.price)}</p>
                </div>

                <div className="flex flex-col sm:flex-row items-end sm:items-center gap-3">
                  <div className="inline-flex items-center border border-[#09226C]/20 rounded-full bg-[#FFF9EB]">
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.variant_id, item.quantity - 1)}
                      className="p-2"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="px-3 text-sm font-bold">{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.variant_id, item.quantity + 1)}
                      className="p-2"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="font-bold text-base min-w-16 text-right">
                    {formatINR(item.price * item.quantity)}
                  </p>
                  <button
                    type="button"
                    onClick={() => removeFromCart(item.variant_id)}
                    className="p-2 text-[#09226C]/45 hover:text-red-600"
                    aria-label="Remove item"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="lg:col-span-4 bg-white rounded-3xl border border-[#09226C]/10 p-6 h-fit space-y-4">
            <h2 className="font-display text-xl font-bold text-[#09226C]">Order Summary</h2>
            <div className="space-y-2 text-sm border-b border-[#09226C]/10 pb-4">
              <div className="flex justify-between">
                <span className="text-[#09226C]/70">Subtotal</span>
                <span className="font-semibold">{formatINR(cartSubtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#09226C]/70">Shipping</span>
                <span className="font-semibold">{shipping === 0 ? 'FREE' : formatINR(shipping)}</span>
              </div>
            </div>
            <div className="flex justify-between text-lg font-bold text-[#09226C]">
              <span>Estimated Total</span>
              <span>{formatINR(total)}</span>
            </div>
            <Link
              to="/checkout"
              className="block w-full py-3.5 text-center rounded-full bg-[#FEB50D] text-[#09226C] font-bold text-sm hover:brightness-95"
            >
              Proceed to Checkout →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
