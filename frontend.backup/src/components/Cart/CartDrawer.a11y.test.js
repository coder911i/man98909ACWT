import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import CartDrawer from "./CartDrawer";

const mockSetIsCartOpen = jest.fn();

jest.mock("../../context/CartContext", () => ({
  useCart: () => ({
    cartItems: [],
    cartTotal: 0,
    isCartOpen: true,
    setIsCartOpen: (value) => mockSetIsCartOpen(value),
    removeFromCart: jest.fn(),
    updateQuantity: jest.fn(),
  }),
}));

jest.mock("react-router-dom", () => ({
  useNavigate: () => jest.fn(),
}));

describe("CartDrawer accessibility", () => {
  beforeEach(() => mockSetIsCartOpen.mockClear());

  it("exposes itself as a labelled modal dialog", () => {
    render(<CartDrawer />);

    const dialog = screen.getByRole("dialog", { name: /shopping cart/i });
    expect(dialog).toBeInTheDocument();
    expect(dialog.getAttribute("aria-modal")).toBe("true");
  });

  it("closes on Escape so the drawer is not a keyboard trap", () => {
    render(<CartDrawer />);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(mockSetIsCartOpen).toHaveBeenCalledWith(false);
  });

  it("moves focus into the drawer on open", () => {
    render(<CartDrawer />);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: /close cart/i }));
  });
});
