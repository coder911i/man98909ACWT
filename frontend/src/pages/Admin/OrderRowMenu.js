import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FaEllipsisV, FaTrash } from "react-icons/fa";
import "./OrderRowMenu.css";

// Rough height of the one-item menu, used only to decide whether it fits below the button.
const MENU_HEIGHT = 56;
const GAP = 4;

/**
 * The "three dots" button at the end of an order row. Opens a small menu with
 * "Delete order". The menu is drawn in a portal with fixed positioning because
 * the orders table clips anything that overflows it, which would hide the menu
 * on the last rows.
 */
const OrderRowMenu = ({ orderNumber, disabled = false, onDelete }) => {
  const [position, setPosition] = useState(null); // null = closed
  const buttonRef = useRef(null);
  const menuRef = useRef(null);

  const close = useCallback(() => setPosition(null), []);

  const toggle = () => {
    if (position) {
      close();
      return;
    }
    const rect = buttonRef.current.getBoundingClientRect();
    const fitsBelow = rect.bottom + GAP + MENU_HEIGHT <= window.innerHeight;
    setPosition({
      right: Math.max(8, window.innerWidth - rect.right),
      ...(fitsBelow
        ? { top: rect.bottom + GAP }
        : { bottom: window.innerHeight - rect.top + GAP }),
    });
  };

  useEffect(() => {
    if (!position) return undefined;

    const onOutside = (event) => {
      if (menuRef.current?.contains(event.target)) return;
      if (buttonRef.current?.contains(event.target)) return;
      close();
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        close();
        buttonRef.current?.focus();
      }
    };

    document.addEventListener("mousedown", onOutside);
    document.addEventListener("touchstart", onOutside);
    document.addEventListener("keydown", onKeyDown);
    // The menu is fixed-position, so it would float away from its row if the page moved under it.
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("touchstart", onOutside);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [position, close]);

  // Closes if the button gets disabled (e.g. a delete started) while open.
  useEffect(() => {
    if (disabled) close();
  }, [disabled, close]);

  return (
    <>
      <button
        type="button"
        ref={buttonRef}
        className="order-menu-btn"
        aria-label={`Actions for order ${orderNumber}`}
        aria-haspopup="menu"
        aria-expanded={Boolean(position)}
        disabled={disabled}
        onClick={toggle}
      >
        <FaEllipsisV />
      </button>

      {position &&
        createPortal(
          <div
            ref={menuRef}
            className="order-menu"
            role="menu"
            style={position}
          >
            <button
              type="button"
              role="menuitem"
              className="order-menu-item danger"
              onClick={() => {
                close();
                onDelete();
              }}
            >
              <FaTrash /> Delete order
            </button>
          </div>,
          document.body,
        )}
    </>
  );
};

export default OrderRowMenu;
