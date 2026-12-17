import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import Reviews from "./Reviews";

const review = (overrides = {}) => ({
  id: "r1",
  rating: 5,
  comment: "The bead is exactly as described.",
  createdAt: "2026-12-10T10:00:00Z",
  product: { name: "5 Mukhi Rudraksha", slug: "5-mukhi" },
  authorName: "Asha",
  ...overrides,
});

const mockFetch = (payload, ok = true) => {
  global.fetch = jest.fn(async () => ({
    ok,
    json: async () => payload,
  }));
};

describe("Reviews", () => {
  afterEach(() => {
    delete global.fetch;
  });

  it("renders real reviews from the API, not a hardcoded list", async () => {
    mockFetch({ data: { items: [review()] } });

    render(<Reviews />);

    expect(await screen.findByText("The bead is exactly as described.")).toBeInTheDocument();
    expect(screen.getByText("Asha")).toBeInTheDocument();
    // The product name stands where the old fake "country" used to be.
    expect(screen.getByText("5 Mukhi Rudraksha")).toBeInTheDocument();
  });

  it("reports the rating it actually has, not an invented one", async () => {
    mockFetch({
      data: { items: [review({ id: "r1", rating: 5 }), review({ id: "r2", rating: 3, comment: "Okay." })] },
    });

    render(<Reviews />);

    expect(await screen.findByText(/4 out of 5 · 2 reviews/)).toBeInTheDocument();
    expect(screen.queryByText(/400\+ reviews/)).not.toBeInTheDocument();
    expect(screen.queryByText(/4\.9/)).not.toBeInTheDocument();
  });

  it("asks for a first review when there are none", async () => {
    mockFetch({ data: { items: [] } });

    render(<Reviews />);

    expect(await screen.findByText(/be the first to review/i)).toBeInTheDocument();
    expect(await screen.findByText(/no reviews yet/i)).toBeInTheDocument();
  });

  it("degrades gracefully when the request fails", async () => {
    mockFetch({}, false);

    render(<Reviews />);

    expect(await screen.findByText(/unavailable right now/i)).toBeInTheDocument();
  });

  it("never shows a stock portrait or a stock customer name", async () => {
    mockFetch({ data: { items: [review({ authorName: "Asha" })] } });

    render(<Reviews />);
    await screen.findByText("Asha");

    expect(document.querySelector('img[src*="randomuser"]')).toBeNull();
    expect(screen.queryByText("Ramesh K.")).not.toBeInTheDocument();
  });
});
