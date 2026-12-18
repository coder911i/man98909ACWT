import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import NewArrivals from "./NewArrivals";

const mockNavigate = jest.fn();
jest.mock("react-router-dom", () => ({ useNavigate: () => mockNavigate }));

const product = (overrides = {}) => ({
  id: "p1",
  name: "5 Mukhi Rudraksha",
  slug: "5-mukhi",
  price: 1200,
  images: [{ imageUrl: "/uploads/p1.webp", isPrimary: true }],
  ...overrides,
});

const mockFetch = (payload, ok = true) => {
  global.fetch = jest.fn(async () => ({ ok, json: async () => payload }));
};

describe("NewArrivals", () => {
  afterEach(() => {
    delete global.fetch;
    mockNavigate.mockClear();
  });

  it("renders products the API returned, newest first by default", async () => {
    mockFetch({ data: { products: [product()] } });

    render(<NewArrivals />);

    expect(await screen.findByText("5 Mukhi Rudraksha")).toBeInTheDocument();
    expect(screen.getByText("₹1,200")).toBeInTheDocument();
    // No sort parameter is sent: the API's default is already newest-first.
    // The component now also reads its badge window from settings, so the
    // products call is no longer necessarily the first one.
    const productCall = global.fetch.mock.calls
      .map((call) => String(call[0]))
      .find((url) => url.includes("/products?limit="));
    expect(productCall).toContain("/products?limit=8");
  });

  it("opens the product page when a card is clicked", async () => {
    mockFetch({ data: { products: [product()] } });

    render(<NewArrivals />);
    fireEvent.click(await screen.findByRole("button", { name: /5 Mukhi Rudraksha/i }));

    expect(mockNavigate).toHaveBeenCalledWith("/product/5-mukhi");
  });

  it("stays out of the way when there is nothing to show", async () => {
    mockFetch({ data: { products: [] } });

    const { container } = render(<NewArrivals />);

    await waitFor(() =>
      expect(container.querySelector(".new-arrivals")).toBeNull()
    );
  });

  it("hides itself when the request fails instead of showing an empty band", async () => {
    mockFetch({}, false);

    const { container } = render(<NewArrivals />);

    await waitFor(() =>
      expect(container.querySelector(".new-arrivals")).toBeNull()
    );
  });
});
