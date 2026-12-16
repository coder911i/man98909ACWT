// import { useEffect, useState } from "react";
// import { Swiper, SwiperSlide } from "swiper/react";
// import { Navigation, Autoplay } from "swiper/modules";
// import "swiper/css";
// import "swiper/css/navigation";
// import ProductCard from "../RudrakshaSection/ProductCard";
// import Loader from "../Loader/Loader";
// import { getProducts } from "../../api/productApi";
// import { getCategories } from "../../api/getCategories";
// import API_BASE_URL from "../../config";
// const POOJA_CATEGORY_SLUG = "pooja";
// const banners = [
//   "https://res.cloudinary.com/dbb2hkjri/image/upload/v1793861032/file_00000000202c8230a8526937700f66ae_ielqvw.png",
//   "https://res.cloudinary.com/dbb2hkjri/image/upload/v1793861032/file_00000000e8a082118b58fbc91ffb122c_k8zlis.png",
//   "https://res.cloudinary.com/dbb2hkjri/image/upload/v1793861035/file_0000000064dc81f5ab1c05f6a00198d9_lsgfmo.png",
// ];

// export default function PoojaSection() {
//   const [poojaCategory, setPoojaCategory] =
//     useState(null);

//   const [subcategories, setSubcategories] =
//     useState([]);

//   const [activeSubcategory, setActiveSubcategory] =
//     useState(null);

//   const [products, setProducts] =
//     useState([]);

//   const [loadingCategories, setLoadingCategories] =
//     useState(true);

//   const [loadingProducts, setLoadingProducts] =
//     useState(false);

//   useEffect(() => {

//     const fetchPoojaCategory = async () => {

//       try {

//         setLoadingCategories(true);

//         // GET ALL CATEGORIES
//         const result = await getCategories();

//         console.log(
//           "All Categories:",
//           result
//         );

//         if (!result?.success) {

//           setPoojaCategory(null);
//           setSubcategories([]);

//           return;
//         }

//         const categories =
//           result?.data || [];

  
//         const pooja = categories.find(
//           (category) =>
//             category?.slug?.toLowerCase() ===
//             POOJA_CATEGORY_SLUG.toLowerCase()
//         );

//         console.log(
//           "Pooja Category:",
//           pooja
//         );

//         if (!pooja) {

//           console.error(
//             "Pooja category not found"
//           );

//           setPoojaCategory(null);
//           setSubcategories([]);

//           return;
//         }

//         setPoojaCategory(pooja);

    
//         if (
//           Array.isArray(
//             pooja.subcategories
//           )
//         ) {

//           setSubcategories(
//             pooja.subcategories
//           );

//         } else {

  
//           const subResponse =
//             await fetch(
//               `${API_BASE_URL}/categories/${pooja.id}/subcategories`
//             );

//           const subResult =
//             await subResponse.json();

//           console.log(
//             "Pooja Subcategories:",
//             subResult
//           );

//           if (subResult?.success) {

//             setSubcategories(
//               subResult.data || []
//             );

//           } else {

//             setSubcategories([]);

//           }
//         }

//       } catch (error) {

//         console.error(
//           "Pooja Category API Error:",
//           error
//         );

//         setPoojaCategory(null);
//         setSubcategories([]);

//       } finally {

//         setLoadingCategories(false);

//       }

//     };

//     fetchPoojaCategory();

//   }, []);


//   const fetchAllProducts = async (
//     categoryId
//   ) => {

//     try {

//       if (!categoryId) return;

//       setLoadingProducts(true);

//       const result = await getProducts({

//         categoryId: categoryId,

//         page: 1,

//         limit: 12,

//       });

//       console.log(
//         "All Pooja Products:",
//         result
//       );

//       if (result?.success) {

//         setProducts(
//           result?.data?.products || []
//         );

//       } else {

//         setProducts([]);

//       }

//     } catch (error) {

//       console.error(
//         "Pooja Products API Error:",
//         error
//       );

//       setProducts([]);

//     } finally {

//       setLoadingProducts(false);

//     }

//   };

//   const fetchProductsBySubcategory = async (
//     subcategoryId
//   ) => {

//     try {

//       if (
//         !poojaCategory?.id ||
//         !subcategoryId
//       ) {

//         return;
//       }

//       setLoadingProducts(true);

//       const result = await getProducts({

//         categoryId:
//           poojaCategory.id,

//         subcategoryId:
//           subcategoryId,

//         page: 1,

//         limit: 12,

//       });

//       console.log(
//         "Pooja Products By Subcategory:",
//         result
//       );

//       if (result?.success) {

//         setProducts(
//           result?.data?.products || []
//         );

