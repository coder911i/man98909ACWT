import React from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import ProductDetails from "./ProductDetails";
import * as productApi from "../api/productApi";
import * as couponApi from "../api/couponApi";
import * as reviewApi from "../api/reviewApi";
import { useAuth } from "../context/AuthContext";
import { gemstoneGroups, idOf } from "../utils/productOptions.fixtures";

jest.mock("../components/Header/Header", () => () => null);
jest.mock("../components/Footer/Footer", () => () => null);
jest.mock("../components/RudrakshaSection/RudrakshaVideos", () => () => null);
jest.mock("../components/RudrakshaSection/ProductCard", () => () => null);
jest.mock("react-helmet-async", () => ({ Helmet: () => null }));
jest.mock("../context/AuthContext", () => ({ useAuth: jest.fn() }));
jest.mock("../context/CartContext", () => ({ useCart: () => ({ addToCart: () => {} }) }));
jest.mock("../api/productVideoApi");
jest.mock("../api/productApi");
jest.mock("../api/couponApi");
jest.mock("../api/reviewApi");
// CRA 5's jest cannot resolve react-router v7's "react-router/dom" export; only RouterProvider lives there.
jest.mock("react-router/dom", () => ({ RouterProvider: () => null }), { virtual: true });

const mockNavigate = jest.fn();
jest.mock("react-router-dom", () => {
  // jsdom (in CRA 5) has no TextEncoder, which react-router v7 needs at load time.
  const util = require("util");
  global.TextEncoder = global.TextEncoder || util.TextEncoder;
  global.TextDecoder = global.TextDecoder || util.TextDecoder;
  return { ...jest.requireActual("react-router-dom"), useNavigate: () => mockNavigate };
});

const groups = gemstoneGroups();
const id = (label) => idOf(groups, label);

const product = (extra = {}) => ({
  id: "p1",
  name: "Blue Sapphire",
  slug: "blue-sapphire",
  price: "5000",
  category: { name: "Gemstones", isActive: true },
  subcategory: null,
  images: [],
  optionGroups: groups,
  faqs: [],
  ...extra,
});

const renderPage = async (p = product()) => {
  productApi.getProductById.mockResolvedValue({ success: true, data: p });
  render(
    <MemoryRouter initialEntries={["/product/blue-sapphire"]}>
      <Routes>
        <Route path="/product/:id" element={<ProductDetails />} />
      </Routes>
    </MemoryRouter>
  );
  // the page applies its default ("Loose") right after the product loads
  const loose = await screen.findByRole("button", { name: /Loose/ });
  await waitFor(() => expect(loose).toHaveAttribute("aria-pressed", "true"));
};

const totalPrice = () => within(document.querySelector(".total-price-row")).getByText(/₹/).textContent;
const buyNow = () => userEvent.click(screen.getByRole("button", { name: /buy now/i }));
const handedToCheckout = () => mockNavigate.mock.calls[0];

beforeEach(() => {
  jest.clearAllMocks();
  window.HTMLElement.prototype.scrollIntoView = jest.fn();
  useAuth.mockReturnValue({ isLoggedIn: false, accessToken: null });
  productApi.getRelatedProducts.mockResolvedValue({ success: true, data: {} });
  couponApi.getCouponsForProduct.mockResolvedValue({ success: true, data: [] });
  couponApi.getLoginOffer.mockResolvedValue({ success: false });
  couponApi.validateCoupon.mockResolvedValue({ success: true, data: { code: "SAVE10", discountAmount: 100 } });
  reviewApi.getProductReviews.mockResolvedValue({ success: true, data: { reviews: [], summary: { averageRating: 0, totalReviews: 0 } } });
  reviewApi.getMyReview.mockResolvedValue({ success: false });
});

