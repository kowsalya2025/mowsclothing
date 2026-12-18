import { useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { StoreProvider } from './context/StoreContext';
import AnimatedBackground from './components/AnimatedBackground';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import CartDrawer from './components/CartDrawer';
import ChatWidget from './components/ChatWidget';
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

function ScrollToTop() {
  const { pathname, search } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname, search]);
  return null;
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <StoreProvider>
        <div className="min-h-screen w-full overflow-x-clip flex flex-col bg-[#FFF9EB] text-[#09226C] relative">
          <AnimatedBackground />
          <Navbar />
          <CartDrawer />
          <main className="flex-1 min-w-0 w-full relative z-10">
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
            </Routes>
          </main>
          <Footer />
          <ChatWidget />
        </div>
      </StoreProvider>
    </BrowserRouter>
  );
}
