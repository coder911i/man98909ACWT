

// import { useEffect, useState } from "react";
// import { Swiper, SwiperSlide } from "swiper/react";
// import { Autoplay, Navigation } from "swiper/modules";

// import "swiper/css";
// import "swiper/css/navigation";

// import ProductCard from "../RudrakshaSection/ProductCard";
// import Loader from "../Loader/Loader";
// import { getProducts } from "../../api/productApi";
// import { getCategories } from "../../api/getCategories";
// import API_BASE_URL from "../../config";
// const VASTU_CATEGORY_SLUG = "vastu-products";

// const banners = [
//   "https://res.cloudinary.com/dbb2hkjri/image/upload/v1793861031/file_0000000096a481fa8856402d25dbc054_npjfp3.png",
//   "https://res.cloudinary.com/dbb2hkjri/image/upload/v1793861033/file_000000009c4881fabd60ed78e7abe1dd_hpyukm.png",
//   "https://res.cloudinary.com/dbb2hkjri/image/upload/v1793861033/file_00000000f4c881faa9769125784d412f_h942d8.png",
// ];

// export default function VastuProductsSection() {
//   const [vastuCategory, setVastuCategory] = useState(null);

//   const [subcategories, setSubcategories] = useState([]);

//   const [activeSubcategory, setActiveSubcategory] = useState(null);

//   const [products, setProducts] = useState([]);

//   const [loadingCategories, setLoadingCategories] = useState(true);

//   const [loadingProducts, setLoadingProducts] = useState(false);

//   useEffect(() => {
//     const fetchVastuCategory = async () => {
//       try {
//         setLoadingCategories(true);

//         // GET ALL CATEGORIES
//         const result = await getCategories();

//         console.log("All Categories:", result);

//         if (!result?.success) {
//           setVastuCategory(null);
//           setSubcategories([]);

//           return;
//         }

//         const categories = result?.data || [];

//         const vastu = categories.find(
//           (category) =>
//             category?.slug?.toLowerCase() === VASTU_CATEGORY_SLUG.toLowerCase(),
//         );

//         console.log("Vastu Category:", vastu);

//         if (!vastu) {
//           console.error("Vastu category not found");

//           setVastuCategory(null);
//           setSubcategories([]);

//           return;
//         }

//         setVastuCategory(vastu);

//         if (Array.isArray(vastu.subcategories)) {
//           setSubcategories(vastu.subcategories);
//         } else {
//           const subResponse = await fetch(
//             `${API_BASE_URL}/categories/${vastu.id}/subcategories`,
//           );

//           const subResult = await subResponse.json();

//           console.log("Vastu Subcategories:", subResult);

//           if (subResult?.success) {
//             setSubcategories(subResult.data || []);
//           } else {
//             setSubcategories([]);
//           }
//         }
//       } catch (error) {
//         console.error("Vastu Category API Error:", error);

//         setVastuCategory(null);
//         setSubcategories([]);
//       } finally {
//         setLoadingCategories(false);
//       }
//     };

//     fetchVastuCategory();
//   }, []);

//   const fetchAllProducts = async (categoryId) => {
//     try {
//       if (!categoryId) return;

//       setLoadingProducts(true);

//       const result = await getProducts({
//         categoryId: categoryId,

//         page: 1,

//         limit: 12,
//       });

//       console.log("All Vastu Products:", result);

//       if (result?.success) {
//         setProducts(result?.data?.products || []);
//       } else {
//         setProducts([]);
//       }
//     } catch (error) {
//       console.error("Vastu Products API Error:", error);

//       setProducts([]);
//     } finally {
//       setLoadingProducts(false);
//     }
//   };

//   const fetchProductsBySubcategory = async (subcategoryId) => {
//     try {
//       if (!vastuCategory?.id || !subcategoryId) {
//         return;
//       }

//       setLoadingProducts(true);

//       const result = await getProducts({
//         categoryId: vastuCategory.id,

//         subcategoryId: subcategoryId,

//         page: 1,

//         limit: 12,
//       });

//       console.log("Vastu Products By Subcategory:", result);

//       if (result?.success) {
//         setProducts(result?.data?.products || []);
//       } else {
//         setProducts([]);
//       }
//     } catch (error) {
//       console.error("Vastu Subcategory Products API Error:", error);

//       setProducts([]);
//     } finally {
//       setLoadingProducts(false);
//     }
//   };

