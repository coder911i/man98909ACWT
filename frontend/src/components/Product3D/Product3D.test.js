import React from "react";
import { render, screen } from "@testing-library/react";
import Product3D from "./Product3D";
import { useThreeQuality } from "../../three/useThreeScene";
import { QUALITY } from "../../three/capabilities";

const IMAGE = "/uploads/products/p-1/front.webp";

describe("Product3D", () => {
  it("falls back to the real photograph when the device has no WebGL", () => {
    // jsdom has no WebGL context, which is exactly the fallback path.
    const { container } = render(<Product3D imageUrl={IMAGE} alt="5 Mukhi Rudraksha" />);

    const poster = container.querySelector(".product-3d-poster");
    expect(poster).toBeInTheDocument();
    expect(poster).toHaveAttribute("src", IMAGE);
    expect(poster).toHaveAttribute("alt", "5 Mukhi Rudraksha");
    expect(container.querySelector("canvas")).toBeNull();
  });

  it("never leaves an empty stage behind", () => {
    const { container } = render(<Product3D imageUrl={IMAGE} alt="Bracelet" />);
    expect(container.querySelector(".product-3d")).toBeInTheDocument();
    expect(container.querySelector(".product-3d--poster")).toBeInTheDocument();
  });
});

describe("useThreeQuality", () => {
  const Probe = () => {
    const quality = useThreeQuality();
    return <span data-testid="q">{quality || "pending"}</span>;
  };

  it("reports OFF where WebGL is unavailable, so the toggle is not offered", () => {
    render(<Probe />);
    expect(screen.getByTestId("q")).toHaveTextContent(QUALITY.OFF);
  });
});
