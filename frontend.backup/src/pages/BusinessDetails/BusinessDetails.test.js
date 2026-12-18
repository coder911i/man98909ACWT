import React from "react";
import { render, screen } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter } from "react-router-dom";
import BusinessDetails from "./BusinessDetails";

jest.mock("../../components/Header/Header", () => () => <header />);
jest.mock("../../components/Footer/Footer", () => () => <footer />);

const renderPage = () =>
  render(
    <HelmetProvider>
      <MemoryRouter>
        <BusinessDetails />
      </MemoryRouter>
    </HelmetProvider>
  );

describe("BusinessDetails", () => {
  it("prints the registered office the Terms and Contact pages already publish", () => {
    renderPage();

    expect(screen.getByText("Shiva Aangan, Bachan Singh Colony")).toBeInTheDocument();
    expect(screen.getByText("Muzaffarnagar, Uttar Pradesh 251001")).toBeInTheDocument();
  });

  it("prints the support address the footer already publishes", () => {
    renderPage();

    expect(screen.getByRole("link", { name: "support@astrologicalsolutions.in" })).toHaveAttribute(
      "href",
      "mailto:support@astrologicalsolutions.in"
    );
  });

  it("does not print a GSTIN it does not have", () => {
    renderPage();

    // The value is unknown, so the row must not exist at all — a placeholder that
    // looks like a tax registration would be worse than an absent row. The word
    // "GSTIN" does appear in the invoice paragraph, so scope this to the list.
    const list = document.querySelector(".bd-list");
    expect(list.textContent).not.toMatch(/GSTIN/i);
    expect(list.textContent).not.toMatch(/[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]/);
  });

  it("still tells the buyer their invoice carries their own GSTIN", () => {
    renderPage();

    expect(screen.getByText(/if you need your gstin printed/i)).toBeInTheDocument();
  });

  it("links to the published policies", () => {
    renderPage();

    expect(screen.getByRole("link", { name: /terms & conditions/i })).toHaveAttribute(
      "href",
      "/terms-and-conditions"
    );
    expect(screen.getByRole("link", { name: /refund & return policy/i })).toHaveAttribute(
      "href",
      "/refund-Policy"
    );
  });
});
