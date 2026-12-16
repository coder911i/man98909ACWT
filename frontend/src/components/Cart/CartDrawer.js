
// import React from "react";
// import { useNavigate } from "react-router-dom";
// import { FiX, FiTrash2, FiMinus, FiPlus } from "react-icons/fi";
// import { useCart } from "../../context/CartContext";
// import "./CartDrawer.css";

// const CartDrawer = () => {
//   const navigate = useNavigate();

//   const {
//     cartItems,
//     cartTotal,
//     isCartOpen,
//     setIsCartOpen,
//     removeFromCart,
//     updateQuantity,
//   } = useCart();

//   if (!isCartOpen) return null;

//   const handleCheckout = () => {
//     const items = cartItems.map((item) => ({
//       productId: item.productId,
//       quantity: item.quantity,
//       selectedChoiceIds: item.selectedChoiceIds || [],
//     }));

//     setIsCartOpen(false);

//     navigate("/checkout", {
//       state: { items },
//     });
//   };

//   return (
//     <div
//       className="cart-overlay"
//       onClick={() => setIsCartOpen(false)}
//     >
//       <div
//         className="cart-drawer"
//         onClick={(e) => e.stopPropagation()}
//       >
//         <div className="cart-header">
//           <div>
//             <h2>My Shopping Cart</h2>
//             <span>{cartItems.length} Products</span>
//           </div>

//           <button
//             onClick={() => setIsCartOpen(false)}
//             className="cart-close"
//           >
//             <FiX />
//           </button>
//         </div>

//         {cartItems.length === 0 ? (
//           <div className="empty-cart">
//             <h3>Your Cart is Empty!</h3>
//             <p>Explore our premium spiritual products.</p>

//             <button
//               onClick={() => setIsCartOpen(false)}
//             >
//               CONTINUE SHOPPING
//             </button>
//           </div>
//         ) : (
//           <>
//             <div className="cart-items">
//               {cartItems.map((item) => (
//                 <div className="cart-item" key={item.key}>
//                   <PlaceholderImg slot="cart-drawer"
//                     src={item.image}
//                     alt={item.title}
//                   />

//                   <div className="cart-item-info">
//                     <h3>{item.title}</h3>

//                     {item.optionsLabel && (
//                       <p>{item.optionsLabel}</p>
//                     )}

//                     <strong>
//                       ₹{item.unitPrice.toLocaleString("en-IN")}
//                     </strong>

//                     <div className="cart-quantity">
//                       <button
//                         onClick={() =>
//                           updateQuantity(
//                             item.key,
//                             item.quantity - 1
//                           )
//                         }
//                         disabled={item.quantity <= 1}
//                       >
//                         <FiMinus />
//                       </button>

//                       <span>{item.quantity}</span>

//                       <button
//                         onClick={() =>
//                           updateQuantity(
//                             item.key,
//                             item.quantity + 1
//                           )
//                         }
//                       >
//                         <FiPlus />
//                       </button>
//                     </div>
//                   </div>

//                   <button
//                     className="cart-remove"
//                     onClick={() => removeFromCart(item.key)}
//                     aria-label="Remove product"
//                   >
//                     <FiTrash2 />
//                   </button>
//                 </div>
//               ))}
//             </div>

//             <div className="cart-footer">
//               <div className="cart-subtotal">
//                 <span>Subtotal</span>

//                 <strong>
//                   ₹{cartTotal.toLocaleString("en-IN")}
//                 </strong>
//               </div>

//               <p>Shipping and discounts calculated at checkout.</p>

//               <button
//                 className="cart-checkout-btn"
//                 onClick={handleCheckout}
//               >
//                 PROCEED TO CHECKOUT
//               </button>

//               <button
//                 className="cart-continue-btn"
//                 onClick={() => setIsCartOpen(false)}
//               >
//                 CONTINUE SHOPPING
//               </button>
//             </div>
//           </>
//         )}
//       </div>
//     </div>
//   );
// };

// export default CartDrawer;



