import { createContext, useContext, useEffect, useState } from 'react';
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
