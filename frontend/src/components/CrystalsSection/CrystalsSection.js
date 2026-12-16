// // import "./CrystalsSection.css";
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
// const CRYSTALS_CATEGORY_SLUG = "crystals";

// const banners = [
//   "https://res.cloudinary.com/dbb2hkjri/image/upload/v1793860340/file_0000000095a481fa8e8e7c3ff183c6f2_rqkrdk.png",
//   "https://res.cloudinary.com/dbb2hkjri/image/upload/v1793860340/file_00000000bd7881faa2e894fc2a175bff_gyxiye.png",
//   "https://res.cloudinary.com/dbb2hkjri/image/upload/v1793860341/file_000000002a0081fab1ceb5dc0cc593a2_1_tstlqw.png",
// ];

// export default function CrystalsSection() {

//   const [crystalsCategory, setCrystalsCategory] =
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

//     const fetchCrystalsCategory = async () => {

//       try {

//         setLoadingCategories(true);

//         // GET ALL CATEGORIES
//         const result = await getCategories();

//         console.log(
//           "All Categories:",
//           result
//         );

//         if (!result?.success) {

//           setCrystalsCategory(null);
//           setSubcategories([]);

//           return;
//         }

//         const categories =
//           result?.data || [];

//         const crystals = categories.find(
//           (category) =>
//             category?.slug?.toLowerCase() ===
//             CRYSTALS_CATEGORY_SLUG.toLowerCase()
//         );

//         console.log(
//           "Crystals Category:",
//           crystals
//         );

//         if (!crystals) {

//           console.error(
//             "Crystals category not found"
//           );

//           setCrystalsCategory(null);
//           setSubcategories([]);

//           return;
//         }

//         setCrystalsCategory(crystals);

    
//         if (
//           Array.isArray(
//             crystals.subcategories
//           )
//         ) {

//           setSubcategories(
//             crystals.subcategories
//           );

//         } else {

//           const subResponse =
//             await fetch(
//               `${API_BASE_URL}/categories/${crystals.id}/subcategories`
//             );

//           const subResult =
//             await subResponse.json();

//           console.log(
//             "Crystals Subcategories:",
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
//           "Crystals Category API Error:",
//           error
//         );

//         setCrystalsCategory(null);
//         setSubcategories([]);

//       } finally {

//         setLoadingCategories(false);

//       }

//     };

//     fetchCrystalsCategory();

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
//         "All Crystals Products:",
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
//         "Crystals Products API Error:",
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
//         !crystalsCategory?.id ||
//         !subcategoryId
//       ) {

//         return;
//       }

//       setLoadingProducts(true);

//       const result = await getProducts({

//         categoryId:
//           crystalsCategory.id,

//         subcategoryId:
//           subcategoryId,

//         page: 1,

//         limit: 12,

//       });

//       console.log(
//         "Crystals Products By Subcategory:",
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
//         "Crystals Subcategory Products API Error:",
//         error
//       );

//       setProducts([]);

//     } finally {

//       setLoadingProducts(false);

//     }

//   };


//   useEffect(() => {

//     if (crystalsCategory?.id) {

//       setActiveSubcategory(null);

//       fetchAllProducts(
//         crystalsCategory.id
//       );

//     }

//   }, [crystalsCategory]);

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

//     if (!crystalsCategory?.id) return;

//     setActiveSubcategory(null);

//     fetchAllProducts(
//       crystalsCategory.id
//     );

//   };


//   return (

//     <section class="rudraksha-section">

//       <div className="container">

   
//         <div className="section-top">

//           <h2>
//             Buy Original Crystals & Healing Stones
//           </h2>

//           <div className="tabs">

//             {/* ALL CRYSTALS */}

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
//                 !crystalsCategory
//               }
//             >
//               All Crystals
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

//                     <PlaceholderImg slot="crystal-section"
//                       src={image}
//                       alt="Crystals & Healing Stones"
//                     />

//                   </SwiperSlide>

//                 )
//               )}

//             </Swiper>

//           </div>

  
//           <div className="right-products">

//             {loadingCategories ||
//             loadingProducts ? (

//               <div className="loading">
//                 <Loader label="Loading crystals..." size={56} />
//               </div>

//             ) : products.length === 0 ? (

//               <div className="loading">
//                 No Crystals products found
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

const CRYSTALS_CATEGORY_SLUG = "crystals";

