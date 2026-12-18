import React from "react";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import WhyChooseUs from "./WhyChooseUs";

const renderWithRouter = () =>
  render(
    <MemoryRouter>
      <WhyChooseUs />
    </MemoryRouter>
  );

describe("WhyChooseUs", () => {
  it("shows the four trust points the product page already publishes", () => {
    renderWithRouter();

    expect(screen.getByText("100% Original")).toBeInTheDocument();
    expect(screen.getByText("Lab Certified")).toBeInTheDocument();
    expect(screen.getByText("Premium Quality")).toBeInTheDocument();
    expect(screen.getByText("Secure Packaging")).toBeInTheDocument();
  });

  it("states only the shipping facts the published policy states", () => {
    renderWithRouter();

    expect(screen.getByText("Free shipping across India")).toBeInTheDocument();
    expect(screen.getByText(/within 4 business days/i)).toBeInTheDocument();
  });

  it("links to the real shipping policy route", () => {
    renderWithRouter();

    // The route is capitalised in the router; a lowercase link would 404.
    expect(screen.getByRole("link", { name: /shipping policy/i })).toHaveAttribute(
      "href",
      "/Shipping-Policy"
    );
  });

  it("makes no claim the site does not already publish", () => {
    renderWithRouter();

    // Guard against the classic invented testimonials/claims creeping back in.
    expect(screen.queryByText(/award/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/years of experience/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/1000\+|lakh\+|crore\+/i)).not.toBeInTheDocument();
  });
});
