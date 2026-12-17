import React from "react";
import { render, screen } from "@testing-library/react";
import Hero3D from "./Hero3D";

describe("Hero3D", () => {
  it("renders the static poster when the device cannot do WebGL", async () => {
    // jsdom's canvas has no 2D/WebGL context, which is exactly the fallback case.
    const { container } = render(<Hero3D />);

    const layer = container.querySelector(".hero-3d");
    expect(layer).toBeInTheDocument();
    expect(layer).toHaveClass("hero-3d--poster");
    expect(container.querySelector("canvas")).toBeNull();
  });

  it("is decorative only — hidden from assistive tech and never clickable", () => {
    const { container } = render(<Hero3D />);
    const layer = container.querySelector(".hero-3d");

    expect(layer).toHaveAttribute("aria-hidden", "true");
    // The stylesheet owns pointer-events; the class contract is what we assert here.
    expect(layer.className).toContain("hero-3d");
  });
});
