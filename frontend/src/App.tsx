import React from 'react';
import { StoreProvider, useStore } from './context/StoreContext';
import { AboutUsPage } from './pages/AboutUsPage';
import { AdminCmsPage } from './pages/AdminCmsPage';
import { AdminCustomersPage } from './pages/AdminCustomersPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { AdminOrdersPage } from './pages/AdminOrdersPage';
import { AdminProductsPage } from './pages/AdminProductsPage';
import { AdminSettingsPage } from './pages/AdminSettingsPage';
import { ArticleDetailPage } from './pages/ArticleDetailPage';
import { CartCheckoutPage } from './pages/CartCheckoutPage';
import { ConsultationPage } from './pages/ConsultationPage';
import { ContactPage } from './pages/ContactPage';
import { FaqPage } from './pages/FaqPage';
import { HomePage } from './pages/HomePage';
import { JournalListingPage } from './pages/JournalListingPage';
import { LegalPage } from './pages/LegalPage';
import { NavagrahaHubPage } from './pages/NavagrahaHubPage';
import { NumerologyVastuPage } from './pages/NumerologyVastuPage';
import { OrdersPage } from './pages/OrdersPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { ProductOnDemandPage } from './pages/ProductOnDemandPage';
import { ProfilePage } from './pages/ProfilePage';
import { ShopPage } from './pages/ShopPage';
import { SolarSystemPage } from './pages/SolarSystemPage';
import { WishlistPage } from './pages/WishlistPage';

const AppRouter: React.FC = () => {
  const { route } = useStore();

  switch (route) {
    case 'home':
      return <HomePage />;
    case 'shop':
      return <ShopPage />;
    case 'product':
      return <ProductDetailPage />;
    case 'cart':
      return <CartCheckoutPage />;
    case 'wishlist':
      return <WishlistPage />;
    case 'orders':
      return <OrdersPage />;
    case 'profile':
      return <ProfilePage />;
    case 'contact':
      return <ContactPage />;
    case 'faq':
      return <FaqPage />;
    case 'navagraha':
      return <NavagrahaHubPage />;
    case 'solar-system':
      return <SolarSystemPage />;
    case 'astrology':
      return <ConsultationPage />;
    case 'numerology':
    case 'vastu':
      return <NumerologyVastuPage />;
    case 'about':
      return <AboutUsPage />;
    case 'product-on-demand':
      return <ProductOnDemandPage />;
    case 'legal':
      return <LegalPage />;
    case 'journal':
      return <JournalListingPage />;
    case 'article':
      return <ArticleDetailPage />;
    case 'admin-login':
      return <AdminLoginPage />;
    case 'admin-dashboard':
      return <AdminDashboardPage />;
    case 'admin-products':
      return <AdminProductsPage />;
    case 'admin-orders':
      return <AdminOrdersPage />;
    case 'admin-customers':
      return <AdminCustomersPage />;
    case 'admin-cms':
      return <AdminCmsPage />;
    case 'admin-settings':
      return <AdminSettingsPage />;
    default:
      return <HomePage />;
  }
};

export default function App() {
  return (
    <StoreProvider>
      <AppRouter />
    </StoreProvider>
  );
}
