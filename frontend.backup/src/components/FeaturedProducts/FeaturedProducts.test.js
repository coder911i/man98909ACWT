import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import FeaturedProducts from "./FeaturedProducts";

const mockNavigate = jest.fn();
jest.mock("react-router-dom", () => ({ useNavigate: () => mockNavigate }));

const product = (overrides = {}) => ({
  id: "p1",
  name: "Featured Bead",
  slug: "featured-bead",
  price: 2100,
  images: [{ imageUrl: "/uploads/p1.webp", isPrimary: true }],
  ...overrides,
});

const mockFetch = (payload, ok = true) => {
  global.fetch = jest.fn(async () => ({ ok, json: async () => payload }));
};

describe("FeaturedProducts", () => {
  afterEach(() => {
    delete global.fetch;
    mockNavigate.mockClear();
  });

  it("asks only for products an admin featured", async () => {
    mockFetch({ data: { products: [product()] } });

    render(<FeaturedProducts />);
    await screen.findByText("Featured Bead");

    expect(global.fetch.mock.calls[0][0]).toContain("/products/featured?limit=4");
  });

  it("shows the price and opens the product page", async () => {
    mockFetch({ data: { products: [product()] } });

    render(<FeaturedProducts />);
    expect(await screen.findByText("₹2,100")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /featured bead/i }));
    expect(mockNavigate).toHaveBeenCalledWith("/product/featured-bead");
  });

  it("stays out of the way when nothing is featured", async () => {
    mockFetch({ data: { products: [] } });

    const { container } = render(<FeaturedProducts />);
    await waitFor(() => expect(container.querySelector(".featured-products")).toBeNull());
  });

  it("hides itself when the request fails", async () => {
    mockFetch({}, false);

    const { container } = render(<FeaturedProducts />);
    await waitFor(() => expect(container.querySelector(".featured-products")).toBeNull());
  });
});