describe("product page - options and quantity reach the order", () => {
  it("starts loose at the plain product price, and Buy Now sends that choice", async () => {
    await renderPage();
    expect(totalPrice()).toBe("₹5,000");
    buyNow();
    const [path, { state }] = handedToCheckout();
    expect(path).toBe("/checkout");
    expect(state.items).toEqual([{ productId: "p1", quantity: 1, selectedChoiceIds: [id("Loose")] }]);
    expect(state.summary).toMatchObject({ unitPrice: 5000, subtotal: 5000, total: 5000, quantity: 1 });
  });

  it("a silver ring, size 6, both certificates, quantity 2: the total, the summary and the order agree", async () => {
    await renderPage();
    userEvent.click(screen.getByRole("button", { name: /Ring/ }));
    userEvent.selectOptions(screen.getByRole("combobox", { name: "Metal" }), "Silver");
    userEvent.click(screen.getByRole("button", { name: /RD1/ }));
    userEvent.selectOptions(screen.getByRole("combobox", { name: "Ring size" }), "6");
    userEvent.click(screen.getByRole("checkbox", { name: /General certificate/ }));
    userEvent.click(screen.getByRole("checkbox", { name: /X-ray certificate/ }));

    // one piece: 5,000 + 8,000 + 200 + 500
    expect(totalPrice()).toBe("₹13,700");

    userEvent.click(screen.getByRole("button", { name: "+" }));
    expect(totalPrice()).toBe("₹27,400"); // the whole configuration, twice
    const summary = within(document.querySelector(".premium-price-summary"));
    expect(summary.getByText("× 2")).toBeInTheDocument();
    expect(summary.getByText("+ ₹8,000")).toBeInTheDocument(); // each priced option is listed
    expect(summary.getByText("+ ₹200")).toBeInTheDocument();
    expect(summary.getByText(/Your selection: Ring › Silver › RD1 • Ring size: 6 • Lab certificate: General certificate, X-ray certificate/)).toBeInTheDocument();

    buyNow();
    const [, { state }] = handedToCheckout();
    expect(state.items).toEqual([
      {
        productId: "p1",
        quantity: 2,
        selectedChoiceIds: [id("Ring › Silver › RD1"), id("6"), id("General certificate"), id("X-ray certificate")],
      },
    ]);
    expect(state.summary).toMatchObject({
      quantity: 2,
      unitPrice: 13700,
      subtotal: 27400,
      total: 27400,
      optionsLabel: "Ring › Silver › RD1 • Ring size: 6 • Lab certificate: General certificate, X-ray certificate",
    });
  });

  it("will not go to checkout while a required choice is missing, and points at it", async () => {
    await renderPage();
    userEvent.click(screen.getByRole("button", { name: /Ring/ })); // a ring, but no metal / design yet
    buyNow();
    expect(mockNavigate).not.toHaveBeenCalled();
    expect(await screen.findByRole("alert")).toHaveTextContent(/Please select (metal|design|style)/i);

    userEvent.selectOptions(screen.getByRole("combobox", { name: "Metal" }), "Copper");
    userEvent.click(screen.getByRole("button", { name: /RD2/ }));
    buyNow();
    expect(mockNavigate).not.toHaveBeenCalled(); // the ring size is still missing
    expect(await screen.findByText("Please select ring size.")).toBeInTheDocument();

    userEvent.selectOptions(screen.getByRole("combobox", { name: "Ring size" }), "7");
    buyNow();
    expect(mockNavigate).toHaveBeenCalledTimes(1);
    expect(handedToCheckout()[1].state.items[0].selectedChoiceIds).toEqual([id("Ring › Copper › RD2"), id("7")]);
  });

  it("a coupon is checked against the same options and quantity, and dropped when they change", async () => {
    useAuth.mockReturnValue({ isLoggedIn: true, accessToken: "tok" });
    await renderPage();
    userEvent.click(screen.getByRole("button", { name: /Pendant/ }));
    userEvent.selectOptions(screen.getByRole("combobox", { name: "Metal" }), "Silver");
    userEvent.click(screen.getByRole("button", { name: /PD1/ }));

    userEvent.type(screen.getByPlaceholderText(/coupon/i), "SAVE10");
    userEvent.click(screen.getByRole("button", { name: /^apply$/i }));
    await waitFor(() => expect(document.querySelector(".coupon-applied-row")).toHaveTextContent("SAVE10"));
    expect(couponApi.validateCoupon).toHaveBeenLastCalledWith("SAVE10", [{ productId: "p1", quantity: 1, selectedChoiceIds: [id("Pendant › Silver › PD1")] }], "tok");
    expect(totalPrice()).toBe("₹7,100"); // 5,000 + 2,200 - 100

    // changing the options invalidates the discount that was worked out for the old ones
    userEvent.click(screen.getByRole("button", { name: /Loose/ }));
    await waitFor(() => expect(document.querySelector(".coupon-applied-row")).toBeNull());
    expect(totalPrice()).toBe("₹5,000");
  });

  it("a product without options shows no option steps and is bought as price x quantity", async () => {
    productApi.getProductById.mockResolvedValue({ success: true, data: product({ name: "Tulsi Mala", category: { name: "Tulsi", isActive: true }, optionGroups: [] }) });
    render(
      <MemoryRouter initialEntries={["/product/tulsi-mala"]}>
        <Routes>
          <Route path="/product/:id" element={<ProductDetails />} />
        </Routes>
      </MemoryRouter>
    );
    await screen.findByRole("button", { name: /buy now/i });
    expect(screen.queryByText("LAB CERTIFICATE")).not.toBeInTheDocument();
    expect(totalPrice()).toBe("₹5,000");

    userEvent.click(screen.getByRole("button", { name: "+" }));
    userEvent.click(screen.getByRole("button", { name: "+" }));
    expect(totalPrice()).toBe("₹15,000");

    buyNow();
    const [, { state }] = handedToCheckout();
    expect(state.items).toEqual([{ productId: "p1", quantity: 3, selectedChoiceIds: [] }]);
    expect(state.summary).toMatchObject({ unitPrice: 5000, subtotal: 15000, total: 15000, optionsLabel: "" });
  });
});

describe("product page - offers come only from the admin's coupons", () => {
  const fakeOffers = () => {
    expect(screen.queryByText("Offers for you")).not.toBeInTheDocument();
    expect(screen.queryByText(/FREEMUKHI|FREEBRACELET/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Get Free 5 Mukhi|Get Free Bracelet/)).not.toBeInTheDocument();
  };

  it("shows no offers at all when the admin has none", async () => {
    await renderPage();
    fakeOffers();
    expect(document.querySelector(".coupons-section")).toBeNull();
    expect(document.querySelector(".coupon-suggestions")).toBeNull();
  });

  it("does not bring the old fake offers back for a product that carries offer fields", async () => {
    await renderPage(product({ offerCode: "FREEMUKHI", braceletCode: "FREEBRACELET" }));
    fakeOffers();
  });

  it("shows the coupons the admin created, and only those", async () => {
    couponApi.getCouponsForProduct.mockResolvedValue({
      success: true,
      data: [{ id: "c1", code: "DIWALI10", discountType: "percentage", discountValue: 10, description: "Festive offer", minOrderAmount: 0 }],
    });
    await renderPage();
    await waitFor(() => expect(document.querySelector(".coupons-section")).not.toBeNull());
    const section = within(document.querySelector(".coupons-section"));
    expect(section.getByText("DIWALI10")).toBeInTheDocument();
    expect(section.getByText("Festive offer")).toBeInTheDocument();
    expect(document.querySelector(".coupon-suggestions")).toHaveTextContent("DIWALI10");
    fakeOffers();
  });
});