const banners = [
  "https://res.cloudinary.com/dbb2hkjri/image/upload/v1793860340/file_0000000095a481fa8e8e7c3ff183c6f2_rqkrdk.png",

  "https://res.cloudinary.com/dbb2hkjri/image/upload/v1793860340/file_00000000bd7881faa2e894fc2a175bff_gyxiye.png",

  "https://res.cloudinary.com/dbb2hkjri/image/upload/v1793860341/file_000000002a0081fab1ceb5dc0cc593a2_1_tstlqw.png",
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


export default function CrystalsSection() {

  const [crystalsCategory, setCrystalsCategory] =
    useState(null);

  const [subcategories, setSubcategories] =
    useState([]);

  const [activeSubcategory, setActiveSubcategory] =
    useState(null);

  const [products, setProducts] =
    useState([]);

  const [loadingCategories, setLoadingCategories] =
    useState(true);

  const [loadingProducts, setLoadingProducts] =
    useState(false);


  // FETCH CATEGORY AND SORT SUBCATEGORIES
  useEffect(() => {

    const fetchCrystalsCategory = async () => {

      try {

        setLoadingCategories(true);

        const result = await getCategories();

        console.log("All Categories:", result);

        if (!result?.success) {

          setCrystalsCategory(null);
          setSubcategories([]);

          return;
        }

        const categories = result?.data || [];

        const crystals = categories.find(
          (category) =>
            category?.slug?.toLowerCase() ===
            CRYSTALS_CATEGORY_SLUG.toLowerCase()
        );

        console.log("Crystals Category:", crystals);

        if (!crystals) {

          console.error(
            "Crystals category not found"
          );

          setCrystalsCategory(null);
          setSubcategories([]);

          return;
        }

        setCrystalsCategory(crystals);


        // CATEGORY SUBCATEGORIES
        if (
          Array.isArray(crystals.subcategories) &&
          crystals.subcategories.length > 0
        ) {

          const sorted = sortSubcategories(
            crystals.subcategories
          );

          console.log(
            "Sorted Crystals Subcategories:",
            sorted
          );

          setSubcategories(sorted);

        } else {

          // FETCH SUBCATEGORIES FROM SEPARATE API

          const subResponse = await fetch(
            `${API_BASE_URL}/categories/${crystals.id}/subcategories`
          );

          if (!subResponse.ok) {

            throw new Error(
              "Failed to fetch Crystals subcategories"
            );

          }

          const subResult = await subResponse.json();

          console.log(
            "Crystals Subcategories API:",
            subResult
          );

          if (subResult?.success) {

            const sorted = sortSubcategories(
              subResult.data || []
            );

            console.log(
              "Sorted Crystals Subcategories:",
              sorted
            );

            setSubcategories(sorted);

          } else {

            setSubcategories([]);

          }

        }

      } catch (error) {

        console.error(
          "Crystals Category API Error:",
          error
        );

        setCrystalsCategory(null);
        setSubcategories([]);

      } finally {

        setLoadingCategories(false);

      }

    };

    fetchCrystalsCategory();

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

      console.log(
        "All Crystals Products:",
        result
      );

      if (result?.success) {

        setProducts(
          result?.data?.products || []
        );

      } else {

        setProducts([]);

      }

    } catch (error) {

      console.error(
        "Crystals Products API Error:",
        error
      );

      setProducts([]);

    } finally {

      setLoadingProducts(false);

    }

  };


  // FETCH PRODUCTS BY SUBCATEGORY
  const fetchProductsBySubcategory = async (
    subcategoryId
  ) => {

    try {

      if (
        !crystalsCategory?.id ||
        !subcategoryId
      ) {

        return;
      }

      setLoadingProducts(true);

      const result = await getProducts({

        categoryId: crystalsCategory.id,

        subcategoryId,

        page: 1,

        limit: 12,

      });

      console.log(
        "Crystals Products By Subcategory:",
        result
      );

      if (result?.success) {

        setProducts(
          result?.data?.products || []
        );

      } else {

        setProducts([]);

      }

    } catch (error) {

      console.error(
        "Crystals Subcategory Products API Error:",
        error
      );

      setProducts([]);

    } finally {

      setLoadingProducts(false);

    }

  };


  // LOAD ALL PRODUCTS AFTER CATEGORY FETCH
  useEffect(() => {

    if (crystalsCategory?.id) {

      setActiveSubcategory(null);

      fetchAllProducts(
        crystalsCategory.id
      );

    }

  }, [crystalsCategory]);


  // SUBCATEGORY CLICK
  const handleSubcategoryClick = (subcategory) => {

    if (!subcategory?.id) return;

    setActiveSubcategory(
      subcategory.id
    );

    fetchProductsBySubcategory(
      subcategory.id
    );

  };


  // ALL CRYSTALS CLICK
  const handleAllClick = () => {

    if (!crystalsCategory?.id) return;

    setActiveSubcategory(null);

    fetchAllProducts(
      crystalsCategory.id
    );

  };


  return (

    <section className="rudraksha-section">

      <div className="container">


        {/* SECTION TOP */}

        <div className="section-top">

          <h2>
            Buy Original Crystals & Healing Stones
          </h2>


          <div className="tabs">

            {/* ALL CRYSTALS */}

            <button
              type="button"
              className={
                activeSubcategory === null
                  ? "active"
                  : ""
              }
              onClick={handleAllClick}
              disabled={
                loadingCategories ||
                !crystalsCategory
              }
            >
              All Crystals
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


        {/* SECTION CONTENT */}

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

                  <PlaceholderImg slot="crystal-section"
                    src={image}
                    alt="Crystals & Healing Stones"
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
                  label="Loading crystals..."
                  size={56}
                />

              </div>

            ) : products.length === 0 ? (

              <div className="loading">

                No Crystals products found

              </div>

            ) : (

              <Swiper
                modules={[
                  Navigation,
                  Autoplay,
                ]}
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

                    <ProductCard
                      product={product}
                    />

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