//   useEffect(() => {
//     if (vastuCategory?.id) {
//       setActiveSubcategory(null);

//       fetchAllProducts(vastuCategory.id);
//     }
//   }, [vastuCategory]);

//   const handleSubcategoryClick = (subcategory) => {
//     if (!subcategory?.id) return;

//     setActiveSubcategory(subcategory.id);

//     fetchProductsBySubcategory(subcategory.id);
//   };

//   const handleAllClick = () => {
//     if (!vastuCategory?.id) return;

//     setActiveSubcategory(null);

//     fetchAllProducts(vastuCategory.id);
//   };

//   return (
//     <section className="rudraksha-section">
//       <div className="container">
//         <div className="section-top">
//           <h2>Buy Premium Vastu Shashtra Products</h2>

//           <div className="tabs">
//             {/* ALL VASTU */}

//             <button
//               type="button"
//               className={activeSubcategory === null ? "active" : ""}
//               onClick={handleAllClick}
//               disabled={loadingCategories || !vastuCategory}
//             >
//               All Vastu Products
//             </button>

//             {/* API SUBCATEGORIES */}

//             {!loadingCategories &&
//               subcategories.map((subcategory) => (
//                 <button
//                   type="button"
//                   key={subcategory.id}
//                   className={
//                     activeSubcategory === subcategory.id ? "active" : ""
//                   }
//                   onClick={() => handleSubcategoryClick(subcategory)}
//                 >
//                   {subcategory.name}
//                 </button>
//               ))}
//           </div>
//         </div>

//         <div className="section-content">
//           <div className="left-banner">
//             <Swiper
//               modules={[Autoplay]}
//               loop
//               autoplay={{
//                 delay: 3000,
//                 disableOnInteraction: false,
//               }}
//             >
//               {banners.map((image, index) => (
//                 <SwiperSlide key={index}>
//                   <PlaceholderImg slot="vastu-section" src={image} alt="Vastu Products" />
//                 </SwiperSlide>
//               ))}
//             </Swiper>
//           </div>

//           <div className="right-products">
//             {loadingCategories || loadingProducts ? (
//               <div className="loading">
//                 <Loader label="Loading Vastu products..." size={56} />
//               </div>
//             ) : products.length === 0 ? (
//               <div className="loading">No Vastu products found</div>
//             ) : (
//               <Swiper
//                 modules={[Navigation, Autoplay]}
//                 navigation
//                 loop={products.length > 3}
//                 spaceBetween={10}
//                 slidesPerView={3}
//                 breakpoints={{
//                   0: {
//                     slidesPerView: 2,
//                     spaceBetween: 10,
//                   },

//                   576: {
//                     slidesPerView: 2,
//                     spaceBetween: 12,
//                   },

//                   768: {
//                     slidesPerView: 2,
//                     spaceBetween: 15,
//                   },

//                   1200: {
//                     slidesPerView: 3,
//                     spaceBetween: 20,
//                   },
//                 }}
//               >
//                 {products.map((product) => (
//                   <SwiperSlide key={product.id}>
//                     <ProductCard product={product} />
//                   </SwiperSlide>
//                 ))}
//               </Swiper>
//             )}
//           </div>
//         </div>
//       </div>
//     </section>
//   );
// }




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

const VASTU_CATEGORY_SLUG = "vastu-products";

