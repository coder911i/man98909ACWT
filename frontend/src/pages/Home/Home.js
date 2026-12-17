import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Header from "../../components/Header/Header";
import Footer from "../../components/Footer/Footer";
import { FiHeadphones } from "react-icons/fi";
import { Link } from "react-router-dom";
import Hero3D from "../../components/Hero3D/Hero3D";

import "./Home.css";
import FAQSection from "../../pages/Home/FAQSection";
import RashiSection from "../../pages/Home/RashiSection";
import CategorySection from "../../pages/Home/CategorySection";
import RudrakshaSection from "../../components/RudrakshaSection/RudrakshaSection";
import GemstonesSection from "../../components/GemstonesSection/GemstonesSection";
import ConchShellSection from "../../components/ConchShellSection/ConchShellSection";
import CrystalsSection from "../../components/CrystalsSection/CrystalsSection";
import VastuProductsSection from "../../components/VastuProductsSection/VastuProductsSection";
import TulsiSection from "../../components/TulsiSection/TulsiSection";
import PoojaEssentialsSection from "../../components/PoojaEssentialsSection/PoojaEssentialsSection";
import Shaligram from "../../components/shaligram/shaligram";
import ShivlingSection from "../../components/ShivlingSection/shivlingSection";
import SacredCommunity from "../../pages/Home/SacredCommunity";
import Reviews from "../../components/Reviews/Reviews";
import PerfumeSection from "../../components/PerfumeSection/PerfumeSection";
import CategoryGate from "../../components/CategoryGate/CategoryGate";
import BlogData from "../../pages/Home/BlogData";
import { Helmet } from "react-helmet-async";
import BASE_URL from "../../config";
import { getTopRatedProducts } from "../../api/productApi";

