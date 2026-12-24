import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  Heart,
  Menu,
  Search,
  ShoppingBag,
  Truck,
  User,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import MowsLogo from './MowsLogo';
import { resolveCategoryLink } from '../lib/fallbackData';

export default function Navbar() {
  const { settings, collections, categories, newArrivals, featuredStyles, recentlyPurchased, cartCount, wishlistCount, setCartOpen, user, recordSearchQuery } = useStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const navigate = useNavigate();

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    recordSearchQuery(searchQuery.trim());
    setSearchFocused(false);
    navigate(`/shop?search=${encodeURIComponent(searchQuery.trim())}`);
    setMobileOpen(false);
  };

  const searchSuggestions = (() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    const pool = [...(newArrivals || []), ...(featuredStyles || []), ...(recentlyPurchased || [])];
    const seen = new Set();
    const matchedProds = [];
    for (const p of pool) {
      if (!p?.slug || seen.has(p.slug)) continue;
      seen.add(p.slug);
      const hay = `${p.name || ''} ${p.category || ''} ${p.subcategory || ''} ${p.collection_name || ''}`.toLowerCase();
      if (hay.includes(q) || (q.includes('cargo') && hay.includes('jogger')) || (q.includes('jogger') && hay.includes('cargo'))) {
        matchedProds.push(p);
        if (matchedProds.length >= 5) break;
      }
    }
    return matchedProds;
  })();

  const navLinkClass = ({ isActive }) =>
    isActive
      ? 'font-nav px-4 py-1.5 rounded-full bg-[#FEB50D] text-[#09226C] font-semibold text-[15px] whitespace-nowrap shadow-xs transition-all'
      : 'font-nav px-3.5 py-1.5 rounded-full text-[15px] font-medium text-[#09226C] hover:bg-[#FFF4D6] hover:text-[#09226C] transition-all whitespace-nowrap';

  return (
    <header className="sticky top-0 z-40 shadow-xs">
      {/* Section 1: Announcement Bar */}
      {settings.announcement_enabled !== '0' && (
        <div className="bg-[#09226C] text-white text-xs py-2 px-4">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 font-nav">
            <div className="flex items-center gap-2 font-medium tracking-wide min-w-0">
              <Truck className="w-3.5 h-3.5 text-[#FEB50D] shrink-0 animate-mows-truck" />
              {settings.announcement_link ? (
                <Link to={settings.announcement_link} className="hover:text-[#FEB50D] transition-colors truncate sm:whitespace-normal">
                  {settings.announcement_text}
                </Link>
              ) : (
                <span className="truncate sm:whitespace-normal">{settings.announcement_text}</span>
              )}
            </div>

            <div className="hidden md:flex items-center gap-1.5 text-white/95 font-medium tracking-wide">
              <Heart className="w-3.5 h-3.5 text-[#FEB50D]" />
              <span>Loved by Kids. Trusted by Parents.</span>
            </div>

            <div className="hidden sm:flex items-center gap-3 text-white/90 font-medium">
              <Link to="/track-order" className="hover:text-[#FEB50D] transition-colors">
                Track Order
              </Link>
              <span className="text-white/30">|</span>
              <Link to="/contact" className="hover:text-[#FEB50D] transition-colors">
                Help
              </Link>
              <span className="text-white/30">|</span>
              <Link to="/account" className="hover:text-[#FEB50D] transition-colors">
                {user ? `Hi, ${user.name.split(' ')[0]}` : 'My Account'}
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Section 2: Warm Cream Header & Navigation */}
      <div className="bg-[#FFF9EB]/95 backdrop-blur-md border-b border-[#09226C]/10">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-18 sm:h-22 flex items-center justify-between gap-2 sm:gap-4">
          {/* Mobile menu button */}
          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="lg:hidden p-1.5 sm:p-2 rounded-lg text-[#09226C] hover:bg-[#09226C]/5 shrink-0"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="w-5 h-5 sm:w-6 sm:h-6" /> : <Menu className="w-5 h-5 sm:w-6 sm:h-6" />}
          </button>

          {/* Left: MOWS Logo */}
          <Link to="/" className="shrink-0 py-1 transition-transform duration-200 hover:scale-105" onClick={() => setMobileOpen(false)}>
            <MowsLogo
              variant="dark"
              logoUrl={settings.logo_url}
              animated={settings.logo_animated !== '0'}
              className="h-11 sm:h-16 md:h-18"
            />
          </Link>

          {/* Center: Desktop Nav */}
          <nav className="hidden lg:flex items-center gap-1.5 xl:gap-2.5">
            <NavLink to="/" className={navLinkClass} end>
              Home
            </NavLink>

            <div className="relative group">
              <NavLink
                to="/shop"
                className={({ isActive }) =>
                  `font-nav inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full text-[15px] whitespace-nowrap transition-all ${
                    isActive
                      ? 'bg-[#FEB50D] text-[#09226C] font-semibold shadow-xs'
                      : 'font-medium text-[#09226C] hover:bg-[#FFF4D6]'
                  }`
                }
              >
                Shop <ChevronDown className="w-3.5 h-3.5 transition-transform duration-200 group-hover:rotate-180" />
              </NavLink>
              <div className="invisible opacity-0 translate-y-1.5 group-hover:visible group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200 absolute left-0 top-full pt-2.5 w-80 z-50">
                <div className="bg-[#FFFDF8] rounded-3xl shadow-2xl border-2 border-[#09226C]/12 p-3 space-y-2.5">
                  <div className="flex items-center justify-between px-2 pt-0.5 pb-1.5 border-b border-[#09226C]/10">
                    <span className="font-display text-xl text-[#09226C] leading-none">
                      EXPLORE MOWS <span className="text-[#FEB50D]">★</span>
                    </span>
                    <Link
                      to="/shop?on_sale=1"
                      className="font-nav px-2.5 py-0.5 rounded-full bg-[#FEB50D] text-[#09226C] text-[11px] font-semibold hover:brightness-95"
                    >
                      Sale Offers
                    </Link>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 font-nav">
                    <Link
                      to="/shop"
                      className="px-3 py-2 rounded-2xl bg-[#FFF9EB] hover:bg-[#FEB50D] text-[#09226C] text-xs font-semibold transition-colors flex items-center justify-between"
                    >
                      <span>Shop All</span>
                      <span>→</span>
                    </Link>
                    <Link
                      to="/new-arrivals"
                      className="px-3 py-2 rounded-2xl bg-[#FFF9EB] hover:bg-[#FEB50D] text-[#09226C] text-xs font-semibold transition-colors flex items-center justify-between"
                    >
                      <span>New Arrivals</span>
                      <span>✦</span>
                    </Link>
                    <Link
                      to="/best-sellers"
                      className="col-span-2 px-3 py-2 rounded-2xl bg-[#09226C] hover:bg-[#09226C]/90 text-white text-xs font-semibold transition-colors flex items-center justify-between"
                    >
                      <span>{settings.show_best_sellers_label === '1' ? 'Best Sellers' : 'Featured Styles'}</span>
                      <span className="text-[#FEB50D]">♛</span>
                    </Link>
                  </div>

                  {categories.length > 0 && (
                    <div className="pt-1 border-t border-[#09226C]/10 space-y-1">
                      <p className="px-2 text-[10px] font-bold uppercase tracking-widest text-[#09226C]/55">
                        Shop by Category
                      </p>
                      <div className="space-y-1 max-h-64 overflow-y-auto pr-0.5">
                        {categories.map((cat) => (
                          <Link
                            key={cat.slug}
                            to={resolveCategoryLink(cat)}
                            className="group/item flex items-center gap-2.5 px-2.5 py-1.5 rounded-2xl hover:bg-[#FFF4D6] transition-colors"
                          >
                            <img
                              src={cat.image_url || '/assets/categories/tshirts.jpg'}
                              alt={cat.name}
                              className="w-9 h-9 rounded-xl object-cover object-top border border-[#09226C]/10 shrink-0 bg-white"
                            />
                            <div className="min-w-0 flex-1">
                              <span className="font-nav block text-[14px] font-semibold text-[#09226C] leading-tight truncate">
                                {cat.name}
                              </span>
                              {cat.tagline && (
                                <span className="block text-[11px] text-[#09226C]/60 truncate">
                                  {cat.tagline}
                                </span>
                              )}
                            </div>
                            <span className="text-xs font-bold text-[#09226C]/35 group-hover/item:text-[#09226C] group-hover/item:translate-x-0.5 transition-all">
                              →
                            </span>
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="relative group">
              <NavLink
                to="/collections"
                className={({ isActive }) =>
                  `font-nav inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full text-[15px] whitespace-nowrap transition-all ${
                    isActive
                      ? 'bg-[#FEB50D] text-[#09226C] font-semibold shadow-xs'
                      : 'font-medium text-[#09226C] hover:bg-[#FFF4D6]'
                  }`
                }
              >
                Shop by Style <ChevronDown className="w-3.5 h-3.5 transition-transform duration-200 group-hover:rotate-180" />
              </NavLink>
              <div className="invisible opacity-0 translate-y-1.5 group-hover:visible group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200 absolute left-0 top-full pt-2.5 w-80 z-50">
                <div className="bg-[#FFFDF8] rounded-3xl shadow-2xl border-2 border-[#09226C]/12 p-3 space-y-1.5">
                  <div className="flex items-center justify-between px-2 pb-1.5 border-b border-[#09226C]/10">
                    <span className="font-display text-xl text-[#09226C] leading-none">
                      FIND YOUR VIBE <span className="text-[#FEB50D]">♛</span>
                    </span>
                    <Link
                      to="/collections"
                      className="font-nav text-[11px] font-semibold text-[#09226C] hover:text-[#FEB50D]"
                    >
                      View All →
                    </Link>
                  </div>
                  <div className="space-y-1 max-h-72 overflow-y-auto pr-0.5">
                    {collections.map((c) => (
                      <Link
                        key={c.slug}
                        to={`/collections/${c.slug}`}
                        className="group/item flex items-center gap-3 px-2.5 py-2 rounded-2xl hover:bg-[#FFF4D6] transition-colors"
                      >
                        <div
                          className="w-10 h-10 rounded-xl overflow-hidden border border-[#09226C]/10 shrink-0 p-0.5"
                          style={{ backgroundColor: c.bg_color || '#FFF4D6' }}
                        >
                          <img
                            src={c.image_url || '/assets/collections/mini-rebels.jpg'}
                            alt={c.name}
                            className="w-full h-full object-cover object-top rounded-lg"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <span className="font-display block text-lg text-[#09226C] leading-none">
                            {c.name}
                          </span>
                          <span className="font-nav block text-[11px] text-[#09226C]/65 truncate mt-0.5">
                            {c.tagline}
                          </span>
                        </div>
                        <span className="text-xs font-bold text-[#09226C]/35 group-hover/item:text-[#09226C] group-hover/item:translate-x-0.5 transition-all">
                          →
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <NavLink to="/about" className={navLinkClass}>
              About Us
            </NavLink>
            <NavLink to="/size-guide" className={navLinkClass}>
              Size Guide
            </NavLink>
            <NavLink to="/contact" className={navLinkClass}>
              Contact
            </NavLink>
          </nav>

          {/* Right: Pill Search Input + Account + Cart */}
          <div className="flex items-center gap-1 sm:gap-3 shrink-0">
            <form onSubmit={handleSearchSubmit} className="hidden md:flex items-center relative">
              <input
                type="text"
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search for style..."
                className="w-44 xl:w-52 pl-4 pr-9 py-2 rounded-full bg-[#F5F6F8] border border-[#09226C]/12 text-xs text-[#09226C] placeholder:text-[#09226C]/55 focus:outline-none focus:bg-white focus:border-[#09226C]/40 transition-all"
              />
              <button
                type="submit"
                aria-label="Search"
                className="absolute right-3 text-[#09226C]/70 hover:text-[#09226C]"
              >
                <Search className="w-4 h-4" />
              </button>
              {searchFocused && searchSuggestions.length > 0 && (
                <div className="absolute left-0 top-full mt-2 w-72 rounded-2xl bg-white shadow-xl border border-[#09226C]/15 p-2 z-50 space-y-1">
                  {searchSuggestions.map((p) => (
                    <Link
                      key={p.slug}
                      to={`/product/${p.slug}`}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        setSearchFocused(false);
                        setSearchQuery('');
                      }}
                      className="flex items-center gap-2.5 p-1.5 rounded-xl hover:bg-[#FFF9EB] transition-colors"
                    >
                      <img src={p.primary_image} alt={p.name} className="w-9 h-10 rounded-lg object-cover border border-[#09226C]/10 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-[#09226C] truncate">{p.name}</p>
                        <p className="text-[10px] text-[#09226C]/60 truncate">{p.category} · ₹{Number(p.price || 0).toLocaleString('en-IN')}</p>
                      </div>
                    </Link>
                  ))}
                  <button
                    type="submit"
                    onMouseDown={(e) => e.preventDefault()}
                    className="w-full text-center py-1.5 rounded-xl bg-[#FFF4D6] text-[11px] font-bold text-[#09226C] hover:bg-[#FEB50D] cursor-pointer"
                  >
                    View all results for &ldquo;{searchQuery.trim()}&rdquo; →
                  </button>
                </div>
              )}
            </form>

            <Link
              to="/wishlist"
              className="relative p-2 rounded-full text-[#09226C] hover:bg-[#FFF4D6] transition-colors"
              aria-label="Wishlist"
            >
              <Heart className="w-5 h-5" />
              {wishlistCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-4.5 h-4.5 px-1 rounded-full bg-[#09226C] text-white text-[10px] font-bold flex items-center justify-center border border-white">
                  {wishlistCount}
                </span>
              )}
            </Link>

            <Link
              to={user?.role === 'admin' ? '/admin' : '/account'}
              className="p-2 rounded-full text-[#09226C] hover:bg-[#F5F6F8] transition-colors"
              aria-label="Customer account"
            >
              <User className="w-5 h-5" />
            </Link>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="relative p-2 rounded-full text-[#09226C] hover:bg-[#F5F6F8] transition-colors cursor-pointer"
              aria-label="Shopping cart"
            >
              <ShoppingBag className="w-5 h-5" />
              <span className="absolute -top-0.5 -right-0.5 min-w-5 h-5 px-1 rounded-full bg-[#FEB50D] text-[#09226C] text-[11px] font-bold flex items-center justify-center border border-white animate-mows-badge">
                {cartCount}
              </span>
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="lg:hidden border-t border-[#09226C]/10 bg-white px-4 py-4 space-y-3">
            <form onSubmit={handleSearchSubmit} className="flex gap-2">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search for style..."
                className="flex-1 rounded-full border border-[#09226C]/20 bg-[#F5F6F8] px-4 py-2 text-sm focus:outline-none"
              />
              <button type="submit" className="px-4 py-2 rounded-full bg-[#FEB50D] text-[#09226C] font-bold text-xs">
                Go
              </button>
            </form>

            <div className="space-y-1">
              {[
                ['/', 'Home'],
                ['/shop', 'Shop All'],
                ['/collections', 'Shop by Style'],
                ['/new-arrivals', 'New Arrivals'],
                ['/best-sellers', settings.show_best_sellers_label === '1' ? 'Best Sellers' : 'Featured Styles'],
                ['/size-guide', 'Size Guide'],
                ['/about', 'About Us'],
                ['/quality', 'Quality Standard'],
                ['/wishlist', `Wishlist (${wishlistCount})`],
                ['/track-order', 'Track Order'],
                ['/contact', 'Contact'],
                ['/account', user ? 'My Account' : 'My Account / Sign In'],
              ].map(([to, label]) => (
                <Link
                  key={to}
                  to={to}
                  onClick={() => setMobileOpen(false)}
                  className="font-nav flex items-center justify-between px-3.5 py-2 rounded-xl text-sm font-semibold text-[#09226C] hover:bg-[#FFF4D6] transition-colors"
                >
                  <span>{label}</span>
                  <span className="text-[#FEB50D] text-xs">→</span>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
