import React from "react";
import { render, screen } from "@testing-library/react";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key) => key }),
}));

import ProductSpecs from "./ProductSpecs";

const fullProduct = {
  id: "p1",
  mukhiCount: 5,
  beadSizeMm: "8",
  braceletSizes: "S, M, L",
  material: "Rudraksha, red thread",
  origin: "Nepal",
  isCertified: true,
  certificationUrl: "https://example.com/cert.pdf",
};

describe("ProductSpecs", () => {
  it("renders every filled specification", () => {
    render(<ProductSpecs product={fullProduct} />);

    expect(screen.getByText("product.specifications")).toBeInTheDocument();
    expect(screen.getByText("product.mukhi")).toBeInTheDocument();
    expect(screen.getByText("5")).toBeInTheDocument();
    // Bead size carries its unit so "8" cannot be read as centimetres.
    expect(screen.getByText("8 mm")).toBeInTheDocument();
    expect(screen.getByText("S, M, L")).toBeInTheDocument();
    expect(screen.getByText("Nepal")).toBeInTheDocument();
  });

  it("links to the certificate when one is on file", () => {
    render(<ProductSpecs product={fullProduct} />);

    expect(screen.getByText("product.certified")).toBeInTheDocument();
    const link = screen.getByText("product.certificateView");
    expect(link).toHaveAttribute("href", "https://example.com/cert.pdf");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("omits rows that have no value", () => {
    render(<ProductSpecs product={{ id: "p2", mukhiCount: 1 }} />);

    expect(screen.getByText("product.mukhi")).toBeInTheDocument();
    expect(screen.queryByText("product.material")).not.toBeInTheDocument();
    expect(screen.queryByText("product.braceletSize")).not.toBeInTheDocument();
    expect(screen.queryByText("product.certified")).not.toBeInTheDocument();
  });

  it("renders nothing at all for a product with no details", () => {
    const { container } = render(<ProductSpecs product={{ id: "p3" }} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("survives a null product", () => {
    const { container } = render(<ProductSpecs product={null} />);
    expect(container).toBeEmptyDOMElement();
  });
});
