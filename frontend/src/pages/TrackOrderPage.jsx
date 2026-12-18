import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PackageSearch } from 'lucide-react';
import { apiRequest, formatINR } from '../lib/api';

export default function TrackOrderPage() {
  const [searchParams] = useSearchParams();
  const [orderNumber, setOrderNumber] = useState(searchParams.get('order') || '');
  const [contact, setContact] = useState('');
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleTrack = async (e) => {
    e.preventDefault();
    setError('');
    setOrder(null);
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        order_number: orderNumber.trim(),
        contact: contact.trim(),
      });
      const res = await apiRequest(`/orders/track?${qs.toString()}`);
      setOrder(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-8">
      <div className="text-center space-y-2">
        <div className="w-12 h-12 rounded-2xl bg-[#FEB50D] text-[#09226C] mx-auto flex items-center justify-center">
          <PackageSearch className="w-6 h-6" />
        </div>
        <h1 className="font-display text-3xl font-bold text-[#09226C]">TRACK YOUR ORDER</h1>
        <p className="text-sm text-[#09226C]/75">
          Enter your MOWS Order Number and the email or phone number used at checkout.
        </p>
      </div>

      <form
        onSubmit={handleTrack}
        className="bg-white rounded-3xl border border-[#09226C]/10 p-6 sm:p-8 space-y-4 shadow-xs"
      >
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold mb-1">Order Number *</label>
            <input
              required
              type="text"
              placeholder="e.g. MOWS-2026-A1B2C3"
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              className="w-full rounded-xl border border-[#09226C]/20 px-3.5 py-2.5 text-sm uppercase"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Email or Phone *</label>
            <input
              required
              type="text"
              placeholder="Email or 10-digit phone"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              className="w-full rounded-xl border border-[#09226C]/20 px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="px-7 py-3 rounded-full bg-[#09226C] text-white font-bold text-sm hover:bg-[#09226C]/90 cursor-pointer"
        >
          {loading ? 'Checking...' : 'Track Order'}
        </button>
      </form>

      {order && (
        <div className="bg-white rounded-3xl border border-[#09226C]/10 p-6 sm:p-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#09226C]/10 pb-4">
            <div>
              <p className="text-xs text-[#09226C]/60">Order Number</p>
              <h2 className="font-display text-xl font-bold text-[#09226C]">{order.order_number}</h2>
            </div>
            <span className="px-4 py-1.5 rounded-full bg-[#FEB50D] text-[#09226C] text-xs font-bold uppercase">
              {order.order_status}
            </span>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-xs text-[#09226C]/60">Delivering To</p>
              <p className="font-semibold">{order.customer_name}</p>
              <p className="text-xs text-[#09226C]/75">
                {order.city}, {order.state} - {order.pincode}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#09226C]/60">Courier & Tracking</p>
              <p className="font-semibold">{order.courier_name || 'Pending dispatch'}</p>
              <p className="text-xs text-[#09226C]/75">{order.tracking_number || 'Tracking ID will appear once shipped'}</p>
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-[#09226C]/10">
            {order.items?.map((item) => (
              <div key={item.id} className="flex justify-between text-sm">
                <span>
                  {item.product_name} ({item.color_name}, {item.size}) × {item.quantity}
                </span>
                <span className="font-bold">{formatINR(item.line_total)}</span>
              </div>
            ))}
            <div className="flex justify-between text-base font-bold pt-2 border-t border-[#09226C]/10">
              <span>Total Paid / Payable</span>
              <span>{formatINR(order.total_amount)}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
