import { useEffect, useState } from "react";
import { Swiper, SwiperSlide } from "swiper/react";
import PlaceholderImg from "../../components/ProductImage/PlaceholderImg";
import { Autoplay, Navigation } from "swiper/modules";

import "swiper/css";
import "swiper/css/navigation";

import ProductCard from "../RudrakshaSection/ProductCard";
import Loader from "../Loader/Loader";

import { getProducts } from "../../api/productApi";
import { getCategories } from "../../api/getCategories";
import API_BASE_URL from "../../config";

const SHANKH_CATEGORY_SLUG = "shankh-sea-shells";

const banners = [
  "https://res.cloudinary.com/dbb2hkjri/image/upload/v1793860341/file_00000000a438820a9876ed73ec4c1c88_kslwtt.png",
  "https://res.cloudinary.com/dbb2hkjri/image/upload/v1793860344/file_000000006aa8820a89e444caf2c30629_r1mob8.png",
  "https://res.cloudinary.com/dbb2hkjri/image/upload/v1793860342/file_00000000e3fc824696f7421e2f70f9c9_qsmp4j.png",
];

// OLD TO NEW SUBCATEGORY ORDER
const sortSubcategories = (items = []) => {
  return [...items].sort((a, b) => {
    const dateA = new Date(a.createdAt).getTime();
    const dateB = new Date(b.createdAt).getTime();

    const validA = Number.isFinite(dateA);
    const validB = Number.isFinite(dateB);

    if (!validA && !validB) return 0;
    if (!validA) return 1;
    if (!validB) return -1;

    return dateA - dateB;
  });
};

