
import PlaceholderImg from "../../components/ProductImage/PlaceholderImg";
import "./GemstonesSection.css";
import { useEffect, useState } from "react";
import { Swiper, SwiperSlide } from "swiper/react";
import { Autoplay, Navigation } from "swiper/modules";
import "swiper/css";
import "swiper/css/navigation";

import ProductCard from "../RudrakshaSection/ProductCard";
import Loader from "../Loader/Loader";
import { getProducts } from "../../api/productApi";
import { getCategories } from "../../api/getCategories";
import API_BASE_URL from "../../config";

const GEMSTONE_CATEGORY_SLUG = "gemstones";

const banners = [
  "https://res.cloudinary.com/dbb2hkjri/image/upload/v1793860341/file_00000000600481fab3cb8c3dbf884e2e_gyeqx6.png",
  "https://res.cloudinary.com/dbb2hkjri/image/upload/v1793860341/file_00000000400081f5b0845cd78e7f3f23_u2ugi1.png",
  "https://res.cloudinary.com/dbb2hkjri/image/upload/v1793860340/file_00000000bfcc81fa9578e080e56b27c6_jpskfq.png",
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

export default function GemstonesSection() {
  const [gemstoneCategory, setGemstoneCategory] = useState(null);
  const [subcategories, setSubcategories] = useState([]);
  const [activeSubcategory, setActiveSubcategory] = useState(null);
  const [products, setProducts] = useState([]);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [loadingProducts, setLoadingProducts] = useState(false);

  // FETCH CATEGORY AND SORT SUBCATEGORIES
  useEffect(() => {
    const fetchGemstoneCategory = async () => {
      try {
        setLoadingCategories(true);

        const result = await getCategories();

        console.log("All Categories:", result);

        if (!result?.success) {
          setGemstoneCategory(null);
          setSubcategories([]);
          return;
        }

        const categories = result?.data || [];

        const gemstones = categories.find(
          (category) =>
            category?.slug?.toLowerCase() ===
            GEMSTONE_CATEGORY_SLUG.toLowerCase()
        );

        console.log("Gemstones Category:", gemstones);

        if (!gemstones) {
          console.error("Gemstones category not found");

          setGemstoneCategory(null);
          setSubcategories([]);
          return;
        }

        setGemstoneCategory(gemstones);

        // SUBCATEGORIES INCLUDED IN CATEGORY API
        if (Array.isArray(gemstones.subcategories)) {
          const sorted = sortSubcategories(
            gemstones.subcategories
          );

          console.log("Sorted Gemstone Subcategories:", sorted);

          setSubcategories(sorted);
        } else {
          // FETCH SUBCATEGORIES SEPARATELY
          const subResponse = await fetch(
            `${API_BASE_URL}/categories/${gemstones.id}/subcategories`
          );

          const subResult = await subResponse.json();

          console.log("Gemstone Subcategories:", subResult);

          if (subResult?.success) {
            const sorted = sortSubcategories(
              subResult.data || []
            );

            console.log("Sorted Gemstone Subcategories:", sorted);

            setSubcategories(sorted);
          } else {
            setSubcategories([]);
          }
        }
      } catch (error) {
        console.error("Gemstone Category API Error:", error);

        setGemstoneCategory(null);
        setSubcategories([]);
      } finally {
        setLoadingCategories(false);
      }
    };

    fetchGemstoneCategory();
  }, []);

  // FETCH ALL GEMSTONE PRODUCTS
  const fetchAllProducts = async (categoryId) => {
    try {
      if (!categoryId) return;

      setLoadingProducts(true);

      const result = await getProducts({
        categoryId,
        page: 1,
        limit: 12,
      });

      console.log("All Gemstone Products:", result);

      if (result?.success) {
        setProducts(result?.data?.products || []);
      } else {
        setProducts([]);
      }
    } catch (error) {
      console.error("Gemstone Products API Error:", error);

      setProducts([]);
    } finally {
      setLoadingProducts(false);
    }
  };

  // FETCH PRODUCTS BY SUBCATEGORY
  const fetchProductsBySubcategory = async (subcategoryId) => {
    try {
      if (!gemstoneCategory?.id || !subcategoryId) return;

      setLoadingProducts(true);

      const result = await getProducts({
        categoryId: gemstoneCategory.id,
        subcategoryId,
        page: 1,
        limit: 12,
      });

      console.log("Products By Subcategory:", result);

      if (result?.success) {
        setProducts(result?.data?.products || []);
      } else {
        setProducts([]);
      }
    } catch (error) {
      console.error("Subcategory Products API Error:", error);

      setProducts([]);
    } finally {
      setLoadingProducts(false);
    }
  };

  // LOAD ALL PRODUCTS WHEN CATEGORY IS READY
  useEffect(() => {
    if (gemstoneCategory?.id) {
      setActiveSubcategory(null);

      fetchAllProducts(gemstoneCategory.id);
    }
  }, [gemstoneCategory]);

  // SUBCATEGORY CLICK
  const handleSubcategoryClick = (subcategory) => {
    if (!subcategory?.id) return;

    setActiveSubcategory(subcategory.id);

    fetchProductsBySubcategory(subcategory.id);
  };

  // ALL GEMSTONES CLICK
  const handleAllClick = () => {
    if (!gemstoneCategory?.id) return;

    setActiveSubcategory(null);

    fetchAllProducts(gemstoneCategory.id);
  };

  return (
    <section className="gemstones-section">
      <div className="container">

        <div className="section-top">
          <h2>Buy 100% Original Gemstones</h2>

          <div className="tabs">

            {/* ALL GEMSTONES */}
            <button
              type="button"
              className={
                activeSubcategory === null ? "active" : ""
              }
              onClick={handleAllClick}
              disabled={
                loadingCategories || !gemstoneCategory
              }
            >
              All Gemstones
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
              autoplay={{
                delay: 3000,
                disableOnInteraction: false,
              }}
              loop
            >
              {banners.map((image, index) => (
                <SwiperSlide key={index}>
                  <PlaceholderImg slot="gemstone-section"
                    src={image}
                    alt="Gemstones"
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
                  label="Loading gemstones..."
                  size={56}
                />
              </div>
            ) : products.length === 0 ? (
              <div className="loading">
                No gemstones found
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