const Home = () => {
  const navigate = useNavigate();
  const [perfumeProducts, setPerfumeProducts] = useState([]);
  const [loadingPerfumes, setLoadingPerfumes] = useState(true);
  const [perfumeError, setPerfumeError] = useState("");

  const getImageSrc = (url) => {
    if (!url) return "/placeholder.png";
    if (/^https?:\/\//.test(url)) return url;
    return `${BASE_URL.replace(/\/api\/v1\/?$/, "")}${url}`;
  };

  useEffect(() => {
    const controller = new AbortController();
    const fetchProducts = async () => {
      try {
        setLoadingPerfumes(true);
        setPerfumeError("");
        const products = await getTopRatedProducts({
          limit: 20,
          signal: controller.signal,
        });
        setPerfumeProducts(products);
      } catch (error) {
        if (error?.name === "AbortError") return;
        console.error("Top rated products API Error:", error);
        setPerfumeError(error.message || "Products could not be loaded.");
      } finally {
        if (!controller.signal.aborted) setLoadingPerfumes(false);
      }
    };
    fetchProducts();
    return () => controller.abort();
  }, []);

  return (
    <>
      <Helmet>
        <title>Authentic Rudraksha & Gemstones | AstroLogical Solutions</title>
        <meta
          name="description"
          content="Discover authentic Rudraksha, gemstones, healing crystals, Vastu products, Yantras & more. Shop trusted spiritual products for a balanced, mindful life today."
        />
        <link rel="canonical" href="https://astrologicalsolutions.in/" />
        <meta name="robots" content="index, follow, max-image-preview:large" />
        <meta property="og:title" content="Authentic Rudraksha & Gemstones | AstroLogical Solutions" />
        <meta
          property="og:description"
          content="Discover authentic Rudraksha, gemstones, healing crystals, Vastu products, Yantras & more."
        />
        <meta property="og:url" content="https://astrologicalsolutions.in/" />
        <meta property="og:type" content="website" />
        <meta property="og:site_name" content="Astro Logical Solutions" />
        <meta
          property="og:image"
          content="https://astrologicalsolutions.in/og/homepage-banner.jpg"
        />
        <meta property="og:image:alt" content="Authentic Rudraksha, gemstones and spiritual products" />
        <meta property="og:locale" content="en_IN" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content="Authentic Rudraksha & Gemstones | AstroLogical Solutions" />
        <meta name="twitter:description" content="Discover authentic Rudraksha, gemstones, healing crystals and more." />
        <meta name="twitter:image" content="https://astrologicalsolutions.in/og/homepage-banner.jpg" />
        <script type="application/ld+json">
          {JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Organization",
            "@id": "https://astrologicalsolutions.in/#organization",
            name: "Astro Logical Solutions",
            url: "https://astrologicalsolutions.in/",
            logo: "https://astrologicalsolutions.in/static/media/Logo-New.781e0d31c7c6d2020df4.png",
            image: "https://astrologicalsolutions.in/static/media/Logo-New.781e0d31c7c6d2020df4.png",
            telephone: "+91-9690513751",
            address: {
              "@type": "PostalAddress",
              streetAddress: "Shiva Aangan, Bachan Singh Colony, Lane No. 9",
              addressLocality: "Muzaffarnagar",
              addressRegion: "Uttar Pradesh",
              postalCode: "251001",
              addressCountry: "IN",
            },
            sameAs: [
              "https://www.facebook.com/astrologicalsolutions77",
              "https://www.instagram.com/astro_logical_solutions/",
            ],
          })}
        </script>
        <script type="application/ld+json">
          {JSON.stringify({
            "@context": "https://schema.org",
            "@type": "WebSite",
            "@id": "https://astrologicalsolutions.in/#website",
            url: "https://astrologicalsolutions.in/",
            name: "Astro Logical Solutions",
            potentialAction: {
              "@type": "SearchAction",
              target: "https://astrologicalsolutions.in/search?q={search_term_string}",
              "query-input": "required name=search_term_string",
            },
          })}
        </script>
      </Helmet>

      <Header />

      {/* Cinematic 3D hero replaces 2D slider */}
      <Hero3D />

      <main className="home-body section">
        <CategorySection />
        <CategoryGate slugs={["rudraksha"]}>
          <RudrakshaSection />
        </CategoryGate>
        <CategoryGate slugs={["shivling"]}>
          <ShivlingSection />
        </CategoryGate>
        <CategoryGate slugs={["shankh-sea-shells"]}>
          <ConchShellSection />
        </CategoryGate>
        <CategoryGate slugs={["shaligram"]}>
          <Shaligram />
        </CategoryGate>
        <CategoryGate slugs={["gemstones"]}>
          <GemstonesSection />
        </CategoryGate>
        <CategoryGate slugs={["shop-by-astrology"]}>
          <RashiSection />
        </CategoryGate>
        <CategoryGate slugs={["crystals"]}>
          <CrystalsSection />
        </CategoryGate>
        <CategoryGate slugs={["vastu-products"]}>
          <VastuProductsSection />
        </CategoryGate>
        <CategoryGate slugs={["pooja"]}>
          <PoojaEssentialsSection />
        </CategoryGate>

        <section className="best-selling surface-elevated">
          <div className="container">
            <div className="section-header">
              <h2 className="section-title">Our Product Collection</h2>
            </div>

            {loadingPerfumes ? (
              <p className="sr-only">Loading products…</p>
            ) : perfumeError ? (
              <p className="text-muted">{perfumeError}</p>
            ) : perfumeProducts.length === 0 ? (
              <p className="text-muted">No products available.</p>
            ) : (
              <div className="product-slider-wrapper">
                <button
                  className="slider-arrow prev-arrow"
                  onClick={() =>
                    document.querySelector(".product-slider")?.scrollBy({
                      left: -280,
                      behavior: "smooth",
                    })
                  }
                  aria-label="Previous products"
                >
                  &#10094;
                </button>
                <div className="product-slider">
                  {perfumeProducts.map((item) => (
                    <div className="product-card card" key={item.id}>
                      <img
                        src={getImageSrc(
                          item.images?.find((img) => img?.isPrimary)?.imageUrl ||
                            item.images?.[0]?.imageUrl,
                        )}
                        alt={item.name || "Product"}
                        className="product-card-image"
                        loading="lazy"
                      />
                      <div className="card-content">
                        <h4 className="card-title">{item.name || item.title}</h4>
                        {item.reviewSummary?.totalReviews > 0 && (
                          <p className="card-rating">
                            <span aria-hidden="true">★</span>{" "}
                            {Number(item.reviewSummary.averageRating).toFixed(1)}
                            <span className="card-rating-count">
                              {" (" + item.reviewSummary.totalReviews + ")"}
                            </span>
                          </p>
                        )}
                        <h5 className="card-price">
                          ₹{Number(item.price || 0).toLocaleString("en-IN")}
                        </h5>
                        <button
                          className="btn btn-primary btn-full"
                          onClick={() =>
                            navigate(`/product/${item.slug || item.id}`)
                          }
                        >
                          View Product
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                <button
                  className="slider-arrow next-arrow"
                  onClick={() =>
                    document.querySelector(".product-slider")?.scrollBy({
                      left: 280,
                      behavior: "smooth",
                    })
                  }
                  aria-label="Next products"
                >
                  &#10095;
                </button>
              </div>
            )}
          </div>
        </section>

        <CategoryGate slugs={["perfumes"]}>
          <PerfumeSection />
        </CategoryGate>
        <CategoryGate slugs={["tulsi"]}>
          <TulsiSection />
        </CategoryGate>

        <Reviews showPhotos={false} />
        <BlogData />
        <FAQSection />
        <SacredCommunity />

        <section className="support-section surface-elevated">
          <div className="support-content container">
            <h2>Need Support? Get Consultation Now!</h2>
            <p>Need to chat with us? We are happy to assist you.</p>
            <Link to="/contact" className="btn btn-gold">
              <FiHeadphones /> Get Support
            </Link>
          </div>
        </section>
      </main>

      <Footer />
    </>
  );
};

export default Home;