export default function ShankhSeaShellsSection() {
  const [shankhCategory, setShankhCategory] = useState(null);
  const [subcategories, setSubcategories] = useState([]);
  const [activeSubcategory, setActiveSubcategory] = useState(null);

  const [products, setProducts] = useState([]);

  const [loadingCategories, setLoadingCategories] = useState(true);
  const [loadingProducts, setLoadingProducts] = useState(false);

  // FETCH CATEGORY AND SORT SUBCATEGORIES
  useEffect(() => {
    const fetchShankhCategory = async () => {
      try {
        setLoadingCategories(true);

        const result = await getCategories();

        console.log("All Categories:", result);

        if (!result?.success) {
          setShankhCategory(null);
          setSubcategories([]);
          return;
        }

        const categories = result?.data || [];

        const shankh = categories.find(
          (category) =>
            category?.slug?.toLowerCase() ===
            SHANKH_CATEGORY_SLUG.toLowerCase()
        );

        console.log("Shankh Category:", shankh);

        if (!shankh) {
          console.error("Shankh & Sea Shells category not found");

          setShankhCategory(null);
          setSubcategories([]);
          return;
        }

        setShankhCategory(shankh);

        // CATEGORY SUBCATEGORIES
        if (
          Array.isArray(shankh.subcategories) &&
          shankh.subcategories.length > 0
        ) {
          const sorted = sortSubcategories(
            shankh.subcategories
          );

          console.log("Sorted Shankh Subcategories:", sorted);

          setSubcategories(sorted);
        } else {
          // FETCH SUBCATEGORIES FROM SEPARATE API
          const subResponse = await fetch(
            `${API_BASE_URL}/categories/${shankh.id}/subcategories`
          );

          if (!subResponse.ok) {
            throw new Error(
              "Failed to fetch Shankh subcategories"
            );
          }

          const subResult = await subResponse.json();

          console.log("Shankh Subcategories API:", subResult);

          if (subResult?.success) {
            const sorted = sortSubcategories(
              subResult.data || []
            );

            console.log(
              "Sorted Shankh Subcategories:",
              sorted
            );

            setSubcategories(sorted);
          } else {
            setSubcategories([]);
          }
        }
      } catch (error) {
        console.error("Shankh Category API Error:", error);

        setShankhCategory(null);
        setSubcategories([]);
      } finally {
        setLoadingCategories(false);
      }
    };

    fetchShankhCategory();
  }, []);

  // FETCH ALL PRODUCTS
  const fetchAllProducts = async (categoryId) => {
    try {
      if (!categoryId) return;

      setLoadingProducts(true);

      const result = await getProducts({
        categoryId,
        page: 1,
        limit: 12,
      });

      console.log("All Shankh Products:", result);

      if (result?.success) {
        setProducts(result?.data?.products || []);
      } else {
        setProducts([]);
      }
    } catch (error) {
      console.error("Shankh Products API Error:", error);
      setProducts([]);
    } finally {
      setLoadingProducts(false);
    }
  };

  // FETCH PRODUCTS BY SUBCATEGORY
  const fetchProductsBySubcategory = async (subcategoryId) => {
    try {
      if (!shankhCategory?.id || !subcategoryId) return;

      setLoadingProducts(true);

      const result = await getProducts({
        categoryId: shankhCategory.id,
        subcategoryId,
        page: 1,
        limit: 12,
      });

      console.log(
        "Shankh Products By Subcategory:",
        result
      );

      if (result?.success) {
        setProducts(result?.data?.products || []);
      } else {
        setProducts([]);
      }
    } catch (error) {
      console.error(
        "Shankh Subcategory Products API Error:",
        error
      );

      setProducts([]);
    } finally {
      setLoadingProducts(false);
    }
  };

  // LOAD ALL PRODUCTS AFTER CATEGORY FETCH
  useEffect(() => {
    if (shankhCategory?.id) {
      setActiveSubcategory(null);
      fetchAllProducts(shankhCategory.id);
    }
  }, [shankhCategory]);

  // SUBCATEGORY CLICK
  const handleSubcategoryClick = (subcategory) => {
    if (!subcategory?.id) return;

    setActiveSubcategory(subcategory.id);

    fetchProductsBySubcategory(subcategory.id);
  };

  // ALL PRODUCTS CLICK
  const handleAllClick = () => {
    if (!shankhCategory?.id) return;

    setActiveSubcategory(null);

    fetchAllProducts(shankhCategory.id);
  };

  return (
    <section className="rudraksha-section">
      <div className="container">
        <div className="section-top">
          <h2>Buy 100% Shankh & Sea Shells</h2>

          <div className="tabs">
            {/* ALL SHANKH */}

            <button
              type="button"
              className={
                activeSubcategory === null ? "active" : ""
              }
              onClick={handleAllClick}
              disabled={loadingCategories || !shankhCategory}
            >
              All Shankh & Sea Shells
            </button>

            {/* OLD TO NEW SORTED SUBCATEGORIES */}

            {!loadingCategories &&
              subcategories.map((subcategory) => (
                <button
                  type="button"
                  key={subcategory.id}
                  className={
                    activeSubcategory === subcategory.id
                      ? "active"
                      : ""
                  }
                  onClick={() =>
                    handleSubcategoryClick(subcategory)
                  }
                >
                  {subcategory.name}
                </button>
              ))}
          </div>
        </div>

        <div className="section-content">
          {/* LEFT BANNER SLIDER */}

          <div className="left-banner">
            <Swiper
              modules={[Autoplay]}
              loop
              autoplay={{
                delay: 3000,
                disableOnInteraction: false,
              }}
            >
              {banners.map((image, index) => (
                <SwiperSlide key={index}>
                  <PlaceholderImg slot="conch-section"
                    src={image}
                    alt="Shankh & Sea Shells"
                  />
                </SwiperSlide>
              ))}
            </Swiper>
          </div>

          {/* RIGHT PRODUCTS */}

          <div className="right-products">
            {loadingCategories || loadingProducts ? (
              <div className="loading">
                <Loader
                  label="Loading Shankh & Sea Shells..."
                  size={56}
                />
              </div>
            ) : products.length === 0 ? (
              <div className="loading">
                No Shankh & Sea Shells products found
              </div>
            ) : (
              <Swiper
                modules={[Navigation, Autoplay]}
                navigation
                loop={products.length > 3}
                spaceBetween={10}
                slidesPerView={3}
                breakpoints={{
                  0: {
                    slidesPerView: 2,
                    spaceBetween: 10,
                  },
                  576: {
                    slidesPerView: 2,
                    spaceBetween: 12,
                  },
                  768: {
                    slidesPerView: 2,
                    spaceBetween: 15,
                  },
                  1200: {
                    slidesPerView: 3,
                    spaceBetween: 20,
                  },
                }}
              >
                {products.map((product) => (
                  <SwiperSlide key={product.id}>
                    <ProductCard product={product} />
                  </SwiperSlide>
                ))}
              </Swiper>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
