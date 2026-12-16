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

const SHALIGRAM_CATEGORY_SLUG = "shaligram";

const banners = [
  "https://res.cloudinary.com/yi3u1mel/image/upload/v1793373869/1000457612.webp",
  "https://res.cloudinary.com/yi3u1mel/image/upload/v1793373870/1000457614.webp",
  "https://res.cloudinary.com/yi3u1mel/image/upload/v1793373869/1000457613.webp",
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

export default function Shaligram() {
  const [shaligramCategory, setShaligramCategory] = useState(null);
  const [subcategories, setSubcategories] = useState([]);
  const [activeSubcategory, setActiveSubcategory] = useState(null);
  const [products, setProducts] = useState([]);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [loadingProducts, setLoadingProducts] = useState(false);

  // FETCH CATEGORY AND SORT SUBCATEGORIES
  useEffect(() => {
    const fetchShaligramCategory = async () => {
      try {
        setLoadingCategories(true);

        const result = await getCategories();

        console.log("All Categories:", result);

        if (!result?.success) {
          setShaligramCategory(null);
          setSubcategories([]);
          return;
        }

        const categories = result?.data || [];

        const shaligram = categories.find(
          (category) =>
            category?.slug?.toLowerCase() ===
            SHALIGRAM_CATEGORY_SLUG.toLowerCase()
        );

        console.log("Shaligram Category:", shaligram);

        if (!shaligram) {
          console.error("Shaligram category not found");

          setShaligramCategory(null);
          setSubcategories([]);
          return;
        }

        setShaligramCategory(shaligram);

        // SUBCATEGORIES ALREADY INCLUDED IN CATEGORY API
        if (Array.isArray(shaligram.subcategories)) {
          const sorted = sortSubcategories(
            shaligram.subcategories
          );

          console.log("Sorted Shaligram Subcategories:", sorted);

          setSubcategories(sorted);
        } else {
          // FETCH SUBCATEGORIES SEPARATELY
          const subResponse = await fetch(
            `${API_BASE_URL}/categories/${shaligram.id}/subcategories`
          );

          const subResult = await subResponse.json();

          console.log("Shaligram Subcategories:", subResult);

          if (subResult?.success) {
            const sorted = sortSubcategories(
              subResult.data || []
            );

            console.log("Sorted Shaligram Subcategories:", sorted);

            setSubcategories(sorted);
          } else {
            setSubcategories([]);
          }
        }
      } catch (error) {
        console.error("Shaligram Category API Error:", error);

        setShaligramCategory(null);
        setSubcategories([]);
      } finally {
        setLoadingCategories(false);
      }
    };

    fetchShaligramCategory();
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

      console.log("All Shaligram Products:", result);

      if (result?.success) {
        setProducts(result?.data?.products || []);
      } else {
        setProducts([]);
      }
    } catch (error) {
      console.error("Shaligram Products API Error:", error);

      setProducts([]);
    } finally {
      setLoadingProducts(false);
    }
  };

  // FETCH PRODUCTS BY SUBCATEGORY
  const fetchProductsBySubcategory = async (subcategoryId) => {
    try {
      if (!shaligramCategory?.id || !subcategoryId) {
        return;
      }

      setLoadingProducts(true);

      const result = await getProducts({
        categoryId: shaligramCategory.id,
        subcategoryId,
        page: 1,
        limit: 12,
      });

      console.log("Shaligram Products By Subcategory:", result);

      if (result?.success) {
        setProducts(result?.data?.products || []);
      } else {
        setProducts([]);
      }
    } catch (error) {
      console.error("Shaligram Subcategory Products API Error:", error);

      setProducts([]);
    } finally {
      setLoadingProducts(false);
    }
  };

  // LOAD ALL PRODUCTS WHEN CATEGORY IS READY
  useEffect(() => {
    if (shaligramCategory?.id) {
      setActiveSubcategory(null);

      fetchAllProducts(shaligramCategory.id);
    }
  }, [shaligramCategory]);

  // SUBCATEGORY CLICK
  const handleSubcategoryClick = (subcategory) => {
    if (!subcategory?.id) return;

    setActiveSubcategory(subcategory.id);

    fetchProductsBySubcategory(subcategory.id);
  };

  // ALL SHALIGRAM CLICK
  const handleAllClick = () => {
    if (!shaligramCategory?.id) return;

    setActiveSubcategory(null);

    fetchAllProducts(shaligramCategory.id);
  };

  return (
    <section className="rudraksha-section">
      <div className="container">

        <div className="section-top">
          <h2>Buy 100% Shaligram</h2>

          <div className="tabs">

            {/* ALL SHALIGRAM */}
            <button
              type="button"
              className={
                activeSubcategory === null ? "active" : ""
              }
              onClick={handleAllClick}
              disabled={
                loadingCategories || !shaligramCategory
              }
            >
              All Shaligram
            </button>

            {/* SORTED API SUBCATEGORIES */}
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

          {/* LEFT BANNER */}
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
                  <PlaceholderImg slot="shaligram-section"
                    src={image}
                    alt="Shaligram"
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
                  label="Loading Shaligrams..."
                  size={56}
                />
              </div>
            ) : products.length === 0 ? (
              <div className="loading">
                No Shaligram products found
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