//       } else {

//         setProducts([]);

//       }

//     } catch (error) {

//       console.error(
//         "Pooja Subcategory Products API Error:",
//         error
//       );

//       setProducts([]);

//     } finally {

//       setLoadingProducts(false);

//     }

//   };


//   useEffect(() => {

//     if (poojaCategory?.id) {

//       setActiveSubcategory(null);

//       fetchAllProducts(
//         poojaCategory.id
//       );

//     }

//   }, [poojaCategory]);


//   const handleSubcategoryClick = (
//     subcategory
//   ) => {

//     if (!subcategory?.id) return;

//     setActiveSubcategory(
//       subcategory.id
//     );

//     fetchProductsBySubcategory(
//       subcategory.id
//     );

//   };

//   const handleAllClick = () => {

//     if (!poojaCategory?.id) return;

//     setActiveSubcategory(null);

//     fetchAllProducts(
//       poojaCategory.id
//     );

//   };


//   return (

//     <section className="rudraksha-section">

//       <div className="container">


//         <div className="section-top">

//           <h2>
//             Buy Premium Pooja Essentials
//           </h2>

//           <div className="tabs">

//             {/* ALL POOJA */}

//             <button
//               type="button"
//               className={
//                 activeSubcategory === null
//                   ? "active"
//                   : ""
//               }
//               onClick={handleAllClick}
//               disabled={
//                 loadingCategories ||
//                 !poojaCategory
//               }
//             >
//               All Pooja
//             </button>

//             {/* API SUBCATEGORIES */}

//             {!loadingCategories &&
//               subcategories.map(
//                 (subcategory) => (

//                   <button
//                     type="button"
//                     key={subcategory.id}
//                     className={
//                       activeSubcategory ===
//                       subcategory.id
//                         ? "active"
//                         : ""
//                     }
//                     onClick={() =>
//                       handleSubcategoryClick(
//                         subcategory
//                       )
//                     }
//                   >
//                     {subcategory.name}
//                   </button>

//                 )
//               )}

//           </div>

//         </div>


//         <div className="section-content">


//           <div className="left-banner">

//             <Swiper
//               modules={[Autoplay]}
//               autoplay={{
//                 delay: 3000,
//                 disableOnInteraction: false,
//               }}
//               loop
//             >

//               {banners.map(
//                 (image, index) => (

//                   <SwiperSlide
//                     key={index}
//                   >

//                     <PlaceholderImg slot="pooja-section"
//                       src={image}
//                       alt="Pooja Essentials"
//                     />

//                   </SwiperSlide>

//                 )
//               )}

//             </Swiper>

//           </div>


//           <div className="right-products">

//             {/* LOADING */}

//             {loadingCategories ||
//             loadingProducts ? (

//               <div className="loading">
//                 <Loader label="Loading Pooja essentials..." size={56} />
//               </div>

//             ) : products.length === 0 ? (

//               <div className="loading">
//                 No Pooja products found
//               </div>

//             ) : (

//               <Swiper
//                 modules={[
//                   Navigation,
//                   Autoplay,
//                 ]}
//                 navigation
//                 loop={
//                   products.length > 3
//                 }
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

//                 {products.map(
//                   (product) => (

//                     <SwiperSlide
//                       key={product.id}
//                     >

//                       <ProductCard
//                         product={product}
//                       />

//                     </SwiperSlide>

//                   )
//                 )}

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
import { Navigation, Autoplay } from "swiper/modules";

import "swiper/css";
import "swiper/css/navigation";

import ProductCard from "../RudrakshaSection/ProductCard";
import Loader from "../Loader/Loader";

import { getProducts } from "../../api/productApi";
import { getCategories } from "../../api/getCategories";
import API_BASE_URL from "../../config";

const POOJA_CATEGORY_SLUG = "pooja";

