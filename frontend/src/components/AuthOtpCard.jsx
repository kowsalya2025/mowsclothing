import { useState } from 'react';
import { CheckCircle2, Lock, Mail, ShieldCheck } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useStore } from '../context/StoreContext';

/**
 * Reusable Sign In + Email OTP Verified Registration card used by AccountPage
 * and CheckoutPage (login gate before placing orders or real payments).
 */
export default function AuthOtpCard({
  heading = 'Account Access',
  subtitle = '',
  defaultMode = 'login',
  onSuccess,
}) {
  const { loginUser } = useStore();
  const [mode, setMode] = useState(defaultMode);
  const [step, setStep] = useState('details'); // 'details' | 'otp'
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    otp: '',
  });
  const [info, setInfo] = useState('');
  const [devOtp, setDevOtp] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setStep('details');
    setError('');
    setInfo('');
    setDevOtp('');
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: form.email.trim(),
          password: form.password,
        }),
      });
      loginUser(res.token, res.user);
      onSuccess?.(res.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async (e) => {
    e?.preventDefault();
    setError('');
    setInfo('');
    setDevOtp('');
    setLoading(true);
    try {
      const res = await apiRequest('/auth/send-otp', {
        method: 'POST',
        body: JSON.stringify({
          name: form.name.trim(),
          email: form.email.trim(),
          phone: form.phone.trim(),
          password: form.password,
        }),
      });
      setStep('otp');
      setInfo(res.message || `6-digit OTP sent to ${form.email.trim()}`);
      if (res.dev_otp) setDevOtp(res.dev_otp);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest('/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({
          name: form.name.trim(),
          email: form.email.trim(),
          phone: form.phone.trim(),
          password: form.password,
          otp: form.otp.trim(),
        }),
      });
      loginUser(res.token, res.user);
      onSuccess?.(res.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-3xl border border-[#09226C]/12 p-6 sm:p-8 space-y-5 shadow-xs">
      {(heading || subtitle) && (
        <div className="space-y-1">
          <h2 className="font-display text-2xl sm:text-3xl text-[#09226C] flex items-center gap-2">
            <Lock className="w-5 h-5 text-[#FEB50D] shrink-0" />
            <span>{heading}</span>
          </h2>
          {subtitle && <p className="text-xs sm:text-sm text-[#09226C]/70">{subtitle}</p>}
        </div>
      )}

      <div className="flex gap-2 bg-[#FFF9EB] p-1 rounded-full">
        <button
          type="button"
          onClick={() => switchMode('login')}
          className={`flex-1 py-2 rounded-full text-xs font-bold cursor-pointer transition ${
            mode === 'login' ? 'bg-[#09226C] text-white' : 'text-[#09226C]'
          }`}
        >
          Sign In
        </button>
        <button
          type="button"
          onClick={() => switchMode('register')}
          className={`flex-1 py-2 rounded-full text-xs font-bold cursor-pointer transition ${
            mode === 'register' ? 'bg-[#09226C] text-white' : 'text-[#09226C]'
          }`}
        >
          New User · Email OTP
        </button>
      </div>

      {mode === 'login' ? (
        <form onSubmit={handleLogin} className="space-y-3.5">
          <div>
            <label className="block text-xs font-bold mb-1">Email Address *</label>
            <input
              required
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-[#09226C]/20 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Password *</label>
            <input
              required
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="Your password"
              className="w-full rounded-xl border border-[#09226C]/20 px-3.5 py-2.5 text-sm"
            />
          </div>
          {error && <p className="text-xs text-red-600 font-medium">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-full bg-[#FEB50D] text-[#09226C] font-bold text-sm hover:brightness-95 cursor-pointer disabled:opacity-60"
          >
            {loading ? 'Signing in...' : 'Sign In & Continue'}
          </button>
        </form>
      ) : step === 'details' ? (
        <form onSubmit={handleSendOtp} className="space-y-3.5">
          <div>
            <label className="block text-xs font-bold mb-1">Full Name *</label>
            <input
              required
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Parent / Buyer Full Name"
              className="w-full rounded-xl border border-[#09226C]/20 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Mobile Number</label>
            <input
              type="tel"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="10-digit mobile number"
              className="w-full rounded-xl border border-[#09226C]/20 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Email ID (for OTP Verification) *</label>
            <input
              required
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-[#09226C]/20 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Create Password (min 6 chars) *</label>
            <input
              required
              minLength={6}
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="Choose a password"
              className="w-full rounded-xl border border-[#09226C]/20 px-3.5 py-2.5 text-sm"
            />
          </div>
          {error && <p className="text-xs text-red-600 font-medium">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-full bg-[#09226C] text-white font-bold text-sm hover:bg-[#09226C]/90 cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-2"
          >
            <Mail className="w-4 h-4 text-[#FEB50D]" />
            <span>{loading ? 'Sending OTP...' : 'Send Verification OTP to Email'}</span>
          </button>
        </form>
      ) : (
        <form onSubmit={handleVerifyOtp} className="space-y-3.5">
          <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 space-y-1">
            <p className="font-bold flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{info}</span>
            </p>
            {devOtp && (
              <p className="text-[11px] font-mono bg-white px-2.5 py-1 rounded-lg border border-emerald-200 text-[#09226C]">
                Local Staging Preview OTP (configure SMTP in .env for email): <strong>{devOtp}</strong>
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">Enter 6-Digit Email OTP *</label>
            <input
              required
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={form.otp}
              onChange={(e) => setForm({ ...form, otp: e.target.value.replace(/\D/g, '').slice(0, 6) })}
              placeholder="123456"
              className="w-full rounded-xl border-2 border-[#09226C]/25 px-4 py-2.5 text-center text-lg font-mono font-bold tracking-[0.4em] text-[#09226C]"
            />
          </div>

          {error && <p className="text-xs text-red-600 font-medium">{error}</p>}

          <button
            type="submit"
            disabled={loading || form.otp.length !== 6}
            className="w-full py-3 rounded-full bg-[#FEB50D] text-[#09226C] font-extrabold text-sm hover:brightness-95 cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{loading ? 'Verifying OTP...' : 'Verify OTP & Complete Registration'}</span>
          </button>

          <div className="flex items-center justify-between text-xs font-bold text-[#09226C]">
            <button type="button" onClick={handleSendOtp} disabled={loading} className="underline cursor-pointer">
              Resend OTP
            </button>
            <button type="button" onClick={() => setStep('details')} className="underline cursor-pointer">
              Edit Email / Details
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
