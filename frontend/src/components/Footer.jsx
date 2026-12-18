import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Facebook, Instagram, Mail, Phone, Youtube } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useStore } from '../context/StoreContext';
import MowsLogo from './MowsLogo';
import { MowsBrushStroke, MowsYellowCrown } from './MowsMotionElements';
import { buildWhatsAppUrl, WhatsAppIcon } from './WhatsAppIcon';

export default function Footer() {
  const { settings } = useStore();
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState({ type: '', text: '' });
  const [submitting, setSubmitting] = useState(false);

  const handleSubscribe = async (e) => {
    e.preventDefault();
    setStatus({ type: '', text: '' });
    if (!email.trim() || !email.includes('@')) {
      setStatus({ type: 'error', text: 'Please enter a valid email address.' });
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiRequest('/newsletter', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), consent: true }),
      });
      setStatus({ type: 'success', text: res.message || 'Subscribed to MOWS Style Club!' });
      setEmail('');
    } catch (err) {
      setStatus({ type: 'error', text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const currentYear = new Date().getFullYear();

  return (
    <footer
      className="mt-14 bg-[#09226C] text-white relative z-10 overflow-hidden"
      style={
        settings.theme_footer_bg
          ? {
              backgroundImage: `linear-gradient(rgba(9, 34, 108, 0.88), rgba(9, 34, 108, 0.94)), url(${settings.theme_footer_bg})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }
          : undefined
      }
    >
      {/* Dry-Brush Transition Edge between Cream Body and Navy Footer */}
      <div className="w-full overflow-hidden bg-[#FFF9EB] leading-none" aria-hidden="true">
        <svg viewBox="0 0 1440 44" preserveAspectRatio="none" className="w-full h-7 sm:h-10 block">
          <path
            d="M0 24 Q240 4 480 22 T960 18 T1440 12 L1440 44 L0 44 Z"
            fill="#FEB50D"
          />
          <path
            d="M0 32 Q310 12 640 28 T1220 20 L1440 26 L1440 44 L0 44 Z"
            fill="#09226C"
          />
        </svg>
      </div>

      {/* Section 10: Newsletter Subscription — Clean Flat Royal Navy Band */}
      <section className="py-8 px-4 sm:px-6 border-b border-[#FEB50D]/35">
        <div className="max-w-7xl mx-auto flex flex-col lg:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-4 text-center sm:text-left flex-col sm:flex-row">
            <div className="w-11 h-11 rounded-xl border border-[#FEB50D]/60 flex items-center justify-center shrink-0">
              <Mail className="w-5 h-5 text-[#FEB50D]" />
            </div>
            <div>
              <h2 className="font-display text-2xl sm:text-3xl tracking-wide text-white">
                JOIN THE MOWS STYLE CLUB
              </h2>
              <p className="text-xs sm:text-sm text-white/80 mt-0.5">
                Be the first to discover new collections and special offers.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-5 w-full max-w-xl">
            <form onSubmit={handleSubscribe} className="flex-1">
              <div className="flex items-center bg-white rounded-full p-1 shadow-sm">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email address"
                  aria-label="Email address"
                  className="flex-1 min-w-0 px-4 py-2 text-sm text-[#09226C] placeholder:text-[#09226C]/50 bg-transparent focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2 rounded-full bg-[#FEB50D] text-[#09226C] font-bold text-xs tracking-wide hover:brightness-95 mows-btn-bounce cursor-pointer disabled:opacity-60 shrink-0"
                >
                  {submitting ? 'JOINING...' : 'SUBSCRIBE'}
                </button>
              </div>
              {status.text && (
                <p
                  className={`mt-2 text-xs font-medium ${
                    status.type === 'error' ? 'text-red-300' : 'text-[#FEB50D]'
                  }`}
                >
                  {status.text}
                </p>
              )}
            </form>

            {/* 3 Hand-Drawn Golden Yellow Spark Dashes on the Right */}
            <svg
              className="hidden sm:block w-10 h-10 text-[#FEB50D] shrink-0 animate-mows-twinkle"
              viewBox="0 0 40 40"
              fill="none"
              stroke="currentColor"
              strokeWidth="3.5"
              strokeLinecap="round"
            >
              <path d="M12 10 L8 22" />
              <path d="M22 8 L20 20" />
              <path d="M31 15 L25 26" />
            </svg>
          </div>
        </div>
      </section>

      {/* Section 11: Main Footer Columns */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-11 relative">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 items-start lg:items-center">
          {/* Left Logo + Vertical Gold Divider */}
          <div className="lg:col-span-3 lg:border-r lg:border-[#FEB50D]/25 lg:pr-6 flex flex-col items-center sm:items-start gap-3">
            <Link to="/" className="inline-block transition-transform hover:scale-105">
              <MowsLogo variant="light" logoUrl={settings.logo_url} animated className="h-18 sm:h-20" />
            </Link>
            <p className="text-xs text-white/75 leading-relaxed text-center sm:text-left max-w-[230px]">
              Modern Korean-inspired kidswear with playful Indian styling for ages 4–15.
            </p>
            <div className="flex flex-col gap-1.5 text-xs font-nav text-[#FFF9EB]/90">
              {settings.support_email && (
                <a
                  href={`mailto:${settings.support_email}`}
                  className="inline-flex items-center gap-2 hover:text-[#FEB50D] transition-colors"
                >
                  <Mail className="w-3.5 h-3.5 text-[#FEB50D]" />
                  <span>{settings.support_email}</span>
                </a>
              )}
              {settings.support_phone && (
                <a
                  href={`tel:${settings.support_phone.replace(/\s+/g, '')}`}
                  className="inline-flex items-center gap-2 hover:text-[#FEB50D] transition-colors"
                >
                  <Phone className="w-3.5 h-3.5 text-[#FEB50D]" />
                  <span>{settings.support_phone}</span>
                </a>
              )}
            </div>
          </div>

          {/* Center 4 Navigation Columns */}
          <div className="lg:col-span-6 grid grid-cols-2 sm:grid-cols-4 gap-6">
            <div>
              <h3 className="font-display text-2xl text-[#FEB50D] mb-2 tracking-wide">Shop</h3>
              <ul className="space-y-2.5 font-nav text-[14px]">
                {[
                  ['/shop', 'Shop All'],
                  ['/new-arrivals', 'New Arrivals'],
                  ['/best-sellers', settings.show_best_sellers_label === '1' ? 'Best Sellers' : 'Featured Styles'],
                  ['/shop?on_sale=1', 'Sale Offers'],
                ].map(([to, label]) => (
                  <li key={to}>
                    <Link
                      to={to}
                      className="group inline-flex items-center gap-1.5 text-[#FFF9EB]/90 hover:text-[#FEB50D] transition-colors"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-[#FEB50D]/60 group-hover:bg-[#FEB50D] group-hover:scale-125 transition-all" />
                      <span className="group-hover:translate-x-0.5 transition-transform">{label}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="font-display text-2xl text-[#FEB50D] mb-2 tracking-wide">About MOWS</h3>
              <ul className="space-y-2.5 font-nav text-[14px]">
                {[
                  ['/about', 'Our Story'],
                  ['/size-guide', 'Size Guide'],
                  ['/quality', 'Quality Standard'],
                  ['/collections', 'Style Vibes'],
                ].map(([to, label]) => (
                  <li key={to}>
                    <Link
                      to={to}
                      className="group inline-flex items-center gap-1.5 text-[#FFF9EB]/90 hover:text-[#FEB50D] transition-colors"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-[#FEB50D]/60 group-hover:bg-[#FEB50D] group-hover:scale-125 transition-all" />
                      <span className="group-hover:translate-x-0.5 transition-transform">{label}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="font-display text-2xl text-[#FEB50D] mb-2 tracking-wide">Customer Care</h3>
              <ul className="space-y-2.5 font-nav text-[14px]">
                {[
                  ['/contact', 'Contact Us'],
                  ['/track-order', 'Track Order'],
                  ['/policies/shipping', 'Shipping Policy'],
                  ['/policies/returns', 'Returns & Refunds'],
                ].map(([to, label]) => (
                  <li key={to}>
                    <Link
                      to={to}
                      className="group inline-flex items-center gap-1.5 text-[#FFF9EB]/90 hover:text-[#FEB50D] transition-colors"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-[#FEB50D]/60 group-hover:bg-[#FEB50D] group-hover:scale-125 transition-all" />
                      <span className="group-hover:translate-x-0.5 transition-transform">{label}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="font-display text-2xl text-[#FEB50D] mb-3 tracking-wide">Follow Us</h3>
              <div className="flex items-center gap-2.5">
                <a
                  href={settings.instagram_url || '#'}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Instagram"
                  className="w-9 h-9 rounded-xl border border-[#FEB50D]/40 bg-white/5 text-white flex items-center justify-center hover:bg-[#FEB50D] hover:text-[#09226C] hover:-translate-y-0.5 transition-all"
                >
                  <Instagram className="w-4 h-4" />
                </a>
                <a
                  href={settings.youtube_url || '#'}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="YouTube"
                  className="w-9 h-9 rounded-xl border border-[#FEB50D]/40 bg-white/5 text-white flex items-center justify-center hover:bg-[#FEB50D] hover:text-[#09226C] hover:-translate-y-0.5 transition-all"
                >
                  <Youtube className="w-4 h-4" />
                </a>
                <a
                  href={settings.facebook_url || '#'}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Facebook"
                  className="w-9 h-9 rounded-xl border border-[#FEB50D]/40 bg-white/5 text-white flex items-center justify-center hover:bg-[#FEB50D] hover:text-[#09226C] hover:-translate-y-0.5 transition-all"
                >
                  <Facebook className="w-4 h-4" />
                </a>
                <a
                  href={buildWhatsAppUrl(settings)}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="WhatsApp Enquiry"
                  className="w-9 h-9 rounded-xl border border-[#25D366]/60 bg-[#25D366]/20 text-white flex items-center justify-center hover:bg-[#25D366] hover:text-white hover:-translate-y-0.5 transition-all"
                >
                  <WhatsAppIcon className="w-4 h-4" />
                </a>
              </div>
              <p className="font-nav text-[11px] text-white/65 mt-3 leading-snug">
                Tag <span className="text-[#FEB50D] font-semibold">@mowskids</span> to be featured!
              </p>
            </div>
          </div>

          {/* Right Tagline + Vertical Gold Divider */}
          <div className="lg:col-span-3 lg:border-l lg:border-[#FEB50D]/25 lg:pl-6 flex justify-center lg:justify-end">
            <div className="inline-block -rotate-2 text-center lg:text-left relative">
              <MowsYellowCrown className="w-8 h-7 ml-auto -mb-2" />
              <p className="font-brush text-2xl sm:text-[28px] leading-tight text-white">
                Little styles.
                <br />
                Big personalities.
              </p>
              <MowsBrushStroke className="w-44 h-3.5 mt-1" />
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Copyright & Clean Policy Bar */}
      <div className="border-t border-[#FEB50D]/30 bg-[#071B58] py-4 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs font-nav text-white/85">
          <p>© {currentYear} MOWS Kids Clothing. All rights reserved.</p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Link to="/policies/privacy" className="px-3 py-1 rounded-full hover:bg-[#FEB50D] hover:text-[#09226C] transition-colors">
              Privacy Policy
            </Link>
            <span className="text-white/30">•</span>
            <Link to="/policies/terms" className="px-3 py-1 rounded-full hover:bg-[#FEB50D] hover:text-[#09226C] transition-colors">
              Terms &amp; Conditions
            </Link>
            <span className="text-white/30">•</span>
            <Link to="/admin" className="px-3 py-1 rounded-full bg-white/10 text-[#FEB50D] hover:bg-[#FEB50D] hover:text-[#09226C] transition-colors">
              Store Admin
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
