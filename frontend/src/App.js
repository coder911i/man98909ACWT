import ConsentBanner from "./components/ConsentBanner/ConsentBanner";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { useEffect } from "react";
import { trackPageView } from "./utils/analytics";
import SolarIntro from "./components/SolarIntro/SolarIntro";
import WhatsAppButton from "./components/WhatsAppButton/WhatsAppButton";
import Ambient3D from "./components/Ambient3D/Ambient3D";
import Home from "./pages/Home/Home";
import Blog from "./pages/Blog/Blog";
import BlogDetails from "./pages/Blog/BlogDetails";

import Contact from "./pages/Contact/Contact";
import Terms from "./pages/Terms-Conditions/terms-and-conditions";
import Privacy from "./pages/Privacy/privacy-policy";
import RefundPolicy from "./pages/Refund-Policy/refund-Policy";
import ShippingPolicy from "./pages/Shipping-Policy/Shipping-Policy";
import LoginOfferPopup from "./components/LoginOfferPopup/LoginOfferPopup";
import Disclaimer from "./pages/Disclaimer/Disclaimer";
import ConsultationPolicy from "./pages/ConsultationPolicy/ConsultationPolicy";
import Faq from "./pages/Faq/Faq";
import BusinessDetails from "./pages/BusinessDetails/BusinessDetails";
import About from "./pages/About/About";
import AdminLogin from "./pages/Admin/AdminLogin";
import AdminDashboard from "./pages/Admin/AdminDashboard";
import ProductDetails from "./pages/ProductDetails";
import ProductOnDemand from "./pages/ProductOnDemand/ProductOnDemand";
import CategoryProducts from "./pages/CategoryProducts/CategoryProducts";
import VaidikVidhya from "./pages/VaidikVidhya/VaidikVidhya";
import ConsultationHome from "./pages/Consultation/ConsultationHome";
import ConsultationService from "./pages/Consultation/ConsultationService";
import ConsultationBooking from "./pages/Consultation/ConsultationBooking";
import ConsultationConfirmation from "./pages/Consultation/ConsultationConfirmation";
import ShopCategoryPage from "./pages/ShopCategoryPage/ShopCategoryPage";
import RecordedCourse from "./pages/VaidikVidhya/RecordedCourse";
import Youraccount from "./pages/Youraccount";
import Wishlist from "./pages/Wishlist/Wishlist";
import Returns from "./pages/Returns/Returns";
import Support from "./pages/Support/Support";
import Login from "./pages/Login";
import Checkout from "./pages/Checkout/Checkout";
import OrderConfirmation from "./pages/OrderConfirmation/OrderConfirmation";
import ConfirmOrder from "./pages/ConfirmOrder/ConfirmOrder";
import SearchResults from "./pages/Search/SearchResults";
import MobileNumerology from "./pages/MobileNumerology/MobileNumerology";
import MobileNumerologyPolicy from "./pages/MobileNumerology/MobileNumerologyPolicy";
import RudrakshaCalculator from "./pages/RudrakshaCalculator/RudrakshaCalculator";
import { ENABLE_RUDRAKSHA_CALCULATOR } from "./config/features";
import { AuthProvider } from "./context/AuthContext";
import { CartProvider } from "./context/CartContext";
import Cart from "./pages/Cart/Cart";
import NotFound from "./pages/NotFound/NotFound";

// import AdminLogin from "./pages/Admin/AdminLogin";
// GA4 only sees the first page load on its own; every client-side route change
// has to be reported explicitly.
function AnalyticsTracker() {
  const location = useLocation();

  useEffect(() => {
    trackPageView(`${location.pathname}${location.search}`);
  }, [location.pathname, location.search]);

  return null;
}