import React, { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import PlaceholderImg from "../../components/ProductImage/PlaceholderImg";
import ProductImage from "../../components/ProductImage/ProductImage";
import {
  FiX,
  FiTrash2,
  FiMinus,
  FiPlus,
} from "react-icons/fi";

import { useCart } from "../../context/CartContext";
import "./CartDrawer.css";

const CartDrawer = () => {
  const navigate = useNavigate();

  const {
    cartItems,
    cartTotal,
    isCartOpen,
    setIsCartOpen,
    removeFromCart,
    updateQuantity,
  } = useCart();

  const closeButtonRef = useRef(null);

  // A drawer that can only be closed by clicking a small X is a keyboard trap.
  // Escape closes it, and focus starts on the close button so the next Tab is
  // inside the drawer rather than somewhere behind the overlay.
  useEffect(() => {
    if (!isCartOpen) return undefined;

    const onKeyDown = (event) => {
      if (event.key === "Escape") setIsCartOpen(false);
    };

    document.addEventListener("keydown", onKeyDown);
    if (closeButtonRef.current) closeButtonRef.current.focus();

    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isCartOpen, setIsCartOpen]);

  if (!isCartOpen) return null;

  // Cart se Checkout par products aur subtotal bhejna
  const handleCheckout = () => {
    if (!cartItems || cartItems.length === 0) {
      return;
    }

    // Cart products
    const items = cartItems.map((item) => ({
      productId: item.productId,
      quantity: Number(item.quantity) || 1,
      selectedChoiceIds: item.selectedChoiceIds || [],
    }));

    // Cart ka actual subtotal
    const subtotal = Number(cartTotal) || 0;

    // Checkout summary
    const summary = {
      subtotal: subtotal,
      total: subtotal,
      discount: 0,
    };

    // Cart drawer close
    setIsCartOpen(false);

    // Products + subtotal Checkout page par send
    navigate("/checkout", {
      state: {
        items: items,
        summary: summary,
      },
    });
  };

  return (
    <div
      className="cart-overlay"
      onClick={() => setIsCartOpen(false)}
    >
      <div
        className="cart-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Shopping cart"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cart Header */}
        <div className="cart-header">
          <div>
            <h2>My Shopping Cart</h2>

            <span>
              {cartItems.length} Products
            </span>
          </div>

          <button
            type="button"
            onClick={() => setIsCartOpen(false)}
            className="cart-close"
            aria-label="Close cart"
            ref={closeButtonRef}
          >
            <FiX />
          </button>
        </div>

        {/* Empty Cart */}
        {cartItems.length === 0 ? (
          <div className="empty-cart">
            <h3>Your Cart is Empty!</h3>

            <p>
              Explore our premium spiritual products.
            </p>

            <button
              type="button"
              onClick={() => setIsCartOpen(false)}
            >
              CONTINUE SHOPPING
            </button>
          </div>
        ) : (
          <>
            {/* Cart Products */}
            <div className="cart-items">
              {cartItems.map((item) => (
                <div
                  className="cart-item"
                  key={item.key}
                >
                  <ProductImage slot="cart-thumb" className="product-image--compact" />

                  <div className="cart-item-info">
                    <h3>{item.title}</h3>

                    {item.optionsLabel && (
                      <p>{item.optionsLabel}</p>
                    )}

                    <strong>
                      ₹
                      {Number(item.unitPrice || 0).toLocaleString(
                        "en-IN"
                      )}
                    </strong>

                    {/* Quantity */}
                    <div className="cart-quantity">
                      <button
                        type="button"
                        onClick={() =>
                          updateQuantity(
                            item.key,
                            item.quantity - 1
                          )
                        }
                        disabled={item.quantity <= 1}
                        aria-label="Decrease quantity"
                      >
                        <FiMinus />
                      </button>

                      <span>{item.quantity}</span>

                      <button
                        type="button"
                        onClick={() =>
                          updateQuantity(
                            item.key,
                            item.quantity + 1
                          )
                        }
                        aria-label="Increase quantity"
                      >
                        <FiPlus />
                      </button>
                    </div>
                  </div>

                  {/* Remove Product */}
                  <button
                    type="button"
                    className="cart-remove"
                    onClick={() =>
                      removeFromCart(item.key)
                    }
                    aria-label={`Remove ${item.title}`}
                  >
                    <FiTrash2 />
                  </button>
                </div>
              ))}
            </div>

            {/* Cart Footer */}
            <div className="cart-footer">
              <div className="cart-subtotal">
                <span>Subtotal</span>

                <strong>
                  ₹
                  {Number(cartTotal || 0).toLocaleString(
                    "en-IN"
                  )}
                </strong>
              </div>

              <p>
                Shipping and discounts calculated at checkout.
              </p>

              {/* Proceed to Checkout */}
              <button
                type="button"
                className="cart-checkout-btn"
                onClick={handleCheckout}
              >
                PROCEED TO CHECKOUT
              </button>

              {/* Continue Shopping */}
              <button
                type="button"
                className="cart-continue-btn"
                onClick={() => setIsCartOpen(false)}
              >
                CONTINUE SHOPPING
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default CartDrawer;
