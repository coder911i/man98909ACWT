import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import AdminContent from "./AdminContent";

const mockFetch = (payload, ok = true) => {
  global.fetch = jest.fn(async () => ({ ok, json: async () => payload }));
};

const point = (overrides = {}) => ({
  id: "c1",
  section: "why-choose-us",
  title: "100% Original",
  detail: "Natural Rudraksha and gemstones, as described.",
  sortOrder: 0,
  isActive: true,
  ...overrides,
});

const listResponse = (points = [point()]) => ({ data: { points } });

describe("AdminContent", () => {
  afterEach(() => delete global.fetch);

  it("lists saved points with their section", async () => {
    mockFetch(listResponse());
    render(<AdminContent token="t" />);

    expect(await screen.findByText("100% Original")).toBeInTheDocument();
    // "Why Choose Us" is also an option in the section dropdown, so scope to the list.
    const list = document.querySelector(".act-list");
    expect(list.textContent).toContain("Why Choose Us");
  });

  it("says the homepage keeps its built-in copy when there is none", async () => {
    mockFetch(listResponse([]));
    render(<AdminContent token="t" />);

    expect(await screen.findByText(/built-in copy/i)).toBeInTheDocument();
  });

  it("refuses a point with no title before calling the API", async () => {
    mockFetch(listResponse());
    render(<AdminContent token="t" />);
    await screen.findByText("100% Original");

    const before = global.fetch.mock.calls.length;
    fireEvent.click(screen.getByRole("button", { name: /add point/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/needs a title/i);
    expect(global.fetch.mock.calls.length).toBe(before);
  });

  it("creates a point in the chosen section", async () => {
    mockFetch(listResponse());
    render(<AdminContent token="t" />);
    await screen.findByText("100% Original");

    fireEvent.change(screen.getByLabelText(/^section/i), { target: { value: "shipping-promise" } });
    fireEvent.change(screen.getByLabelText(/^title/i), { target: { value: "Free shipping across India" } });
    fireEvent.click(screen.getByRole("button", { name: /add point/i }));

    await waitFor(() => {
      const post = global.fetch.mock.calls.find(([, opts]) => opts && opts.method === "POST");
      expect(post).toBeDefined();
      const body = JSON.parse(post[1].body);
      expect(body.section).toBe("shipping-promise");
      expect(body.title).toBe("Free shipping across India");
    });
  });

  it("hides a point instead of deleting it", async () => {
    mockFetch(listResponse());
    render(<AdminContent token="t" />);
    await screen.findByText("100% Original");

    fireEvent.click(screen.getByRole("button", { name: /^hide$/i }));

    await waitFor(() => {
      const put = global.fetch.mock.calls.find(([, opts]) => opts && opts.method === "PUT");
      expect(JSON.parse(put[1].body).isActive).toBe(false);
    });
  });

  it("deletes a point", async () => {
    mockFetch(listResponse());
    render(<AdminContent token="t" />);
    await screen.findByText("100% Original");

    fireEvent.click(screen.getByRole("button", { name: /delete/i }));

    await waitFor(() =>
      expect(global.fetch.mock.calls.some(([, opts]) => opts && opts.method === "DELETE")).toBe(true)
    );
  });

  it("surfaces a failure instead of pretending it saved", async () => {
    mockFetch(listResponse());
    render(<AdminContent token="t" />);
    await screen.findByText("100% Original");

    mockFetch({ message: "Could not save the point." }, false);
    fireEvent.change(screen.getByLabelText(/^title/i), { target: { value: "X" } });
    fireEvent.click(screen.getByRole("button", { name: /add point/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/could not save/i);
  });
});
