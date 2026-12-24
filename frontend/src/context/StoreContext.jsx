import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, getAuthToken, setAuthToken } from '../lib/api';
import {
  DEFAULT_AGE_CATEGORIES,
  DEFAULT_GENDER_OPTIONS,
  FALLBACK_CATEGORIES,
  FALLBACK_COLLECTIONS,
  FALLBACK_PRODUCTS,
  FALLBACK_SETTINGS,
} from '../lib/fallbackData';

const StoreContext = createContext(null);

export function StoreProvider({ children }) {
  const [settings, setSettings] = useState(FALLBACK_SETTINGS);
  const [collections, setCollections] = useState(FALLBACK_COLLECTIONS);
  const [categories, setCategories] = useState(FALLBACK_CATEGORIES);
  const [subcategoryShowcase, setSubcategoryShowcase] = useState({});
  const [sectionPreviews, setSectionPreviews] = useState({});
  const [catalogRules, setCatalogRules] = useState({
    age_categories: DEFAULT_AGE_CATEGORIES,
    genders: DEFAULT_GENDER_OPTIONS,
    auto_block_empty_ages: false,
  });
  const [newArrivals, setNewArrivals] = useState(FALLBACK_PRODUCTS);
  const [featuredStyles, setFeaturedStyles] = useState(FALLBACK_PRODUCTS);
  const [recentlyPurchased, setRecentlyPurchased] = useState(FALLBACK_PRODUCTS);
  const [hasRecentOrders, setHasRecentOrders] = useState(false);
  const [activeCoupons, setActiveCoupons] = useState([]);
  const [paymentConfig, setPaymentConfig] = useState({
    razorpay_enabled: false,
    cod_fee: 100,
    upi_discount: 0,
    is_local: false,
  });
  const [apiConnected, setApiConnected] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fontName = settings.hero_font_family || 'Caveat Brush';
    document.documentElement.style.setProperty('--mows-display-font', `"${fontName}"`);
  }, [settings.hero_font_family]);

  // Inject Admin-configured SEO Search Console / Bing Verification + GA4 / Meta Pixel scripts once
  useEffect(() => {
    const setMeta = (name, content) => {
      if (!content) return;
      let el = document.head.querySelector(`meta[name="${name}"]`);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute('name', name);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };
    setMeta('google-site-verification', settings.google_site_verification?.trim());
    setMeta('msvalidate.01', settings.bing_site_verification?.trim());

    const gaId = settings.ga4_measurement_id?.trim();
    if (gaId && /^G-[A-Z0-9]+$/i.test(gaId) && !document.head.querySelector('script[data-mows-ga4]')) {
      const s = document.createElement('script');
      s.async = true;
      s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`;
      s.setAttribute('data-mows-ga4', gaId);
      document.head.appendChild(s);
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag('js', new Date());
      window.gtag('config', gaId);
    }

    const pxId = settings.meta_pixel_id?.trim();
    if (pxId && /^\d{6,20}$/.test(pxId) && !document.head.querySelector('script[data-mows-pixel]')) {
      const ps = document.createElement('script');
      ps.setAttribute('data-mows-pixel', pxId);
      ps.textContent = `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${pxId}');fbq('track','PageView');`;
      document.head.appendChild(ps);
    }
  }, [settings.google_site_verification, settings.bing_site_verification, settings.ga4_measurement_id, settings.meta_pixel_id]);

  const [cart, setCart] = useState(() => {
    try {
      const saved = localStorage.getItem('mows_cart');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [cartOpen, setCartOpen] = useState(false);

  const [wishlist, setWishlist] = useState(() => {
    try {
      const saved = localStorage.getItem('mows_wishlist');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem('mows_wishlist', JSON.stringify(wishlist));
  }, [wishlist]);

  const toggleWishlist = (product) => {
    if (!product?.id) return;
    setWishlist((prev) =>
      prev.some((item) => Number(item.id) === Number(product.id))
        ? prev.filter((item) => Number(item.id) !== Number(product.id))
        : [product, ...prev]
    );
  };

  const isWishlisted = (productId) =>
    wishlist.some((item) => Number(item.id) === Number(productId));

  const clearWishlist = () => setWishlist([]);

  const [recentlyViewed, setRecentlyViewed] = useState(() => {
    try {
      const saved = localStorage.getItem('mows_recently_viewed');
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const [recentSearches, setRecentSearches] = useState(() => {
    try {
      const saved = localStorage.getItem('mows_recent_searches');
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const recordViewedProduct = useCallback((prod) => {
    if (!prod?.id) return;
    const summary = {
      id: prod.id,
      slug: prod.slug,
      name: prod.name,
      sku: prod.sku,
      category: prod.category,
      collection_name: prod.collection_name,
      gender: prod.gender,
      price: prod.price,
      compare_at_price: prod.compare_at_price,
      primary_image: prod.primary_image || prod.images?.[0]?.image_url,
      images: (prod.images || []).slice(0, 3),
      colors: prod.colors || [],
      sizes: prod.sizes || [],
      variants: (prod.variants || []).slice(0, 8),
      default_variant: prod.default_variant || null,
      total_stock: prod.total_stock,
      is_new_arrival: prod.is_new_arrival,
    };
    setRecentlyViewed((prev) => {
      const next = [summary, ...prev.filter((p) => Number(p.id) !== Number(summary.id))].slice(0, 10);
      try {
        localStorage.setItem('mows_recently_viewed', JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  const recordSearchQuery = useCallback((term) => {
    const clean = String(term || '').trim().slice(0, 60);
    if (clean.length < 2) return;
    setRecentSearches((prev) => {
      const next = [clean, ...prev.filter((q) => q.toLowerCase() !== clean.toLowerCase())].slice(0, 6);
      try {
        localStorage.setItem('mows_recent_searches', JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  const clearBrowsingHistory = useCallback(() => {
    setRecentlyViewed([]);
    setRecentSearches([]);
    try {
      localStorage.removeItem('mows_recently_viewed');
      localStorage.removeItem('mows_recent_searches');
    } catch {}
  }, []);

  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('mows_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    localStorage.setItem('mows_cart', JSON.stringify(cart));
  }, [cart]);

  const refreshStorefront = async () => {
    try {
      const data = await apiRequest('/storefront');
      if (data?.settings) setSettings({ ...FALLBACK_SETTINGS, ...data.settings });
      if (data?.collections?.length) setCollections(data.collections);
      if (data?.categories?.length) setCategories(data.categories);
      if (data?.subcategory_showcase) setSubcategoryShowcase(data.subcategory_showcase);
      if (data?.section_previews) setSectionPreviews(data.section_previews);
      if (data?.catalog_rules) setCatalogRules(data.catalog_rules);
      if (data?.new_arrivals?.length) setNewArrivals(data.new_arrivals);
      if (data?.featured_styles?.length) setFeaturedStyles(data.featured_styles);
      if (data?.recently_purchased?.length) setRecentlyPurchased(data.recently_purchased);
      setHasRecentOrders(Boolean(data?.has_recent_orders));
      if (Array.isArray(data?.active_coupons)) setActiveCoupons(data.active_coupons);
      if (data?.payment_config) setPaymentConfig(data.payment_config);
      setApiConnected(true);
    } catch {
      // Gracefully keep fallback preview data if PHP/MySQL is not yet configured
      setApiConnected(false);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshStorefront();
    if (getAuthToken()) {
      apiRequest('/auth/me')
        .then((res) => {
          if (res?.user) {
            setUser(res.user);
            localStorage.setItem('mows_user', JSON.stringify(res.user));
          }
        })
        .catch(() => {
          setAuthToken('');
          setUser(null);
          localStorage.removeItem('mows_user');
        });
    }
  }, []);

  const addToCart = (item, openDrawer = true) => {
    setCart((prev) => {
      const existing = prev.find((line) => line.variant_id === item.variant_id);
      if (existing) {
        return prev.map((line) =>
          line.variant_id === item.variant_id
            ? { ...line, quantity: Math.min(line.max_stock || 20, line.quantity + (item.quantity || 1)) }
            : line
        );
      }
      return [...prev, { ...item, quantity: item.quantity || 1 }];
    });
    if (openDrawer) setCartOpen(true);
  };

  const updateCartQty = (variantId, quantity) => {
    if (quantity <= 0) {
      removeFromCart(variantId);
      return;
    }
    setCart((prev) =>
      prev.map((line) =>
        line.variant_id === variantId
          ? { ...line, quantity: Math.min(line.max_stock || 20, quantity) }
          : line
      )
    );
  };

  const removeFromCart = (variantId) => {
    setCart((prev) => prev.filter((line) => line.variant_id !== variantId));
  };

  const clearCart = () => setCart([]);

  const loginUser = (token, userData) => {
    setAuthToken(token);
    setUser(userData);
    localStorage.setItem('mows_user', JSON.stringify(userData));
  };

  const logoutUser = () => {
    setAuthToken('');
    setUser(null);
    localStorage.removeItem('mows_user');
  };

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartSubtotal = cart.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0);
  const cartSavings = cart.reduce((sum, item) => {
    const compare = Number(item.compare_at_price || 0);
    const unit = Number(item.price || 0);
    return sum + (compare > unit ? (compare - unit) * item.quantity : 0);
  }, 0);

  return (
    <StoreContext.Provider
      value={{
        settings,
        collections,
        categories,
        subcategoryShowcase,
        sectionPreviews,
        catalogRules,
        newArrivals,
        featuredStyles,
        recentlyPurchased,
        hasRecentOrders,
        activeCoupons,
        paymentConfig,
        apiConnected,
        loading,
        refreshStorefront,
        cart,
        cartOpen,
        setCartOpen,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
        cartCount,
        cartSubtotal,
        cartSavings,
        wishlist,
        wishlistCount: wishlist.length,
        toggleWishlist,
        isWishlisted,
        clearWishlist,
        recentlyViewed,
        recentSearches,
        recordViewedProduct,
        recordSearchQuery,
        clearBrowsingHistory,
        user,
        loginUser,
        logoutUser,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used within StoreProvider');
  return ctx;
}