const banners = [
  "https://res.cloudinary.com/dbb2hkjri/image/upload/v1793861032/file_00000000202c8230a8526937700f66ae_ielqvw.png",
  "https://res.cloudinary.com/dbb2hkjri/image/upload/v1793861032/file_00000000e8a082118b58fbc91ffb122c_k8zlis.png",
  "https://res.cloudinary.com/dbb2hkjri/image/upload/v1793861035/file_0000000064dc81f5ab1c05f6a00198d9_lsgfmo.png",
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

export default function PoojaSection() {
  const [poojaCategory, setPoojaCategory] = useState(null);

  const [subcategories, setSubcategories] = useState([]);

  const [activeSubcategory, setActiveSubcategory] = useState(null);

  const [products, setProducts] = useState([]);

  const [loadingCategories, setLoadingCategories] = useState(true);

  const [loadingProducts, setLoadingProducts] = useState(false);

  // FETCH CATEGORY AND SORT SUBCATEGORIES
  useEffect(() => {
    const fetchPoojaCategory = async () => {
      try {
        setLoadingCategories(true);

        const result = await getCategories();

        console.log("All Categories:", result);

        if (!result?.success) {
          setPoojaCategory(null);
          setSubcategories([]);
          return;
        }

        const categories = result?.data || [];

        const pooja = categories.find(
          (category) =>
            category?.slug?.toLowerCase() ===
            POOJA_CATEGORY_SLUG.toLowerCase()
        );

        console.log("Pooja Category:", pooja);

        if (!pooja) {
          console.error("Pooja category not found");

          setPoojaCategory(null);
          setSubcategories([]);
          return;
        }

        setPoojaCategory(pooja);

        // CATEGORY SUBCATEGORIES
        if (
          Array.isArray(pooja.subcategories) &&
          pooja.subcategories.length > 0
        ) {
          const sorted = sortSubcategories(
            pooja.subcategories
          );

          console.log("Sorted Pooja Subcategories:", sorted);

          setSubcategories(sorted);
        } else {
          // FETCH SUBCATEGORIES FROM SEPARATE API
          const subResponse = await fetch(
            `${API_BASE_URL}/categories/${pooja.id}/subcategories`
          );

          if (!subResponse.ok) {
            throw new Error("Failed to fetch Pooja subcategories");
          }

          const subResult = await subResponse.json();

          console.log("Pooja Subcategories API:", subResult);

          if (subResult?.success) {
            const sorted = sortSubcategories(
              subResult.data || []
            );

            console.log("Sorted Pooja Subcategories:", sorted);

            setSubcategories(sorted);
          } else {
            setSubcategories([]);
          }
        }
      } catch (error) {
        console.error("Pooja Category API Error:", error);

        setPoojaCategory(null);
        setSubcategories([]);
      } finally {
        setLoadingCategories(false);
      }
    };

    fetchPoojaCategory();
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

      console.log("All Pooja Products:", result);

      if (result?.success) {
        setProducts(result?.data?.products || []);
      } else {
        setProducts([]);
      }
    } catch (error) {
      console.error("Pooja Products API Error:", error);
      setProducts([]);
    } finally {
      setLoadingProducts(false);
    }
  };

  // FETCH PRODUCTS BY SUBCATEGORY
  const fetchProductsBySubcategory = async (subcategoryId) => {
    try {
      if (!poojaCategory?.id || !subcategoryId) return;

      setLoadingProducts(true);

      const result = await getProducts({
        categoryId: poojaCategory.id,
        subcategoryId,
        page: 1,
        limit: 12,
      });

      console.log("Pooja Products By Subcategory:", result);

      if (result?.success) {
        setProducts(result?.data?.products || []);
      } else {
        setProducts([]);
      }
    } catch (error) {
      console.error(
        "Pooja Subcategory Products API Error:",
        error
      );

      setProducts([]);
    } finally {
      setLoadingProducts(false);
    }
  };

  // LOAD ALL PRODUCTS AFTER CATEGORY FETCH
  useEffect(() => {
    if (poojaCategory?.id) {
      setActiveSubcategory(null);
      fetchAllProducts(poojaCategory.id);
    }
  }, [poojaCategory]);

  // SUBCATEGORY CLICK
  const handleSubcategoryClick = (subcategory) => {
    if (!subcategory?.id) return;

    setActiveSubcategory(subcategory.id);

    fetchProductsBySubcategory(subcategory.id);
  };

  // ALL PRODUCTS CLICK
  const handleAllClick = () => {
    if (!poojaCategory?.id) return;

    setActiveSubcategory(null);

    fetchAllProducts(poojaCategory.id);
  };

  return (
    <section className="rudraksha-section">
      <div className="container">
        <div className="section-top">
          <h2>Buy Premium Pooja Essentials</h2>

          <div className="tabs">
            {/* ALL POOJA */}

            <button
              type="button"
              className={
                activeSubcategory === null ? "active" : ""
              }
              onClick={handleAllClick}
              disabled={loadingCategories || !poojaCategory}
            >
              All Pooja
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
              autoplay={{
                delay: 3000,
                disableOnInteraction: false,
              }}
              loop
            >
              {banners.map((image, index) => (
                <SwiperSlide key={index}>
                  <PlaceholderImg slot="pooja-section"
                    src={image}
                    alt="Pooja Essentials"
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
                  label="Loading Pooja essentials..."
                  size={56}
                />
              </div>
            ) : products.length === 0 ? (
              <div className="loading">
                No Pooja products found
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






