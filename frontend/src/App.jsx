import { useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { StoreProvider } from './context/StoreContext';
import AnimatedBackground from './components/AnimatedBackground';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import CartDrawer from './components/CartDrawer';
import ChatWidget from './components/ChatWidget';
import SeoHead from './components/SeoHead';
import ErrorBoundary from './components/ErrorBoundary';
import HomePage from './pages/HomePage';
import ShopPage from './pages/ShopPage';
import CollectionsPage from './pages/CollectionsPage';
import ProductDetailPage from './pages/ProductDetailPage';
import AboutPage from './pages/AboutPage';
import QualityPage from './pages/QualityPage';
import SizeGuidePage from './pages/SizeGuidePage';
import ContactPage from './pages/ContactPage';
import CartPage from './pages/CartPage';
import CheckoutPage from './pages/CheckoutPage';
import TrackOrderPage from './pages/TrackOrderPage';
import AccountPage from './pages/AccountPage';
import AdminPage from './pages/AdminPage';
import PolicyPage from './pages/PolicyPage';
import WishlistPage from './pages/WishlistPage';
import NotFoundPage from './pages/NotFoundPage';

function ScrollToTop() {
  const { pathname, search } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname, search]);
  return null;
}

function RouteSeoDefaults() {
  const { pathname } = useLocation();

  // Dynamic catalog/product pages manage their own SeoHead with live schema
  if (
    pathname === '/shop' ||
    pathname === '/new-arrivals' ||
    pathname === '/best-sellers' ||
    pathname.startsWith('/collections/') ||
    pathname.startsWith('/product/')
  ) {
    return null;
  }

  const privateRoutes = ['/admin', '/cart', '/checkout', '/account', '/wishlist', '/track-order'];
  if (privateRoutes.some((r) => pathname.startsWith(r))) {
    return (
      <SeoHead
        title={pathname.startsWith('/admin') ? 'Store Admin' : 'Customer Account & Bag'}
        canonicalPath={pathname}
        noindex
      />
    );
  }

  const map = {
    '/': {
      title: '',
      description:
        'MOWS Kids Clothing — Shop the best kids clothes in India. Modern Korean-inspired oversized T-shirts, cargo pants, hoodies & co-ord sets for boys aged 4–16 at mows.co.in.',
    },
    '/collections': {
      title: 'Shop by Style — MOWS Kids Collections',
      description:
        'Explore MINI REBELS, PLAY BUDDIES, MINI ICONS, VIBE TRIBE & LITTLE EXPLORERS — best kids clothes & Korean-inspired boys outfits for ages 4–16.',
    },
    '/about': {
      title: 'About MOWS Kids Clothing — Our Story',
      description:
        'Discover MOWS Kids Clothing — modern Korean streetwear and playful Indian styling crafted for comfortable everyday boys fashion in India.',
    },
    '/quality': {
      title: 'The MOWS Quality Standard',
      description:
        'Premium breathable cotton fabrics, reinforced stitching, vibrant durable prints, and measurement checks on every MOWS Kids garment.',
    },
    '/size-guide': {
      title: 'Boys Kids Size Guide (4–16 Years)',
      description:
        'Accurate chest, shoulder, length & waist measurement charts for MOWS Kids T-shirts, joggers, cargos, co-ord sets, and hoodies.',
    },
    '/contact': {
      title: 'Contact MOWS Kids Clothing',
      description:
        'Reach MOWS Kids Clothing customer care in Namakkal, Tamil Nadu via email (mows22723@gmail.com), phone, or WhatsApp (+91 9632526052).',
    },
  };

  const entry = map[pathname] || {
    title: 'Official Store Policies',
    description: 'MOWS Kids Clothing shipping, returns, privacy, terms and FAQ policies for India.',
  };

  return <SeoHead title={entry.title} description={entry.description} canonicalPath={pathname} />;
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <RouteSeoDefaults />
      <StoreProvider>
        <div className="min-h-screen w-full overflow-x-clip flex flex-col bg-[#FFF9EB] text-[#09226C] relative">
          <AnimatedBackground />
          <Navbar />
          <CartDrawer />
          <main className="flex-1 min-w-0 w-full relative z-10">
            <ErrorBoundary>
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/shop" element={<ShopPage mode="all" />} />
                <Route path="/new-arrivals" element={<ShopPage mode="new-arrivals" />} />
                <Route path="/best-sellers" element={<ShopPage mode="best-sellers" />} />
                <Route path="/collections" element={<CollectionsPage />} />
                <Route path="/collections/:slug" element={<ShopPage mode="collection" />} />
                <Route path="/product/:slug" element={<ProductDetailPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/quality" element={<QualityPage />} />
                <Route path="/size-guide" element={<SizeGuidePage />} />
                <Route path="/contact" element={<ContactPage />} />
                <Route path="/cart" element={<CartPage />} />
                <Route path="/wishlist" element={<WishlistPage />} />
                <Route path="/checkout" element={<CheckoutPage />} />
                <Route path="/track-order" element={<TrackOrderPage />} />
                <Route path="/account" element={<AccountPage />} />
                <Route path="/admin" element={<AdminPage />} />
                <Route path="/policies/:slug" element={<PolicyPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </ErrorBoundary>
          </main>
          <Footer />
          <ChatWidget />
        </div>
      </StoreProvider>
    </BrowserRouter>
  );
}
