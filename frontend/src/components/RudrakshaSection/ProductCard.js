import React, { useState, useRef, useEffect } from "react";
import { Link } from "react-router-dom";
import PlaceholderImg from "../../components/ProductImage/PlaceholderImg";
import {
  FiShoppingCart,
  FiEye,
  FiStar,
} from "react-icons/fi";
import gsap from "gsap";

import "../../pages/Home/Home.css";
import BASE_URL from "../../config";
import { useCart } from "../../context/CartContext";

const IMAGE_BASE_URL = BASE_URL
  .replace(/\/api\/v1\/?$/, "")
  .replace(/\/$/, "");

const PLACEHOLDER_IMAGE = "/placeholder-product.jpg";

export const getProductImage = (image) => {
  if (!image || typeof image !== "string") {
    return PLACEHOLDER_IMAGE;
  }

  const cleanImage = image.trim();

  if (!cleanImage) return PLACEHOLDER_IMAGE;

  if (/^(https?:\/\/|data:|blob:)/i.test(cleanImage)) {
    return cleanImage;
  }

  if (cleanImage.startsWith("/")) {
    return `${IMAGE_BASE_URL}${cleanImage}`;
  }

  return `${IMAGE_BASE_URL}/${cleanImage}`;
};

const ProductCard = ({ product }) => {
  const [imageError, setImageError] = useState(false);
  const [added, setAdded] = useState(false);
  const cardRef = useRef(null);

  // 3D tilt on mouse move — the card leans toward the cursor.
  useEffect(() => {
    const el = cardRef.current;
    if (!el) return undefined;

    const handleMove = (event) => {
      const rect = el.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      const centerX = rect.width / 2;
      const centerY = rect.height / 2;
      const rotateX = ((y - centerY) / centerY) * -5;
      const rotateY = ((x - centerX) / centerX) * 5;

      gsap.to(el, {
        rotationX: rotateX,
        rotationY: rotateY,
        duration: 0.4,
        ease: "power2.out",
        transformPerspective: 1000,
      });
    };

    const handleLeave = () => {
      gsap.to(el, {
        rotationX: 0,
        rotationY: 0,
        duration: 0.5,
        ease: "power2.out",
      });
    };

    el.addEventListener("pointermove", handleMove);
    el.addEventListener("pointerleave", handleLeave);

    return () => {
      el.removeEventListener("pointermove", handleMove);
      el.removeEventListener("pointerleave", handleLeave);
    };
  }, []);

  // CART CONTEXT
  const { addToCart } = useCart();

  const primaryImage =
    product?.images?.find(
      (img) =>
        img?.isPrimary === true ||
        img?.isPrimary === 1
    )?.imageUrl ||
    product?.images?.[0]?.imageUrl ||
    product?.image ||
    "";

  const productImage = imageError
    ? PLACEHOLDER_IMAGE
    : getProductImage(primaryImage);

  const price = parseFloat(product?.price);

  const finalPrice = Number.isFinite(price)
    ? price
    : 0;

  const oldPriceValue =
    product?.mrp ??
    product?.oldPrice ??
    product?.compareAtPrice ??
    null;

  const oldPrice = oldPriceValue
    ? parseFloat(oldPriceValue)
    : null;

  let discount = null;

  if (product?.discountPercent) {
    discount = Number(product.discountPercent);
  } else if (oldPrice && oldPrice > finalPrice) {
    discount = Math.round(
      ((oldPrice - finalPrice) / oldPrice) * 100
    );
  }

  const categoryName =
    product?.category?.name ||
    product?.category ||
    product?.subcategory?.name ||
    "Spiritual Product";

  const productName =
    product?.name ||
    product?.title ||
    "Product";

  const reviewCount = Number(
    product?.reviewSummary?.totalReviews ??
    product?.reviewCount ??
    product?.reviews ??
    product?.totalReviews ??
    0
  );

  const rating = Number(
    product?.reviewSummary?.averageRating ??
    product?.rating ??
    product?.averageRating ??
    0
  );

  // ========================================
  // ADD TO CART FUNCTION
  // ========================================

  const handleAddToCart = () => {
    if (!product?.id) {
      console.error("Product ID missing");
      return;
    }

    addToCart({
      productId: product.id,
      title: productName,
      image: productImage,
      quantity: 1,
      unitPrice: finalPrice,
      selectedChoiceIds: [],
      optionsLabel: "",
    });

    setAdded(true);
  };

  const handleImageError = (e) => {
    if (e.currentTarget.dataset.fallback === "true") {
      return;
    }

    e.currentTarget.dataset.fallback = "true";
    setImageError(true);
  };

  return (
    <div className="product-card tilt-card" ref={cardRef}>

      {discount > 0 && (
        <span className="discount-badge">
          {discount}% OFF
        </span>
      )}

      {/* PRODUCT IMAGE */}

      <Link to={`/product/${product?.id}`}>
        <div className="product-image">
          <PlaceholderImg slot="rudraksha-section"
            src={productImage}
            alt={productName}
            loading="lazy"
            onError={handleImageError}
          />
        </div>
      </Link>

      {/* PRODUCT CONTENT */}

      <div className="product-content">

        <span className="product-category">
          {categoryName}
        </span>

        <Link
          to={`/product/${product?.id}`}
          className="product-title"
        >
          {productName}
        </Link>

        {/* RATING */}

        <div className="product-rating">

          {[1, 2, 3, 4, 5].map((star) => (
            <FiStar
              key={star}
              className={rating >= star ? "filled" : ""}
            />
          ))}

          <span>({reviewCount})</span>

        </div>

        {/* PRICE */}

        <div className="product-price">

          <span className="new-price">
            ₹{finalPrice.toLocaleString("en-IN")}
          </span>

          {oldPrice && oldPrice > finalPrice && (
            <span className="old-price">
              ₹{oldPrice.toLocaleString("en-IN")}
            </span>
          )}

        </div>

        {/* BUTTONS */}

        {/* <div className="product-buttons">

          <button
            type="button"
            className="cart-btn"
            onClick={handleAddToCart}
          >
            <FiShoppingCart />

            <span>
              {added ? "Added ✓" : "Add Cart"}
            </span>
          </button>

          <Link
            to={`/product/${product?.id}`}
            className="view-btn"
            aria-label={`View ${productName}`}
          >
            <FiEye />
          </Link>

        </div> */}

<div className="product-buttons">

  <button
    type="button"
    className={`cart-btn ${added ? "added" : ""}`}
    onClick={handleAddToCart}
    aria-label={
      added
        ? `Added ${productName} to cart`
        : `Add ${productName} to cart`
    }
    title={added ? "Added to cart" : "Add to cart"}
  >
    <FiShoppingCart aria-hidden="true" />

    <span className="cart-btn-text">
      {added ? "Added ✓" : "Add Cart"}
    </span>
  </button>

  <Link
    to={`/product/${product?.id}`}
    className="view-btn"
    aria-label={`View ${productName}`}
    title={`View ${productName}`}
  >
    <FiEye aria-hidden="true" />
  </Link>

</div>

      </div>

    </div>
  );
};

export default ProductCard;
