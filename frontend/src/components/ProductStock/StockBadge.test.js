import React from "react";
import { render, screen } from "@testing-library/react";

// Keep the assertions about behaviour, not about translation files.
jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key, options) =>
      options && options.count !== undefined ? `${key}:${options.count}` : key,
  }),
}));

import StockBadge from "./StockBadge";

describe("StockBadge", () => {
  it("says in stock when there is plenty", () => {
    render(<StockBadge quantity={12} status="active" />);
    expect(screen.getByRole("status")).toHaveTextContent("product.stock.in");
  });

  it("shows the remaining count when stock is low", () => {
    render(<StockBadge quantity={3} status="active" />);
    expect(screen.getByRole("status")).toHaveTextContent("product.stock.low:3");
  });

  it("says out of stock at zero and for a draft product", () => {
    const { rerender } = render(<StockBadge quantity={0} status="active" />);
    expect(screen.getByRole("status")).toHaveTextContent("product.stock.out");

    rerender(<StockBadge quantity={9} status="draft" />);
    expect(screen.getByRole("status")).toHaveTextContent("product.stock.unavailable");
  });

  it("treats a missing quantity as zero rather than crashing", () => {
    render(<StockBadge />);
    expect(screen.getByRole("status")).toHaveTextContent("product.stock.out");
  });
});
