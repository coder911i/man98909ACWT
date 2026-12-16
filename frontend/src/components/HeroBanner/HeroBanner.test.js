import React from "react";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import HeroBanner from "./HeroBanner";
import { getBanners } from "../../api/bannerApi";

jest.mock("../../api/bannerApi", () => ({ getBanners: jest.fn() }));

const renderHero = () =>
  render(
    <MemoryRouter>
      <HeroBanner />
    </MemoryRouter>
  );

describe("HeroBanner", () => {
  it("shows the built-in hero when the admin has published nothing", async () => {
    getBanners.mockResolvedValue({ ok: true, data: [] });

    renderHero();

    expect(
      await screen.findByText("Rudraksha, gemstones and consultations in one place")
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /book a consultation/i })).toBeInTheDocument();
  });

  it("shows the built-in hero when the request fails, not a blank band", async () => {
    getBanners.mockResolvedValue({ ok: false, data: [] });

    renderHero();

    expect(
      await screen.findByText(/rudraksha, gemstones and consultations/i)
    ).toBeInTheDocument();
  });

  it("shows the published banner once there is one", async () => {
    getBanners.mockResolvedValue({
      ok: true,
      data: [
        {
          id: "b1",
          title: "Diwali offer",
          subtitle: "Up to 20% off",
          ctaLabel: "Shop now",
          ctaHref: "/shop/rudrakshas",
        },
      ],
    });

    renderHero();

    expect(await screen.findByText("Diwali offer")).toBeInTheDocument();
    expect(screen.getByText("Up to 20% off")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Shop now" })).toHaveAttribute(
      "href",
      "/shop/rudrakshas"
    );
  });

  it("does not show the default secondary button over a published banner", async () => {
    getBanners.mockResolvedValue({
      ok: true,
      data: [{ id: "b1", title: "Diwali offer", ctaLabel: "Shop now", ctaHref: "/shop" }],
    });

    renderHero();
    await screen.findByText("Diwali offer");

    expect(screen.queryByRole("link", { name: /book a consultation/i })).not.toBeInTheDocument();
  });

  it("renders a banner with no subtitle without leaving an empty paragraph", async () => {
    getBanners.mockResolvedValue({
      ok: true,
      data: [{ id: "b1", title: "Just a title", subtitle: null }],
    });

    renderHero();
    await screen.findByText("Just a title");

    expect(document.querySelector(".hero-banner-text")).toBeNull();
  });
});
