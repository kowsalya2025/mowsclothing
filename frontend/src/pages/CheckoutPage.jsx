import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BadgePercent,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CreditCard,
  Lock,
  MapPin,
  Plus,
  ShieldCheck,
  Smartphone,
  Tag,
  Truck,
  Wallet,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiRequest, formatINR } from '../lib/api';
import AuthOtpCard from '../components/AuthOtpCard';

const UPI_APPS = [
  { id: 'gpay', label: 'G Pay', tag: 'Popular', bg: '#EAF2FE', badge: '#09226C' },
  { id: 'phonepe', label: 'PhonePe', tag: 'Fast UPI', bg: '#F2EAFE', badge: '#5f259f' },
  { id: 'paytm', label: 'Paytm', tag: 'UPI', bg: '#E6F6FE', badge: '#00baf2' },
  { id: 'amazonpay', label: 'Amazon Pay', tag: 'UPI', bg: '#FFF4E2', badge: '#232f3e' },
  { id: 'bhim', label: 'BHIM UPI', tag: 'Zero Fee', bg: '#EEF7EC', badge: '#138808' },
];

const SAVED_ADDR_KEY = 'mows_saved_address_v1';

function ensureRazorpayScript() {
  if (typeof window !== 'undefined' && window.Razorpay) {
    return Promise.resolve(true);
  }
  return new Promise((resolve) => {
    const existing = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existing) {
      if (window.Razorpay) return resolve(true);
      existing.addEventListener('load', () => resolve(Boolean(window.Razorpay)), { once: true });
      existing.addEventListener('error', () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function CheckoutPage() {
  const {
    cart,
    cartCount,
    cartSubtotal,
    settings,
    clearCart,
    addToCart,
    user,
    activeCoupons,
    paymentConfig,
    featuredStyles,
    newArrivals,
  } = useStore();

  const savedAddr = useMemo(() => {
    try {
      const raw = localStorage.getItem(SAVED_ADDR_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }, []);

  const hasSavedAddress = Boolean(
    savedAddr?.customer_name &&
      savedAddr?.customer_phone &&
      savedAddr?.customer_email &&
      savedAddr?.shipping_address &&
      savedAddr?.city &&
      savedAddr?.state &&
      savedAddr?.pincode
  );

  const [editingAddress, setEditingAddress] = useState(!hasSavedAddress);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [couponsOpen, setCouponsOpen] = useState(false);
  const [upiId, setUpiId] = useState('');
  const [selectedChannel, setSelectedChannel] = useState(paymentConfig?.razorpay_enabled ? 'upi' : 'cod');
  const [selectedUpiApp, setSelectedUpiApp] = useState('gpay');
  const [codNudgeOpen, setCodNudgeOpen] = useState(false);
  const appliedRzpDefaultRef = useRef(Boolean(paymentConfig?.razorpay_enabled));

  useEffect(() => {
    if (paymentConfig?.razorpay_enabled && !appliedRzpDefaultRef.current) {
      appliedRzpDefaultRef.current = true;
      setSelectedChannel('upi');
    }
  }, [paymentConfig?.razorpay_enabled]);

  const [form, setForm] = useState({
    customer_name: savedAddr?.customer_name || user?.name || '',
    customer_email: savedAddr?.customer_email || user?.email || '',
    customer_phone: savedAddr?.customer_phone || user?.phone || '',
    shipping_address: savedAddr?.shipping_address || '',
    city: savedAddr?.city || '',
    state: savedAddr?.state || '',
    pincode: savedAddr?.pincode || '',
    notes: '',
  });

  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponError, setCouponError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [orderResult, setOrderResult] = useState(null);

  // Sync logged-in user identity onto checkout form when user logs in / verifies OTP
  useEffect(() => {
    if (!user) return;
    setForm((prev) => ({
      ...prev,
      customer_name: prev.customer_name || user.name || '',
      customer_email: user.email || prev.customer_email || '',
      customer_phone: prev.customer_phone || user.phone || '',
    }));
  }, [user]);

  const threshold = Number(settings.free_shipping_threshold || 999);
  const flatRate = Number(settings.shipping_flat_rate || 79);
  const hasCodSetting = Object.prototype.hasOwnProperty.call(settings || {}, 'cod_fee');
  const rawCodFee = hasCodSetting ? String(settings.cod_fee ?? '').trim() : String(paymentConfig?.cod_fee ?? '100');
  const codFeeAmount = rawCodFee === '' ? 0 : Math.max(0, Number(rawCodFee) || 0);
  const customCodMsg = String(settings.cod_fee_message ?? paymentConfig?.cod_fee_message ?? '').trim();
  const codNoticeText =
    codFeeAmount > 0 ? customCodMsg || `₹${codFeeAmount}.00 extra for COD. Prepay and save.` : '';
  const upiDiscountAmount = Number(settings.upi_discount ?? paymentConfig?.upi_discount ?? 0);

  const isCodSelected = selectedChannel === 'cod';
  const isPrepaidChannel = ['upi', 'card', 'wallet', 'netbanking'].includes(selectedChannel);

  const couponDiscount = appliedCoupon?.discount_amount || 0;
  const prepaidSave = isPrepaidChannel && upiDiscountAmount > 0 ? Math.min(cartSubtotal, upiDiscountAmount) : 0;
  const netSubtotal = Math.max(0, cartSubtotal - couponDiscount - prepaidSave);
  const shipping = netSubtotal >= threshold || cartSubtotal === 0 ? 0 : flatRate;
  const codFee = isCodSelected ? codFeeAmount : 0;

  const prepaidTotal = Math.max(0, cartSubtotal - couponDiscount - (upiDiscountAmount > 0 ? upiDiscountAmount : 0)) + shipping;
  const codTotal = Math.max(0, cartSubtotal - couponDiscount) + shipping + codFeeAmount;
  const finalTotal = netSubtotal + shipping + codFee;
  const saveOnPrepaidVsCod = codFeeAmount + (upiDiscountAmount > 0 ? upiDiscountAmount : 0);

  const totalMrpSaved = useMemo(() => {
    return (
      cart.reduce((sum, item) => {
        const mrp = Number(item.compare_at_price || item.price);
        return sum + Math.max(0, mrp - Number(item.price)) * item.quantity;
      }, 0) + couponDiscount + prepaidSave
    );
  }, [cart, couponDiscount, prepaidSave]);

  const estimatedDeliveryDate = useMemo(() => {
    const dt = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
    return dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  }, []);

  const upsellProducts = useMemo(() => {
    const inCartProductIds = new Set(cart.map((c) => Number(c.product_id)));
    const pool = [...featuredStyles, ...newArrivals];
    const seen = new Set();
    const out = [];
    for (const p of pool) {
      if (!p || seen.has(p.id) || inCartProductIds.has(Number(p.id))) continue;
      seen.add(p.id);
      if ((p.total_stock ?? 1) <= 0) continue;
      out.push(p);
      if (out.length >= 4) break;
    }
    return out;
  }, [cart, featuredStyles, newArrivals]);

  const handleApplyCoupon = async (codeOverride = null) => {
    const codeToTry = String(codeOverride ?? couponInput).trim().toUpperCase();
    setCouponError('');
    if (!codeToTry) return;
    setCouponInput(codeToTry);
    try {
      const res = await apiRequest('/coupons/validate', {
        method: 'POST',
        body: JSON.stringify({ code: codeToTry, subtotal: cartSubtotal }),
      });
      setAppliedCoupon(res);
      setCouponsOpen(false);
    } catch (err) {
      setAppliedCoupon(null);
      setCouponError(err.message);
    }
  };

  const handleQuickAddUpsell = (p) => {
    const variants = (p.variants || []).filter((v) => v.stock_qty > 0);
    const v = variants[0];
    addToCart(
      {
        product_id: p.id,
        variant_id: v ? v.id : p.id * 100,
        slug: p.slug,
        name: p.name,
        sku: v ? v.sku : p.sku,
        color_name: v ? v.color_name : p.colors?.[0]?.name || 'Standard',
        size: v ? v.size : p.sizes?.[0] || '8-9Y',
        price: v?.price_override ?? p.price,
        compare_at_price: p.compare_at_price,
        image: p.primary_image,
        max_stock: v ? v.stock_qty : 10,
        quantity: 1,
      },
      false
    );
  };

  const validateAddressReady = () => {
    if (
      !form.customer_name.trim() ||
      !form.customer_email.trim() ||
      !form.customer_phone.trim() ||
      !form.shipping_address.trim() ||
      !form.city.trim() ||
      !form.state.trim() ||
      !form.pincode.trim()
    ) {
      setEditingAddress(true);
      setError('Please complete your delivery name, phone, email, and shipping address first.');
      return false;
    }
    try {
      localStorage.setItem(SAVED_ADDR_KEY, JSON.stringify(form));
    } catch {}
    return true;
  };

  const submitOrder = async (methodOverride = null, channelOverride = null) => {
    if (!validateAddressReady()) return;

    const chosenChannel = channelOverride || selectedChannel;
    const apiMethod =
      methodOverride ||
      (chosenChannel === 'cod' ? 'cod' : chosenChannel === 'test' ? 'test' : 'razorpay');

    if (apiMethod === 'razorpay' && !paymentConfig?.razorpay_enabled) {
      setError(
        `Online ${chosenChannel.toUpperCase()} payments will open Razorpay automatically once Razorpay API keys are configured in the server environment. You can complete your order using Cash on Delivery (+₹${codFeeAmount})${paymentConfig?.is_local ? ' or Test Checkout' : ''} right now.`
      );
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const payload = {
        ...form,
        payment_method: apiMethod,
        payment_channel: chosenChannel + (upiId.trim() ? `:${upiId.trim()}` : ''),
        coupon_code: appliedCoupon?.code || '',
        items: cart.map((item) => ({
          variant_id: item.variant_id,
          sku: item.sku,
          quantity: item.quantity,
        })),
      };

      const res = await apiRequest('/orders', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      if (apiMethod === 'razorpay') {
        if (!res.razorpay?.order_id) {
          throw new Error('Unable to initialize Razorpay order. Please retry or use Cash on Delivery.');
        }
        const scriptReady = await ensureRazorpayScript();
        if (!scriptReady || !window.Razorpay) {
          throw new Error('Unable to load Razorpay Checkout modal. Please check your internet connection and try again.');
        }

        const rzpKey = res.razorpay.key_id || import.meta.env.VITE_RAZORPAY_KEY_ID || '';
        const rzp = new window.Razorpay({
          key: rzpKey,
          amount: res.razorpay.amount_paise,
          currency: res.razorpay.currency || 'INR',
          name: 'MOWS Kids Clothing',
          description: `Order ${res.order_number}`,
          order_id: res.razorpay.order_id,
          handler: async (paymentResp) => {
            try {
              const verifyRes = await apiRequest('/orders/verify-payment', {
                method: 'POST',
                body: JSON.stringify({
                  order_number: res.order_number,
                  ...paymentResp,
                }),
              });
              if (!verifyRes?.verified) {
                throw new Error('Payment signature verification failed. Do not worry — contact support if charged.');
              }
              clearCart();
              setOrderResult({ ...res, payment_status: 'paid', order_status: 'confirmed' });
            } catch (verifyErr) {
              setError(verifyErr.message || 'Payment verification failed. Please contact support with your payment ID.');
            } finally {
              setSubmitting(false);
            }
          },
          prefill: {
            name: form.customer_name,
            email: form.customer_email,
            contact: form.customer_phone,
            method: ['upi', 'card', 'wallet', 'netbanking'].includes(chosenChannel) ? chosenChannel : undefined,
          },
          modal: {
            ondismiss: () => {
              setSubmitting(false);
              setError('Payment cancelled. Your cart is still saved — click Pay to retry or choose Cash on Delivery.');
            },
          },
          theme: { color: '#09226C' },
        });
        rzp.on('payment.failed', (resp) => {
          setSubmitting(false);
          setError(
            resp?.error?.description ||
              resp?.error?.reason ||
              'Payment failed at the gateway. Please retry or choose another payment method.'
          );
        });
        rzp.open();
        return;
      }

      clearCart();
      setOrderResult(res);
      setSubmitting(false);
    } catch (err) {
      setError(err.message || 'Checkout failed. Please try again.');
      setSubmitting(false);
    }
  };

  const handleCheckoutAction = (e) => {
    e?.preventDefault();
    if (!validateAddressReady()) return;

    if (selectedChannel === 'cod' && codFeeAmount > 0) {
      setCodNudgeOpen(true);
      return;
    }
    submitOrder();
  };

  if (orderResult) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-14">
        <div className="bg-white rounded-3xl border border-[#09226C]/10 p-8 sm:p-10 text-center space-y-5 shadow-sm">
          <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 mx-auto flex items-center justify-center">
            <CheckCircle2 className="w-9 h-9" />
          </div>
          <h1 className="font-display text-3xl font-bold text-[#09226C]">Order Confirmed!</h1>
          <p className="text-sm text-[#09226C]/75">
            Thank you for shopping with MOWS Kids Clothing. Save your order number below to track your parcel.
          </p>
          <div className="bg-[#FFF9EB] rounded-2xl p-4 border border-[#09226C]/10 space-y-1.5 text-sm">
            <p><strong>Order Number:</strong> {orderResult.order_number}</p>
            {Number(orderResult.cod_fee || 0) > 0 && (
              <p className="text-xs text-[#09226C]/75">
                Includes Cash on Delivery fee: <strong>{formatINR(orderResult.cod_fee)}</strong>
              </p>
            )}
            <p><strong>Total Payable:</strong> {formatINR(orderResult.total_amount)}</p>
            <p>
              <strong>Status:</strong>{' '}
              <span className="uppercase font-bold">{orderResult.order_status}</span>
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              to={`/track-order?order=${orderResult.order_number}`}
              className="px-6 py-3 rounded-full bg-[#09226C] text-white font-bold text-sm"
            >
              Track Order
            </Link>
            <Link
              to="/shop"
              className="px-6 py-3 rounded-full bg-[#FEB50D] text-[#09226C] font-bold text-sm"
            >
              Continue Shopping
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-[#09226C]">Your bag is empty</h1>
        <Link to="/shop" className="inline-block px-6 py-3 rounded-full bg-[#FEB50D] text-[#09226C] font-bold text-sm">
          Shop MOWS Styles
        </Link>
      </div>
    );
  }

  // Everyone can browse products & build their bag freely, but login/OTP registration is required for Checkout & real payments.
  if (!user) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-14 grid md:grid-cols-12 gap-6 items-start">
        <div className="md:col-span-7">
          <AuthOtpCard
            heading="Sign In to Checkout"
            subtitle="Please log in or verify your Email OTP as a new customer before placing orders and making payments. Your cart stays safely saved."
          />
        </div>
        <div className="md:col-span-5 bg-white rounded-3xl border border-[#09226C]/12 p-5 sm:p-6 space-y-4 shadow-xs">
          <h3 className="font-display text-2xl text-[#09226C]">Your Bag ({cartCount})</h3>
          <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
            {cart.map((item) => (
              <div key={item.variant_id} className="flex items-center gap-2.5 text-xs">
                <img
                  src={item.image || '/assets/products/mini-rebels-tee.jpg'}
                  alt={item.name}
                  className="w-11 h-11 rounded-xl bg-[#FFF9EB] object-contain p-1 shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-[#09226C] truncate">{item.name}</p>
                  <p className="text-[#09226C]/65">{item.color_name} · {item.size} × {item.quantity}</p>
                </div>
                <span className="font-bold text-[#09226C]">{formatINR(item.price * item.quantity)}</span>
              </div>
            ))}
          </div>
          <div className="border-t border-[#09226C]/10 pt-3 flex justify-between font-extrabold text-sm text-[#09226C]">
            <span>Bag Subtotal</span>
            <span>{formatINR(cartSubtotal)}</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 py-6 sm:py-10 space-y-4">
      {/* Compact Sticky-Style Express Checkout Header Bar */}
      <div className="bg-white rounded-3xl border border-[#09226C]/12 shadow-xs overflow-hidden">
        <button
          type="button"
          onClick={() => setSummaryOpen((prev) => !prev)}
          className="w-full px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3 hover:bg-[#FFFDF8] cursor-pointer text-left"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Lock className="w-4 h-4 text-[#FEB50D] shrink-0" />
            <span className="font-display text-xl sm:text-2xl text-[#09226C] truncate">
              MOWS EXPRESS CHECKOUT
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {totalMrpSaved > 0 && (
              <span className="hidden sm:inline-block px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-extrabold">
                ₹{Math.round(totalMrpSaved)} saved so far
              </span>
            )}
            <div className="text-right leading-tight">
              <span className="block text-[11px] text-[#09226C]/60 font-semibold">
                {cartCount} {cartCount === 1 ? 'item' : 'items'}
              </span>
              <span className="font-extrabold text-sm sm:text-base text-[#09226C]">
                {formatINR(finalTotal)}
              </span>
            </div>
            <ChevronDown
              className={`w-4 h-4 text-[#09226C] transition-transform ${summaryOpen ? 'rotate-180' : ''}`}
            />
          </div>
        </button>

        {summaryOpen && (
          <div className="border-t border-[#09226C]/10 px-4 sm:px-6 py-4 bg-[#FFFDF8] space-y-3">
            {cart.map((item) => (
              <div key={item.variant_id} className="flex items-center gap-3 text-xs sm:text-sm">
                <img
                  src={item.image || '/assets/products/mini-rebels-tee.jpg'}
                  alt={item.name}
                  className="w-12 h-12 rounded-xl bg-white border border-[#09226C]/10 object-contain p-1 shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-[#09226C] truncate">{item.name}</p>
                  <p className="text-[11px] text-[#09226C]/65">
                    {item.color_name} · {item.size} × {item.quantity}
                  </p>
                </div>
                <span className="font-bold text-[#09226C]">{formatINR(item.price * item.quantity)}</span>
              </div>
            ))}
            <div className="border-t border-[#09226C]/10 pt-2.5 space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="text-[#09226C]/70">Subtotal</span>
                <span>{formatINR(cartSubtotal)}</span>
              </div>
              {couponDiscount > 0 && (
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>Coupon ({appliedCoupon.code})</span>
                  <span>-{formatINR(couponDiscount)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-[#09226C]/70">Delivery</span>
                <span className={shipping === 0 ? 'text-emerald-700 font-bold' : ''}>
                  {shipping === 0 ? 'FREE' : formatINR(shipping)}
                </span>
              </div>
              {codFee > 0 && (
                <div className="flex justify-between text-red-600 font-semibold">
                  <span>COD Convenience Fee</span>
                  <span>+{formatINR(codFee)}</span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <form onSubmit={handleCheckoutAction} className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Main Checkout Stack */}
        <div className="lg:col-span-7 min-w-0 w-full space-y-4">
          {/* 1. Deliver To / Tap To Edit Address + ETA */}
          <div className="bg-white rounded-3xl border border-[#09226C]/12 p-4 sm:p-5 space-y-3 shadow-xs">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <MapPin className="w-5 h-5 text-[#FEB50D] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  {hasSavedAddress && !editingAddress ? (
                    <>
                      <p className="font-bold text-sm text-[#09226C]">
                        Deliver To {form.customer_name}
                      </p>
                      <p className="text-xs text-[#09226C]/75 line-clamp-2 mt-0.5">
                        {form.shipping_address}, {form.city}, {form.state} - {form.pincode}
                      </p>
                      <p className="text-[11px] text-[#09226C]/60 mt-0.5">
                        +91 {form.customer_phone.replace(/^\+?91/, '')} · {form.customer_email}
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="font-bold text-sm text-[#09226C]">Delivery Details</p>
                      <p className="text-[11px] text-[#09226C]/65">Enter where we should deliver your parcel</p>
                    </>
                  )}
                </div>
              </div>

              {hasSavedAddress && (
                <button
                  type="button"
                  onClick={() => setEditingAddress((prev) => !prev)}
                  className="px-3 py-1 rounded-xl border border-[#09226C]/25 bg-[#FFF9EB] text-xs font-bold text-[#09226C] shrink-0 cursor-pointer"
                >
                  {editingAddress ? 'Done' : 'Change'}
                </button>
              )}
            </div>

            {editingAddress && (
              <div className="pt-2 border-t border-[#09226C]/10 space-y-3">
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold mb-1">Full Name *</label>
                    <input
                      required
                      value={form.customer_name}
                      onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
                      placeholder="Parent / Receiver Name"
                      className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">10-Digit Phone *</label>
                    <input
                      required
                      type="tel"
                      value={form.customer_phone}
                      onChange={(e) => setForm({ ...form, customer_phone: e.target.value })}
                      placeholder="9876543210"
                      className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Email Address *</label>
                  <input
                    required
                    type="email"
                    value={form.customer_email}
                    onChange={(e) => setForm({ ...form, customer_email: e.target.value })}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Street Address / House / Landmark *</label>
                  <textarea
                    required
                    rows={2}
                    value={form.shipping_address}
                    onChange={(e) => setForm({ ...form, shipping_address: e.target.value })}
                    className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-sm"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    required
                    placeholder="City *"
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    className="w-full min-w-0 rounded-xl border border-[#09226C]/20 px-3 py-2 text-sm"
                  />
                  <input
                    required
                    placeholder="State *"
                    value={form.state}
                    onChange={(e) => setForm({ ...form, state: e.target.value })}
                    className="w-full min-w-0 rounded-xl border border-[#09226C]/20 px-3 py-2 text-sm"
                  />
                  <input
                    required
                    maxLength={6}
                    placeholder="PIN Code *"
                    value={form.pincode}
                    onChange={(e) => setForm({ ...form, pincode: e.target.value })}
                    className="w-full min-w-0 rounded-xl border border-[#09226C]/20 px-3 py-2 text-sm"
                  />
                </div>
              </div>
            )}

            {/* Shipping ETA bar */}
            <div className="rounded-2xl bg-[#FFF9EB] border border-[#09226C]/10 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-[#09226C]">
                <Truck className="w-4 h-4 text-[#FEB50D] shrink-0" />
                <div>
                  <span className="font-bold">
                    {shipping === 0 ? 'Free Shipping' : `Standard Delivery (${formatINR(shipping)})`}
                  </span>
                  <span className="block text-[11px] text-emerald-700 font-semibold">
                    Get it by {estimatedDeliveryDate}
                  </span>
                </div>
              </div>
              {shipping === 0 && (
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold">
                  Free
                </span>
              )}
            </div>
          </div>

          {/* 2. Offers & Rewards (Coupon + View Available Coupons) */}
          <div className="bg-white rounded-3xl border border-[#09226C]/12 p-4 sm:p-5 space-y-3 shadow-xs">
            <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#09226C]/60">
              Offers &amp; Rewards
            </p>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <BadgePercent className="w-4 h-4 text-[#09226C]/50 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="Enter coupon code"
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#09226C]/20 text-xs uppercase bg-[#FFFDF8]"
                />
              </div>
              <button
                type="button"
                onClick={() => handleApplyCoupon()}
                className="px-4 py-2 rounded-xl bg-[#09226C] text-white text-xs font-bold cursor-pointer"
              >
                Apply
              </button>
            </div>
            {couponError && <p className="text-xs text-red-600 font-medium">{couponError}</p>}
            {appliedCoupon && (
              <div className="flex items-center justify-between text-xs text-emerald-700 font-bold bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">
                <span>Coupon {appliedCoupon.code} applied (-{formatINR(appliedCoupon.discount_amount)})</span>
                <button
                  type="button"
                  onClick={() => setAppliedCoupon(null)}
                  className="underline cursor-pointer"
                >
                  Remove
                </button>
              </div>
            )}

            {activeCoupons.length > 0 && (
              <div className="border-t border-[#09226C]/10 pt-2.5">
                <button
                  type="button"
                  onClick={() => setCouponsOpen((p) => !p)}
                  className="w-full flex items-center justify-between text-xs font-bold text-[#09226C] cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5 text-[#FEB50D]" />
                    {activeCoupons.length} coupon{activeCoupons.length > 1 ? 's' : ''} available
                  </span>
                  <span className="underline">{couponsOpen ? 'Hide' : 'View All'}</span>
                </button>

                {couponsOpen && (
                  <div className="mt-2.5 space-y-2">
                    {activeCoupons.map((c) => (
                      <div
                        key={c.code}
                        className="flex items-center justify-between gap-2 rounded-xl bg-[#FFF9EB] border border-[#09226C]/10 px-3 py-2 text-xs"
                      >
                        <div>
                          <span className="font-mono font-extrabold text-[#09226C]">{c.code}</span>
                          <span className="block text-[11px] text-[#09226C]/70">
                            {c.discount_type === 'percent' ? `${c.discount_value}% OFF` : `₹${c.discount_value} OFF`}
                            {Number(c.min_order_amount) > 0 ? ` · Min order ₹${c.min_order_amount}` : ''}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleApplyCoupon(c.code)}
                          className="px-3 py-1 rounded-full bg-[#FEB50D] text-[#09226C] text-[11px] font-bold cursor-pointer"
                        >
                          Apply
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 3. Frequently Bought Together Upsell Strip */}
          {upsellProducts.length > 0 && (
            <div className="bg-white rounded-3xl border border-[#09226C]/12 p-4 sm:p-5 space-y-3 shadow-xs overflow-hidden max-w-full">
              <p className="font-bold text-sm text-[#09226C]">Frequently Bought Together</p>
              <div className="flex gap-3 overflow-x-auto pb-1 max-w-full">
                {upsellProducts.map((p) => {
                  const pct =
                    p.compare_at_price && p.compare_at_price > p.price
                      ? Math.round(((p.compare_at_price - p.price) / p.compare_at_price) * 100)
                      : 0;
                  return (
                    <div
                      key={p.id}
                      className="min-w-[235px] max-w-[245px] shrink-0 rounded-2xl border border-[#09226C]/12 p-2.5 flex items-center gap-2.5 bg-[#FFFDF8]"
                    >
                      <img
                        src={p.primary_image || '/assets/products/mini-rebels-tee.jpg'}
                        alt={p.name}
                        className="w-16 h-16 rounded-xl object-cover object-top border border-[#09226C]/10 shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-[#09226C] truncate">{p.name}</p>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          {pct > 0 && (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-bold">
                              {pct}% off
                            </span>
                          )}
                          <span className="text-xs font-extrabold text-[#09226C]">{formatINR(p.price)}</span>
                          {p.compare_at_price > p.price && (
                            <span className="text-[10px] text-[#09226C]/45 line-through">
                              {formatINR(p.compare_at_price)}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleQuickAddUpsell(p)}
                          className="mt-1.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#09226C]/25 bg-white text-[11px] font-bold text-[#09226C] hover:bg-[#FEB50D] cursor-pointer"
                        >
                          <Plus className="w-3 h-3" /> Add to Cart
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right: Payment Options & Final CTA Column (Matching Screenshot 2 & 3) */}
        <div className="lg:col-span-5 min-w-0 w-full space-y-4">
          <div className="bg-white rounded-3xl border border-[#09226C]/12 p-4 sm:p-5 space-y-3.5 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#09226C]/60">
                Payment Options
              </p>
              {saveOnPrepaidVsCod > 0 && (
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold">
                  Save {formatINR(saveOnPrepaidVsCod)} on Prepaid
                </span>
              )}
            </div>

            {/* UPI Express Box */}
            <div
              onClick={() => setSelectedChannel('upi')}
              className={`rounded-2xl border-2 p-3.5 space-y-3 cursor-pointer transition ${
                selectedChannel === 'upi'
                  ? 'border-[#09226C] bg-[#FFFDF8]'
                  : 'border-[#09226C]/12 bg-white hover:border-[#09226C]/35'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-bold text-sm text-[#09226C]">
                  <Smartphone className="w-4 h-4 text-[#FEB50D]" />
                  <span>UPI (GPay, PhonePe, Paytm, BHIM)</span>
                </div>
                <span className="font-extrabold text-sm text-[#09226C]">{formatINR(prepaidTotal)}</span>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                {UPI_APPS.map((app) => (
                  <button
                    key={app.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedChannel('upi');
                      setSelectedUpiApp(app.id);
                    }}
                    style={{ backgroundColor: app.bg }}
                    className={`rounded-xl p-1.5 text-center border transition cursor-pointer ${
                      selectedChannel === 'upi' && selectedUpiApp === app.id
                        ? 'border-[#09226C] ring-1 ring-[#09226C]'
                        : 'border-transparent hover:border-[#09226C]/30'
                    }`}
                  >
                    <span className="block text-[8px] font-bold text-emerald-700 truncate">{app.tag}</span>
                    <span
                      style={{ color: app.badge }}
                      className="block text-[10px] font-extrabold leading-tight mt-1 truncate"
                    >
                      {app.label}
                    </span>
                  </button>
                ))}
              </div>

              <input
                type="text"
                value={upiId}
                onFocus={() => setSelectedChannel('upi')}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="Or pay via UPI ID (e.g. name@okaxis)"
                className="w-full rounded-xl border border-[#09226C]/20 px-3 py-2 text-xs bg-white"
              />
            </div>

            {/* Cards, Wallets, Netbanking */}
            {[
              {
                id: 'card',
                icon: CreditCard,
                title: 'Debit / Credit Cards',
                sub: 'Visa, Mastercard, RuPay',
              },
              {
                id: 'wallet',
                icon: Wallet,
                title: 'Wallets',
                sub: 'PhonePe, Amazon Pay, Mobikwik, Airtel Money',
              },
              {
                id: 'netbanking',
                icon: Building2,
                title: 'Netbanking',
                sub: 'SBI, HDFC, ICICI, Axis, Kotak, IndusInd',
              },
            ].map(({ id, icon: Icon, title, sub }) => (
              <button
                key={id}
                type="button"
                onClick={() => setSelectedChannel(id)}
                className={`w-full rounded-2xl p-3.5 text-left flex items-center justify-between gap-2 transition cursor-pointer ${
                  selectedChannel === id
                    ? 'bg-[#09226C] text-white shadow-sm'
                    : 'bg-[#09226C]/90 text-white/95 hover:bg-[#09226C]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Icon className="w-4 h-4 text-[#FEB50D] shrink-0" />
                  <div className="min-w-0">
                    <p className="font-bold text-xs sm:text-sm truncate">{title}</p>
                    <p className="text-[10px] text-white/75 truncate">{sub}</p>
                  </div>
                </div>
                <span className="font-extrabold text-xs sm:text-sm shrink-0 inline-flex items-center gap-0.5">
                  {formatINR(prepaidTotal)} <ChevronRight className="w-4 h-4" />
                </span>
              </button>
            ))}

            {/* Cash on Delivery with ₹100 Extra COD Fee Banner (Exact Screenshot #2) */}
            <div className="pt-1">
              {codFeeAmount > 0 && (
                <div className="w-fit mx-auto -mb-2 relative z-10 px-2.5 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-extrabold shadow-xs">
                  ₹{codFeeAmount} COD fee added
                </div>
              )}
              <button
                type="button"
                onClick={() => setSelectedChannel('cod')}
                className={`w-full rounded-2xl p-3.5 pt-4 text-left flex items-center justify-between gap-2 transition cursor-pointer border-2 ${
                  isCodSelected
                    ? 'bg-[#111827] text-white border-[#FEB50D] shadow-md'
                    : 'bg-[#182235] text-white/95 border-transparent hover:border-[#09226C]'
                }`}
              >
                <div className="min-w-0">
                  <p className="font-bold text-xs sm:text-sm">Cash on Delivery</p>
                  <p className="text-[10px] text-white/75 mt-0.5 leading-snug">
                    {codFeeAmount > 0
                      ? codNoticeText
                      : 'Pay at your doorstep across India'}
                  </p>
                </div>
                <span className="font-extrabold text-sm shrink-0 inline-flex items-center gap-0.5 text-[#FEB50D]">
                  {formatINR(codTotal)} <ChevronRight className="w-4 h-4" />
                </span>
              </button>
              {codFeeAmount > 0 && (
                <p className="text-[11px] text-center text-[#09226C]/70 mt-1.5">
                  ⓘ {codNoticeText}
                </p>
              )}
            </div>

            {paymentConfig?.is_local && (
              <label className="flex items-center gap-2 rounded-xl border border-[#09226C]/15 bg-[#FFF9EB] px-3 py-2 text-xs cursor-pointer">
                <input
                  type="radio"
                  name="checkout_channel"
                  checked={selectedChannel === 'test'}
                  onChange={() => setSelectedChannel('test')}
                  className="accent-[#09226C]"
                />
                <span className="font-semibold text-[#09226C]">
                  Staging Test Checkout (Local Dev Verification)
                </span>
              </label>
            )}

            {error && (
              <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-full bg-[#FEB50D] text-[#09226C] font-extrabold text-sm hover:brightness-95 shadow-md cursor-pointer disabled:opacity-60"
            >
              {submitting
                ? 'Processing...'
                : isCodSelected
                ? `Continue with COD (${formatINR(codTotal)})`
                : `Pay ${formatINR(finalTotal)} Securely →`}
            </button>

            {/* PCI-DSS / Trust Badges */}
            <div className="pt-2 border-t border-[#09226C]/10 flex flex-wrap items-center justify-center gap-4 text-[10px] font-bold text-[#09226C]/60">
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-[#09226C]" /> PCI DSS Certified
              </span>
              <span className="inline-flex items-center gap-1">
                <Lock className="w-3.5 h-3.5 text-[#09226C]" /> 100% Secured Payments
              </span>
              <span>Verified Merchant</span>
            </div>
          </div>
        </div>
      </form>

      {/* COD Confirmation & "Pay via UPI & Save ₹100" Popup (Exact Screenshot #1 Conversion Nudge) */}
      {codNudgeOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-6 space-y-4 shadow-2xl border border-[#09226C]/15 relative">
            <button
              type="button"
              onClick={() => setCodNudgeOpen(false)}
              aria-label="Close COD confirmation"
              className="absolute top-4 right-4 p-1.5 rounded-full hover:bg-[#FFF9EB] text-[#09226C] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="space-y-1 pr-8">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-bold text-lg text-[#09226C]">
                  Pay by UPI, save {formatINR(saveOnPrepaidVsCod)}
                </h3>
                <span className="px-2 py-0.5 rounded bg-[#FFF4D6] text-[#09226C] text-xs font-extrabold">
                  {formatINR(codTotal)}
                </span>
              </div>
              <p className="text-xs font-semibold text-red-600">
                {codNoticeText}
              </p>
            </div>

            <p className="text-sm text-[#09226C]/85">
              Save {formatINR(codFeeAmount)} COD fee
              {upiDiscountAmount > 0 ? ` + ₹${upiDiscountAmount} off on UPI` : ''} when you prepay via UPI / Cards.
            </p>

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  setCodNudgeOpen(false);
                  submitOrder('cod', 'cod');
                }}
                className="w-full py-3 rounded-xl border-2 border-[#09226C]/30 bg-white text-[#09226C] font-bold text-sm hover:bg-[#FFF9EB] cursor-pointer"
              >
                Continue with COD ({formatINR(codTotal)})
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  setSelectedChannel('upi');
                  setCodNudgeOpen(false);
                  if (paymentConfig?.razorpay_enabled) {
                    submitOrder('razorpay', 'upi');
                  }
                }}
                className="w-full py-3.5 rounded-xl bg-[#09226C] text-white font-bold text-sm hover:bg-[#09226C]/90 shadow-md cursor-pointer"
              >
                Pay via UPI &amp; save {formatINR(saveOnPrepaidVsCod)} ({formatINR(prepaidTotal)})
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
