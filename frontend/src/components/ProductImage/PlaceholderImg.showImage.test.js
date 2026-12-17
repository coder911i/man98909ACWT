import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import PlaceholderImg from "./PlaceholderImg";

/**
 * `showImage` opt-in.
 *
 * Product slots keep showing the pending-artwork placeholder on purpose - the
 * photography was removed pending cloud image IDs. But a bundled brand logo, an ISO
 * badge or a consultant portrait is not pending, and drawing a dashed "LOGIN" box
 * where the logo belongs is a defect. That is what this mode is for.
 */

const LOGO = "/static/media/Logo-New.abc123.png";

describe("PlaceholderImg", () => {
  it("shows the placeholder by default, keeping the source for later", () => {
    render(<PlaceholderImg slot="product" src="/uploads/p1.jpg" alt="Rudraksha" />);
    const img = screen.getByRole("img");
    expect(img.getAttribute("src")).toMatch(/^data:image\/svg\+xml/);
    expect(img).toHaveAttribute("data-image-src", "/uploads/p1.jpg");
  });

  it("renders the real image when showImage is set", () => {
    render(<PlaceholderImg slot="login" src={LOGO} alt="Astro Logical Solutions" showImage />);
    const img = screen.getByRole("img");
    expect(img).toHaveAttribute("src", LOGO);
    expect(img).toHaveAttribute("alt", "Astro Logical Solutions");
  });

  it("still shows the placeholder when showImage has no source", () => {
    render(<PlaceholderImg slot="login" showImage alt="Logo" />);
    expect(screen.getByRole("img").getAttribute("src")).toMatch(/^data:image\/svg\+xml/);
  });

  it("falls back to the placeholder if the real image fails to load", () => {
    render(<PlaceholderImg slot="login" src="/missing.png" alt="Logo" showImage />);
    const img = screen.getByRole("img");
    expect(img).toHaveAttribute("src", "/missing.png");

    // A missing file must degrade to the placeholder, not a broken-image icon.
    fireEvent.error(img);
    expect(screen.getByRole("img").getAttribute("src")).toMatch(/^data:image\/svg\+xml/);
  });
});