const banners = [
  "https://res.cloudinary.com/dbb2hkjri/image/upload/v1793861031/file_0000000096a481fa8856402d25dbc054_npjfp3.png",
  "https://res.cloudinary.com/dbb2hkjri/image/upload/v1793861033/file_000000009c4881fabd60ed78e7abe1dd_hpyukm.png",
  "https://res.cloudinary.com/dbb2hkjri/image/upload/v1793861033/file_00000000f4c881faa9769125784d412f_h942d8.png",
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

export default function VastuProductsSection() {
  const [vastuCategory, setVastuCategory] = useState(null);
  const [subcategories, setSubcategories] = useState([]);
  const [activeSubcategory, setActiveSubcategory] = useState(null);

  const [products, setProducts] = useState([]);

  const [loadingCategories, setLoadingCategories] = useState(true);
  const [loadingProducts, setLoadingProducts] = useState(false);

  // FETCH CATEGORY AND SORT SUBCATEGORIES
  useEffect(() => {
    const fetchVastuCategory = async () => {
      try {
        setLoadingCategories(true);

        const result = await getCategories();

        console.log("All Categories:", result);

        if (!result?.success) {
          setVastuCategory(null);
          setSubcategories([]);
          return;
        }

        const categories = result?.data || [];

        const vastu = categories.find(
          (category) =>
            category?.slug?.toLowerCase() ===
            VASTU_CATEGORY_SLUG.toLowerCase()
        );

        console.log("Vastu Category:", vastu);

        if (!vastu) {
          console.error("Vastu category not found");

          setVastuCategory(null);
          setSubcategories([]);
          return;
        }

        setVastuCategory(vastu);

        // CATEGORY SUBCATEGORIES
        if (
          Array.isArray(vastu.subcategories) &&
          vastu.subcategories.length > 0
        ) {
          const sorted = sortSubcategories(
            vastu.subcategories
          );

          console.log("Sorted Vastu Subcategories:", sorted);

          setSubcategories(sorted);
        } else {
          // FETCH SUBCATEGORIES FROM SEPARATE API
          const subResponse = await fetch(
            `${API_BASE_URL}/categories/${vastu.id}/subcategories`
          );

          if (!subResponse.ok) {
            throw new Error("Failed to fetch Vastu subcategories");
          }

          const subResult = await subResponse.json();

          console.log("Vastu Subcategories API:", subResult);

          if (subResult?.success) {
            const sorted = sortSubcategories(
              subResult.data || []
            );

            console.log("Sorted Vastu Subcategories:", sorted);

            setSubcategories(sorted);
          } else {
            setSubcategories([]);
          }
        }
      } catch (error) {
        console.error("Vastu Category API Error:", error);

        setVastuCategory(null);
        setSubcategories([]);
      } finally {
        setLoadingCategories(false);
      }
    };

    fetchVastuCategory();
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

      console.log("All Vastu Products:", result);

      if (result?.success) {
        setProducts(result?.data?.products || []);
      } else {
        setProducts([]);
      }
    } catch (error) {
      console.error("Vastu Products API Error:", error);
      setProducts([]);
    } finally {
      setLoadingProducts(false);
    }
  };

  // FETCH PRODUCTS BY SUBCATEGORY
  const fetchProductsBySubcategory = async (subcategoryId) => {
    try {
      if (!vastuCategory?.id || !subcategoryId) return;

      setLoadingProducts(true);

      const result = await getProducts({
        categoryId: vastuCategory.id,
        subcategoryId,
        page: 1,
        limit: 12,
      });

      console.log("Vastu Products By Subcategory:", result);

      if (result?.success) {
        setProducts(result?.data?.products || []);
      } else {
        setProducts([]);
      }
    } catch (error) {
      console.error(
        "Vastu Subcategory Products API Error:",
        error
      );

      setProducts([]);
    } finally {
      setLoadingProducts(false);
    }
  };

  // LOAD ALL PRODUCTS AFTER CATEGORY FETCH
  useEffect(() => {
    if (vastuCategory?.id) {
      setActiveSubcategory(null);
      fetchAllProducts(vastuCategory.id);
    }
  }, [vastuCategory]);

  // SUBCATEGORY CLICK
  const handleSubcategoryClick = (subcategory) => {
    if (!subcategory?.id) return;

    setActiveSubcategory(subcategory.id);
    fetchProductsBySubcategory(subcategory.id);
  };

  // ALL PRODUCTS CLICK
  const handleAllClick = () => {
    if (!vastuCategory?.id) return;

    setActiveSubcategory(null);
    fetchAllProducts(vastuCategory.id);
  };

  return (
    <section className="rudraksha-section">
      <div className="container">
        <div className="section-top">
          <h2>Buy Premium Vastu Shashtra Products</h2>

          <div className="tabs">
            {/* ALL VASTU */}

            <button
              type="button"
              className={
                activeSubcategory === null ? "active" : ""
              }
              onClick={handleAllClick}
              disabled={loadingCategories || !vastuCategory}
            >
              All Vastu Products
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
                  <PlaceholderImg slot="vastu-section" src={image} alt="Vastu Products" />
                </SwiperSlide>
              ))}
            </Swiper>
          </div>

          {/* RIGHT PRODUCTS */}

          <div className="right-products">
            {loadingCategories || loadingProducts ? (
              <div className="loading">
                <Loader
                  label="Loading Vastu products..."
                  size={56}
                />
              </div>
            ) : products.length === 0 ? (
              <div className="loading">
                No Vastu products found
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
