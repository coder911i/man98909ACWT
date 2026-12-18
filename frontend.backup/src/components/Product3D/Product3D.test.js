import React from "react";
import { render } from "@testing-library/react";

// The WebGL branch needs a canvas that jsdom cannot provide, so the hook is
// mocked for those cases; the fallback tests below use the real hook.
const mockScene = { ready: false, poster: true };

jest.mock("../../three/useThreeScene", () => ({
  useThreeScene: () => ({
    containerRef: { current: null },
    canvasRef: { current: null },
    quality: mockScene.poster ? "off" : "high",
    poster: mockScene.poster,
    ready: mockScene.ready,
  }),
}));

// eslint-disable-next-line import/first
import Product3D from "./Product3D";

const IMAGE = "/uploads/products/p-1/front.webp";

describe("Product3D fallback", () => {
  beforeEach(() => {
    mockScene.poster = true;
    mockScene.ready = false;
  });

  it("falls back to the real photograph when the device has no WebGL", () => {
    const { container } = render(<Product3D imageUrl={IMAGE} alt="5 Mukhi Rudraksha" />);

    const poster = container.querySelector(".product-3d-poster");
    expect(poster).toBeInTheDocument();
    expect(poster).toHaveAttribute("src", IMAGE);
    expect(poster).toHaveAttribute("alt", "5 Mukhi Rudraksha");
    expect(container.querySelector("canvas")).toBeNull();
  });

  it("never leaves an empty stage behind", () => {
    const { container } = render(<Product3D imageUrl={IMAGE} alt="Bracelet" />);
    expect(container.querySelector(".product-3d--poster")).toBeInTheDocument();
  });
});

describe("Product3D 3D stage", () => {
  beforeEach(() => {
    mockScene.poster = false;
    mockScene.ready = true;
  });

  it("keeps the photograph underneath so the stage is never blank while loading", () => {
    const { container } = render(<Product3D imageUrl={IMAGE} alt="Bracelet" />);

    const base = container.querySelector(".product-3d-poster--base");
    expect(base).toBeInTheDocument();
    expect(base).toHaveAttribute("src", IMAGE);
    // Decorative: the wrapper already carries the accessible name.
    expect(base).toHaveAttribute("alt", "");
    expect(base.getAttribute("aria-hidden")).toBe("true");
  });

  it("marks itself ready so the cross-fade can run", () => {
    const { container } = render(<Product3D imageUrl={IMAGE} alt="Bracelet" />);

    const stage = container.querySelector(".product-3d");
    expect(stage).toHaveClass("product-3d--ready");
    expect(stage.getAttribute("aria-label")).toMatch(/3D view/);
    expect(container.querySelector("canvas")).toBeInTheDocument();
  });
});
