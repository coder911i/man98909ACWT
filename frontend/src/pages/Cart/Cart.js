import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { useCart } from "../../context/CartContext";
import { FiArrowLeft } from "react-icons/fi";

export default function CartPage() {
  const { cartItems, cartCount, cartTotal, removeFromCart, updateQuantity, clearCart } = useCart();
  const navigate = useNavigate();

  const money = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;

  if (cartItems.length === 0) {
    return (
      <div className="cart-page empty-cart-page">
        <div className="cart-page-wrapper">
          <button type="button" className="back-btn" onClick={() => navigate(-1)} aria-label="Go back">
            <FiArrowLeft /> Continue Shopping
          </button>
          <div className="empty-cart-state">
            <div className="empty-icon">🛒</div>
            <h2>Your Cart is Empty</h2>
            <p>Discover our premium spiritual products and add them to your cart.</p>
            <Link to="/" className="shop-btn">Browse Products</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="cart-page">
      <div className="cart-page-wrapper">
        <div className="cart-header">
          <button type="button" className="back-btn" onClick={() => navigate(-1)} aria-label="Go back">
            <FiArrowLeft /> Continue Shopping
          </button>
          <h1>Shopping Cart</h1>
          <span className="cart-count">{cartCount} item{cartCount !== 1 ? "s" : ""}</span>
        </div>

        <div className="cart-items-list">
          {cartItems.map((item) => (
            <div key={item.key} className="cart-item-row">
              <img src={item.image || "/placeholder-product.jpg"} alt={item.title} className="cart-item-thumb" />
              <div className="cart-item-details">
                <h3 className="cart-item-title">{item.title}</h3>
                {item.optionsLabel && <p className="cart-item-options">{item.optionsLabel}</p>}
                <span className="cart-item-price">{money(item.unitPrice)}</span>
              </div>
              <div className="cart-item-controls">
                <button type="button" className="qty-btn" aria-label="Decrease quantity" onClick={() => updateQuantity(item.key, Math.max(1, item.quantity - 1))} disabled={item.quantity <= 1}>−</button>
                <span className="qty-value">{item.quantity}</span>
                <button type="button" className="qty-btn" aria-label="Increase quantity" onClick={() => updateQuantity(item.key, item.quantity + 1)}>+</button>
                <button type="button" className="remove-btn" aria-label={`Remove ${item.title}`} onClick={() => removeFromCart(item.key)}>Remove</button>
              </div>
            </div>
          ))}
        </div>

        <div className="cart-summary">
          <div className="summary-row">
            <span>Subtotal</span>
            <span className="summary-value">{money(cartTotal)}</span>
          </div>
          <p className="summary-note">Shipping and discounts calculated at checkout.</p>
          <button type="button" className="checkout-btn" onClick={() => navigate("/checkout")}>Proceed to Checkout</button>
          <button type="button" className="clear-btn" onClick={clearCart}>Clear Cart</button>
        </div>

        <Link to="/" className="continue-shopping">Continue Shopping</Link>
      </div>
    </div>
  );
}
