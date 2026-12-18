import React from "react";
import { render } from "@testing-library/react";
import Featured3D from "./Featured3D";

describe("Featured3D", () => {
  it("falls back to the CSS poster when the device has no WebGL", () => {
    // jsdom has no WebGL context, which is exactly the fallback path.
    const { container } = render(<Featured3D />);

    const layer = container.querySelector(".featured-3d");
    expect(layer).toBeInTheDocument();
    expect(layer).toHaveClass("featured-3d--poster");
    expect(container.querySelector("canvas")).toBeNull();
  });

  it("stays decorative: hidden from assistive tech", () => {
    const { container } = render(<Featured3D />);
    expect(container.querySelector(".featured-3d")).toHaveAttribute("aria-hidden", "true");
  });

  it("renders without throwing when matchMedia is unavailable", () => {
    const original = window.matchMedia;
    // eslint-disable-next-line no-underscore-dangle
    delete window.matchMedia;

    expect(() => render(<Featured3D />)).not.toThrow();

    window.matchMedia = original;
  });
});
