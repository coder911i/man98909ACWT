import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import ProductDetails from "./ProductDetails";
import * as productApi from "../api/productApi";
import * as couponApi from "../api/couponApi";
import * as reviewApi from "../api/reviewApi";
import * as videoApi from "../api/productVideoApi";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import API from "../config";

jest.mock("../components/Header/Header", () => () => null);
jest.mock("../components/Footer/Footer", () => () => null);
jest.mock("../components/RudrakshaSection/RudrakshaVideos", () => () => null);
jest.mock("../components/RudrakshaSection/ProductCard", () => () => null);
jest.mock("react-helmet-async", () => ({ Helmet: () => null }));
jest.mock("../context/AuthContext", () => ({ useAuth: jest.fn() }));
jest.mock("../context/CartContext", () => ({ useCart: jest.fn() }));
jest.mock("../api/productApi");
jest.mock("../api/couponApi");
jest.mock("../api/reviewApi");
jest.mock("../api/productVideoApi");
// CRA 5's jest cannot resolve react-router v7's "react-router/dom" export; only RouterProvider lives there.
jest.mock("react-router/dom", () => ({ RouterProvider: () => null }), { virtual: true });
jest.mock("react-router-dom", () => {
  // jsdom (in CRA 5) has no TextEncoder, which react-router v7 needs at load time.
  const util = require("util");
  global.TextEncoder = global.TextEncoder || util.TextEncoder;
  global.TextDecoder = global.TextDecoder || util.TextDecoder;
  return jest.requireActual("react-router-dom");
});

const HOST = API.replace(/\/api\/v1\/?$/, "");
const product = {
  id: "p1",
  name: "Blue Sapphire",
  slug: "blue-sapphire",
  price: "5000",
  category: { name: "Gemstones", isActive: true },
  subcategory: null,
  images: [
    { imageUrl: "/uploads/products/p1/a_full.webp", isPrimary: true },
    { imageUrl: "/uploads/products/p1/b_full.webp", isPrimary: false },
  ],
  optionGroups: [],
  faqs: [],
};
const video = { id: "v1", productId: "p1", videoUrl: "/uploads/products/p1/c_video.mp4" };

beforeEach(() => {
  useAuth.mockReturnValue({ isLoggedIn: false, accessToken: null });
  useCart.mockReturnValue({ addToCart: jest.fn() });
  productApi.getProductById.mockResolvedValue({ success: true, data: product });
  productApi.getRelatedProducts.mockResolvedValue({ success: true, data: {} });
  couponApi.getCouponsForProduct.mockResolvedValue({ success: true, data: [] });
  couponApi.getLoginOffer.mockResolvedValue({ success: false });
  reviewApi.getProductReviews.mockResolvedValue({
    success: true,
    data: { reviews: [], summary: { averageRating: 0, totalReviews: 0 } },
  });
  reviewApi.getMyReview.mockResolvedValue({ success: false });
  videoApi.getProductVideo.mockResolvedValue({ success: true, data: video });
});

const renderPage = async () => {
  render(
    <MemoryRouter initialEntries={["/product/blue-sapphire"]}>
      <Routes>
        <Route path="/product/:id" element={<ProductDetails />} />
      </Routes>
    </MemoryRouter>,
  );
  await screen.findByRole("heading", { level: 1, name: "Blue Sapphire" });
  await waitFor(() => expect(videoApi.getProductVideo).toHaveBeenCalledWith("p1"));
};

const playThumb = () => screen.queryByRole("button", { name: "Play product video" });
const player = () => screen.queryByLabelText("Blue Sapphire video");
// Product images are placeholders now, so the gallery is found by its slot name
// rather than by an <img> src or alt.
const mainPhoto = () => document.querySelector('[data-image-slot="product-main"]');
const thumb = (n) => document.querySelector(`[data-image-slot="product-thumb-${n}"]`);

describe("product page gallery with a video", () => {
  it("starts on the main photo and adds one video thumbnail after the photos", async () => {
    await renderPage();
    expect(await screen.findByRole("button", { name: "Play product video" })).toHaveAttribute("aria-pressed", "false");
    expect(mainPhoto()).toBeInTheDocument();
    expect(player()).not.toBeInTheDocument();
  });

  it("plays the video in place of the main photo, and a photo thumbnail brings the photo back", async () => {
    await renderPage();
    userEvent.click(await screen.findByRole("button", { name: "Play product video" }));

    expect(player()).toHaveAttribute("src", `${HOST}/uploads/products/p1/c_video.mp4`);
    expect(player()).toHaveAttribute("controls");
    expect(player()).toHaveAttribute("playsinline");
    expect(mainPhoto()).not.toBeInTheDocument();
    expect(playThumb()).toHaveAttribute("aria-pressed", "true");

    userEvent.click(thumb(2));

    expect(player()).not.toBeInTheDocument();
    expect(mainPhoto()).toBeInTheDocument();
    expect(playThumb()).toHaveAttribute("aria-pressed", "false");
  });

  it("shows only the photos when the product has no video", async () => {
    videoApi.getProductVideo.mockResolvedValue({ success: true, data: null });
    await renderPage();
    expect(playThumb()).not.toBeInTheDocument();
    expect(mainPhoto()).toBeInTheDocument();
  });

  it("still shows the product when the video cannot be fetched", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    videoApi.getProductVideo.mockRejectedValue(new TypeError("Failed to fetch"));
    await renderPage();
    expect(mainPhoto()).toBeInTheDocument();
    expect(playThumb()).not.toBeInTheDocument();
    console.error.mockRestore();
  });

  it("tells the buyer when the video cannot be played, and the photos still work", async () => {
    await renderPage();
    userEvent.click(await screen.findByRole("button", { name: "Play product video" }));
    fireEvent.error(player());

    expect(screen.getByRole("alert")).toHaveTextContent(/can't be played/);
    userEvent.click(thumb(1));
    expect(mainPhoto()).toBeInTheDocument();
  });
});
