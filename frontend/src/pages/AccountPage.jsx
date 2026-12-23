import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { LogOut, Package, User } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiRequest, formatINR } from '../lib/api';
import AuthOtpCard from '../components/AuthOtpCard';

export default function AccountPage() {
  const { user, loginUser, logoutUser } = useStore();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [orders, setOrders] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) {
      apiRequest('/auth/me')
        .then((res) => setOrders(res.orders || []))
        .catch(() => {});
    }
  }, [user]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/auth/login' : '/auth/register';
      const res = await apiRequest(endpoint, {
        method: 'POST',
        body: JSON.stringify(form),
      });
      loginUser(res.token, res.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (user) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-8">
        <div className="bg-white rounded-3xl border border-[#09226C]/10 p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#FFF4D6] flex items-center justify-center">
              <User className="w-6 h-6 text-[#09226C]" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-bold text-[#09226C]">Hi, {user.name}</h1>
              <p className="text-xs text-[#09226C]/70">{user.email}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {user.role === 'admin' && (
              <Link
                to="/admin"
                className="px-5 py-2.5 rounded-full bg-[#FEB50D] text-[#09226C] font-bold text-xs"
              >
                Open Store Admin →
              </Link>
            )}
            <button
              type="button"
              onClick={logoutUser}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#09226C]/20 text-xs font-bold hover:bg-[#09226C]/5"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign Out
            </button>
          </div>
        </div>

        <div className="bg-white rounded-3xl border border-[#09226C]/10 p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-2">
            <Package className="w-5 h-5 text-[#FEB50D]" />
            <h2 className="font-display text-xl font-bold text-[#09226C]">Your Orders</h2>
          </div>

          {orders.length === 0 ? (
            <p className="text-sm text-[#09226C]/70">No orders placed yet. Explore our latest collections!</p>
          ) : (
            <div className="space-y-4">
              {orders.map((order) => (
                <div key={order.id} className="rounded-2xl border border-[#09226C]/10 p-4 space-y-2">
                  <div className="flex flex-wrap justify-between items-center gap-2">
                    <span className="font-bold text-sm text-[#09226C]">{order.order_number}</span>
                    <div className="flex items-center gap-2">
                      <span className="px-3 py-0.5 rounded-full bg-[#FFF4D6] text-xs font-bold uppercase">
                        {order.order_status}
                      </span>
                      <span className="font-bold text-sm">{formatINR(order.total_amount)}</span>
                    </div>
                  </div>
                  <div className="text-xs text-[#09226C]/70 space-y-1.5">
                    {order.items?.map((i) => (
                      <div key={i.id} className="flex flex-wrap items-center justify-between gap-2">
                        <span>
                          {i.product_name} ({i.color_name}, {i.size}) × {i.quantity}
                        </span>
                        {order.order_status === 'delivered' && i.product_slug && (
                          <Link
                            to={`/product/${i.product_slug}#reviews`}
                            className="px-2.5 py-0.5 rounded-full bg-[#FEB50D] text-[#09226C] font-bold text-[11px] hover:brightness-95"
                          >
                            ★ Write Review
                          </Link>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <AuthOtpCard
        heading="My MOWS Account"
        subtitle="Sign in or verify your email with a 6-digit OTP to create your account."
      />
    </div>
  );
}