function App() {
  return (
    // <BrowserRouter>
    //   <Routes>
    //     <Route path="/" element={<Home />} />
    //     <Route path="/about" element={<About />} />
    //     <Route path="/blog" element={<Blog />} />
    //     <Route path="/contact" element={<Contact />} />
    //     <Route path="/terms" element={<Terms />} />
    //     <Route path="/Privacy" element={<Privacy />} />
    //     <Route path="/refund" element={<Refund />} />
    //     <Route path="/Shipping-Returns" element={<ShippingReturns />} />
    //     <Route path="/faq" element={<Faq />} />
    //     <Route path="/product/:id" element={<ProductDetails />} />
    //     <Route path="/category/:category" element={<CategoryProducts />} />
    //     <Route
    //       path="/shop/:mainCategory"
    //       element={<ShopCategoryPage />}
    //     />
    //     {/* Sub Category */}
    //     <Route
    //       path="/shop/:mainCategory/:subCategory"
    //       element={<CategoryProducts />}
    //     />
    //     <Route path="/rashi/:rashi" element={<CategoryProducts />} />
    //     {/* Admin Routes */}
    //     <Route path="/admin/login" element={<AdminLogin />} />
    //     <Route path="/admin/dashboard" element={<AdminDashboard />} />
    //   </Routes>
    // </BrowserRouter>
     <CartProvider>
    <BrowserRouter>
      {/* Batch 18: WCAG 2.4.1 (Bypass Blocks). A keyboard user should be able to
          jump past the navigation instead of tabbing through every link on every
          page. Hidden until focused, then it appears at the top of the viewport. */}
      <a className="skip-to-content" href="#main-content">
        Skip to main content
      </a>
      <AnalyticsTracker />
      {/* Shown once per session, always dismissible, and only over the store —
          the homepage is already mounted underneath. */}
      <SolarIntro />
      {/* Site-wide 3D field. Fixed behind every route, aria-hidden, never
          interactive — decoration only, so nothing about the page changes. */}
      <Ambient3D />
      {/* PRD: "All pages — sticky header, footer, floating WhatsApp button". */}
      <WhatsAppButton />
      <AuthProvider>
        <LoginOfferPopup />
        <main id="main-content">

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
          <Route path="/business-details" element={<BusinessDetails />} />
          <Route path="/consultation-policy" element={<ConsultationPolicy />} />
          <Route path="/faq" element={<Faq />} />
          {/* <Route path="/product/:id" element={<ProductDetails />} /> */}
          <Route path="/product/:id" element={<ProductDetails />} />
          <Route path="/wishlist" element={<Wishlist />} />
          <Route path="/returns" element={<Returns />} />
          <Route path="/support" element={<Support />} />
          <Route path="/product-on-demand" element={<ProductOnDemand />} />
          <Route path="/shop/product-on-demand" element={<ProductOnDemand />} />
          <Route path="/shop/:mainCategory" element={<ShopCategoryPage />} />
          <Route
            path="/shop/:mainCategory/:subCategory"
            element={<CategoryProducts />}
          />
          <Route path="/rashi/:rashi" element={<CategoryProducts />} />
          <Route path="/search" element={<SearchResults />} />
          {/* Not in the PRD and no agreed formula, so it stays behind a flag. */}
          {ENABLE_RUDRAKSHA_CALCULATOR && (
            <Route path="/rudraksha-calculator" element={<RudrakshaCalculator />} />
          )}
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
          <Route path="/cart" element={<Cart />} />
          <Route path="/order-confirmation" element={<OrderConfirmation />} />
          <Route path="/confirm-order/:token" element={<ConfirmOrder />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
        {/* Sits outside <main> so it never enters the page's reading order. */}
        <ConsentBanner />
        </main>
      </AuthProvider>
    </BrowserRouter>
    </CartProvider>
  );
}

export default App;



// import React, { lazy, Suspense } from "react";
// import { BrowserRouter, Routes, Route } from "react-router-dom";

// import { AuthProvider } from "./context/AuthContext";
// import { CartProvider } from "./context/CartContext";

// import LoginOfferPopup from "./components/LoginOfferPopup/LoginOfferPopup";

// // Lazy load all pages
// const Home = lazy(() => import("./pages/Home/Home"));
// const Blog = lazy(() => import("./pages/Blog/Blog"));
// const BlogDetails = lazy(() => import("./pages/Blog/BlogDetails"));

// const Contact = lazy(() => import("./pages/Contact/Contact"));
// const Terms = lazy(() => import("./pages/Terms-Conditions/terms-and-conditions"));
// const Privacy = lazy(() => import("./pages/Privacy/privacy-policy"));
// const RefundPolicy = lazy(() => import("./pages/Refund-Policy/refund-Policy"));
// const ShippingPolicy = lazy(() => import("./pages/Shipping-Policy/Shipping-Policy"));

// const Disclaimer = lazy(() => import("./pages/Disclaimer/Disclaimer"));
// const ConsultationPolicy = lazy(() => import("./pages/ConsultationPolicy/ConsultationPolicy"));
// const Faq = lazy(() => import("./pages/Faq/Faq"));
// const About = lazy(() => import("./pages/About/About"));

// const AdminLogin = lazy(() => import("./pages/Admin/AdminLogin"));
// const AdminDashboard = lazy(() => import("./pages/Admin/AdminDashboard"));

// const ProductDetails = lazy(() => import("./pages/ProductDetails"));
// const ProductOnDemand = lazy(() => import("./pages/ProductOnDemand/ProductOnDemand"));
// const CategoryProducts = lazy(() => import("./pages/CategoryProducts/CategoryProducts"));

// const VaidikVidhya = lazy(() => import("./pages/VaidikVidhya/VaidikVidhya"));
// const RecordedCourse = lazy(() => import("./pages/VaidikVidhya/RecordedCourse"));

// const ConsultationHome = lazy(() => import("./pages/Consultation/ConsultationHome"));
// const ConsultationService = lazy(() => import("./pages/Consultation/ConsultationService"));
// const ConsultationBooking = lazy(() => import("./pages/Consultation/ConsultationBooking"));
// const ConsultationConfirmation = lazy(() => import("./pages/Consultation/ConsultationConfirmation"));

// const ShopCategoryPage = lazy(() => import("./pages/ShopCategoryPage/ShopCategoryPage"));

// const Youraccount = lazy(() => import("./pages/Youraccount"));
// const Login = lazy(() => import("./pages/Login"));

// const Checkout = lazy(() => import("./pages/Checkout/Checkout"));
// const OrderConfirmation = lazy(() => import("./pages/OrderConfirmation/OrderConfirmation"));
// const ConfirmOrder = lazy(() => import("./pages/ConfirmOrder/ConfirmOrder"));

// const SearchResults = lazy(() => import("./pages/Search/SearchResults"));

// const MobileNumerology = lazy(() => import("./pages/MobileNumerology/MobileNumerology"));
// const MobileNumerologyPolicy = lazy(() => import("./pages/MobileNumerology/MobileNumerologyPolicy"));

// const RudrakshaCalculator = lazy(() => import("./pages/RudrakshaCalculator/RudrakshaCalculator"));

// function App() {
//   return (
//     <CartProvider>
//       <BrowserRouter>
//         <AuthProvider>
//           <LoginOfferPopup />

//           <main id="main-content">
//             <Suspense
//               fallback={
//                 <div className="page-loader">
//                   <p>Loading...</p>
//                 </div>
//               }
//             >
//               <Routes>
//                 <Route path="/" element={<Home />} />

//                 <Route path="/about" element={<About />} />

//                 <Route path="/blog" element={<Blog />} />
//                 <Route path="/blog/:slug" element={<BlogDetails />} />

//                 <Route path="/contact" element={<Contact />} />

//                 <Route path="/terms-and-conditions" element={<Terms />} />
//                 <Route path="/privacy-policy" element={<Privacy />} />
//                 <Route path="/refund-Policy" element={<RefundPolicy />} />
//                 <Route path="/Shipping-Policy" element={<ShippingPolicy />} />

//                 <Route path="/website-disclaimer" element={<Disclaimer />} />
//                 <Route path="/consultation-policy" element={<ConsultationPolicy />} />

//                 <Route path="/faq" element={<Faq />} />

//                 <Route path="/product/:id" element={<ProductDetails />} />
//                 <Route path="/product-on-demand" element={<ProductOnDemand />} />
//                 <Route path="/shop/product-on-demand" element={<ProductOnDemand />} />

//                 <Route path="/shop/:mainCategory" element={<ShopCategoryPage />} />
//                 <Route
//                   path="/shop/:mainCategory/:subCategory"
//                   element={<CategoryProducts />}
//                 />

//                 <Route path="/rashi/:rashi" element={<CategoryProducts />} />

//                 <Route path="/search" element={<SearchResults />} />

//                 <Route
//                   path="/rudraksha-calculator"
//                   element={<RudrakshaCalculator />}
//                 />

//                 <Route
//                   path="/mobile-numerology"
//                   element={<MobileNumerology />}
//                 />

//                 <Route
//                   path="/mobile-numerology-policy"
//                   element={<MobileNumerologyPolicy />}
//                 />

//                 <Route path="/admin/login" element={<AdminLogin />} />
//                 <Route path="/admin/dashboard" element={<AdminDashboard />} />

//                 <Route path="/vaidik-vidhya" element={<VaidikVidhya />} />

//                 <Route path="/consultation" element={<ConsultationHome />} />

//                 <Route
//                   path="/consultation/confirmation"
//                   element={<ConsultationConfirmation />}
//                 />

//                 <Route
//                   path="/consultation/book/:slug"
//                   element={<ConsultationBooking />}
//                 />

//                 <Route
//                   path="/consultation/:category"
//                   element={<ConsultationHome />}
//                 />

//                 <Route
//                   path="/consultation/:category/:slug"
//                   element={<ConsultationService />}
//                 />

//                 <Route
//                   path="/course/:slug/recorded"
//                   element={<RecordedCourse />}
//                 />

//                 <Route path="/adminDashboard" element={<AdminDashboard />} />
//                 <Route path="/adminLogin" element={<AdminLogin />} />

//                 <Route path="/account" element={<Youraccount />} />
//                 <Route path="/login" element={<Login />} />

//                 <Route path="/checkout" element={<Checkout />} />

//                 <Route
//                   path="/order-confirmation"
//                   element={<OrderConfirmation />}
//                 />

//                 <Route
//                   path="/confirm-order/:token"
//                   element={<ConfirmOrder />}
//                 />
//               </Routes>
//             </Suspense>
//           </main>
//         </AuthProvider>
//       </BrowserRouter>
//     </CartProvider>
//   );
// }

// export default App;
