import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import AdminBanners from "./AdminBanners";

const mockFetch = (payload, ok = true) => {
  global.fetch = jest.fn(async () => ({ ok, json: async () => payload }));
};

const banner = (overrides = {}) => ({
  id: "b1",
  title: "Rudraksha for every intention",
  subtitle: "Hand-picked beads",
  isActive: true,
  sortOrder: 0,
  ...overrides,
});

const listResponse = (banners = [banner()]) => ({ data: { banners } });

describe("AdminBanners", () => {
  afterEach(() => delete global.fetch);

  it("lists existing banners", async () => {
    mockFetch(listResponse());
    render(<AdminBanners token="t" />);

    expect(await screen.findByText("Rudraksha for every intention")).toBeInTheDocument();
  });

  it("says the homepage keeps its built-in hero when there are none", async () => {
    mockFetch(listResponse([]));
    render(<AdminBanners token="t" />);

    expect(await screen.findByText(/built-in hero/i)).toBeInTheDocument();
  });

  it("refuses a banner with no title before calling the API", async () => {
    mockFetch(listResponse());
    render(<AdminBanners token="t" />);
    await screen.findByText("Rudraksha for every intention");

    const callsBefore = global.fetch.mock.calls.length;
    fireEvent.click(screen.getByRole("button", { name: /add banner/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/needs a title/i);
    expect(global.fetch.mock.calls.length).toBe(callsBefore);
  });

  it("creates a banner", async () => {
    mockFetch(listResponse());
    render(<AdminBanners token="t" />);
    await screen.findByText("Rudraksha for every intention");

    fireEvent.change(screen.getByLabelText(/^title/i), { target: { value: "Diwali offer" } });
    fireEvent.click(screen.getByRole("button", { name: /add banner/i }));

    await waitFor(() => {
      const post = global.fetch.mock.calls.find(([, opts]) => opts && opts.method === "POST");
      expect(post).toBeDefined();
      expect(JSON.parse(post[1].body).title).toBe("Diwali offer");
    });
  });

  it("hides a banner instead of deleting it", async () => {
    mockFetch(listResponse());
    render(<AdminBanners token="t" />);
    await screen.findByText("Rudraksha for every intention");

    fireEvent.click(screen.getByRole("button", { name: /^hide$/i }));

    await waitFor(() => {
      const put = global.fetch.mock.calls.find(([, opts]) => opts && opts.method === "PUT");
      expect(JSON.parse(put[1].body).isActive).toBe(false);
    });
  });

  it("deletes a banner", async () => {
    mockFetch(listResponse());
    render(<AdminBanners token="t" />);
    await screen.findByText("Rudraksha for every intention");

    fireEvent.click(screen.getByRole("button", { name: /delete/i }));

    await waitFor(() =>
      expect(global.fetch.mock.calls.some(([, opts]) => opts && opts.method === "DELETE")).toBe(true)
    );
  });

  it("surfaces a failure instead of pretending it saved", async () => {
    mockFetch(listResponse());
    render(<AdminBanners token="t" />);
    await screen.findByText("Rudraksha for every intention");

    mockFetch({ message: "Could not save the banner." }, false);
    fireEvent.change(screen.getByLabelText(/^title/i), { target: { value: "Diwali" } });
    fireEvent.click(screen.getByRole("button", { name: /add banner/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/could not save/i);
  });
});
