import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";

import LoginOfferPopup from "./components/LoginOfferPopup/LoginOfferPopup";
import { AuthProvider } from "./context/AuthContext";
import { CartProvider } from "./context/CartContext";

// Lazy-load pages for route-based code splitting
const Home = lazy(() => import("./pages/Home/Home"));
const Blog = lazy(() => import("./pages/Blog/Blog"));
const BlogDetails = lazy(() => import("./pages/Blog/BlogDetails"));
const Contact = lazy(() => import("./pages/Contact/Contact"));
const Terms = lazy(() => import("./pages/Terms-Conditions/terms-and-conditions"));
const Privacy = lazy(() => import("./pages/Privacy/privacy-policy"));
const RefundPolicy = lazy(() => import("./pages/Refund-Policy/refund-Policy"));
const ShippingPolicy = lazy(() => import("./pages/Shipping-Policy/Shipping-Policy"));
const Disclaimer = lazy(() => import("./pages/Disclaimer/Disclaimer"));
const ConsultationPolicy = lazy(() => import("./pages/ConsultationPolicy/ConsultationPolicy"));
const Faq = lazy(() => import("./pages/Faq/Faq"));
const About = lazy(() => import("./pages/About/About"));
const AdminLogin = lazy(() => import("./pages/Admin/AdminLogin"));
const AdminDashboard = lazy(() => import("./pages/Admin/AdminDashboard"));
const ProductDetails = lazy(() => import("./pages/ProductDetails"));
const ProductOnDemand = lazy(() => import("./pages/ProductOnDemand/ProductOnDemand"));
const CategoryProducts = lazy(() => import("./pages/CategoryProducts/CategoryProducts"));
const VaidikVidhya = lazy(() => import("./pages/VaidikVidhya/VaidikVidhya"));
const ConsultationHome = lazy(() => import("./pages/Consultation/ConsultationHome"));
const ConsultationService = lazy(() => import("./pages/Consultation/ConsultationService"));
const ConsultationBooking = lazy(() => import("./pages/Consultation/ConsultationBooking"));
const ConsultationConfirmation = lazy(() => import("./pages/Consultation/ConsultationConfirmation"));
const ShopCategoryPage = lazy(() => import("./pages/ShopCategoryPage/ShopCategoryPage"));
const RecordedCourse = lazy(() => import("./pages/VaidikVidhya/RecordedCourse"));
const Youraccount = lazy(() => import("./pages/Youraccount"));
const Login = lazy(() => import("./pages/Login"));
const Checkout = lazy(() => import("./pages/Checkout/Checkout"));
const OrderConfirmation = lazy(() => import("./pages/OrderConfirmation/OrderConfirmation"));
const ConfirmOrder = lazy(() => import("./pages/ConfirmOrder/ConfirmOrder"));
const SearchResults = lazy(() => import("./pages/Search/SearchResults"));
const MobileNumerology = lazy(() => import("./pages/MobileNumerology/MobileNumerology"));
const MobileNumerologyPolicy = lazy(() => import("./pages/MobileNumerology/MobileNumerologyPolicy"));
const RudrakshaCalculator = lazy(() => import("./pages/RudrakshaCalculator/RudrakshaCalculator"));
const Cart = lazy(() => import("./pages/Cart/Cart"));
const NotFound = lazy(() => import("./pages/NotFound/NotFound"));

function App() {
  return (
    <CartProvider>
      <BrowserRouter>
        <AuthProvider>
          <LoginOfferPopup />
          <main id="main-content">
            <Suspense
              fallback={
                <div className="page-loader">
                  <p>Loading...</p>
                </div>
              }
            >
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/about" element={<About />} />
                <Route path="/blog" element={<Blog />} />
                <Route path="/blog/:slug" element={<BlogDetails />} />
                <Route path="/contact" element={<Contact />} />
                <Route path="/terms-and-conditions" element={<Terms />} />
                <Route path="/privacy-policy" element={<Privacy />} />
                <Route path="/refund-Policy" element={<RefundPolicy />} />
                <Route path="/Shipping-Policy" element={<ShippingPolicy />} />
                <Route path="/website-disclaimer" element={<Disclaimer />} />
                <Route path="/consultation-policy" element={<ConsultationPolicy />} />
                <Route path="/faq" element={<Faq />} />
                <Route path="/product/:id" element={<ProductDetails />} />
                <Route path="/product-on-demand" element={<ProductOnDemand />} />
                <Route path="/shop/product-on-demand" element={<ProductOnDemand />} />
                <Route path="/shop/:mainCategory" element={<ShopCategoryPage />} />
                <Route
                  path="/shop/:mainCategory/:subCategory"
                  element={<CategoryProducts />}
                />
                <Route path="/rashi/:rashi" element={<CategoryProducts />} />
                <Route path="/search" element={<SearchResults />} />
                <Route path="/rudraksha-calculator" element={<RudrakshaCalculator />} />
                <Route path="/mobile-numerology" element={<MobileNumerology />} />
                <Route
                  path="/mobile-numerology-policy"
                  element={<MobileNumerologyPolicy />}
                />
                <Route path="/admin/login" element={<AdminLogin />} />
                <Route path="/admin/dashboard" element={<AdminDashboard />} />
                <Route path="/vaidik-vidhya" element={<VaidikVidhya />} />
                <Route path="/consultation" element={<ConsultationHome />} />
                <Route
                  path="/consultation/confirmation"
                  element={<ConsultationConfirmation />}
                />
                <Route
                  path="/consultation/book/:slug"
                  element={<ConsultationBooking />}
                />
                <Route
                  path="/consultation/:category"
                  element={<ConsultationHome />}
                />
                <Route
                  path="/consultation/:category/:slug"
                  element={<ConsultationService />}
                />
                <Route path="/course/:slug/recorded" element={<RecordedCourse />} />
                <Route path="/adminDashboard" element={<AdminDashboard />} />
                <Route path="/adminLogin" element={<AdminLogin />} />
                <Route path="/account" element={<Youraccount />} />
                <Route path="/login" element={<Login />} />
                <Route path="/checkout" element={<Checkout />} />
                <Route path="/order-confirmation" element={<OrderConfirmation />} />
                <Route path="/confirm-order/:token" element={<ConfirmOrder />} />
                <Route path="/cart" element={<Cart />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </main>
        </AuthProvider>
      </BrowserRouter>
    </CartProvider>
  );
}

export default App;
