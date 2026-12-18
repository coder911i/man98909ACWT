import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import AdminFaqs from "./AdminFaqs";

const mockFetch = (payload, ok = true) => {
  global.fetch = jest.fn(async () => ({ ok, json: async () => payload }));
};

const entry = (overrides = {}) => ({
  id: "f1",
  category: "Shipping",
  question: "How long does delivery take?",
  answer: "We dispatch within 4 business days.",
  sortOrder: 0,
  isActive: true,
  ...overrides,
});

const listResponse = (entries = [entry()]) => ({ data: { entries } });

describe("AdminFaqs", () => {
  afterEach(() => delete global.fetch);

  it("lists saved FAQs", async () => {
    mockFetch(listResponse());
    render(<AdminFaqs token="t" />);

    expect(await screen.findByText("How long does delivery take?")).toBeInTheDocument();
    expect(screen.getByText("Shipping")).toBeInTheDocument();
  });

  it("says the page keeps its built-in questions when there are none", async () => {
    mockFetch(listResponse([]));
    render(<AdminFaqs token="t" />);

    expect(await screen.findByText(/built-in questions/i)).toBeInTheDocument();
  });

  it("refuses an incomplete FAQ before calling the API", async () => {
    mockFetch(listResponse());
    render(<AdminFaqs token="t" />);
    await screen.findByText("How long does delivery take?");

    const before = global.fetch.mock.calls.length;
    fireEvent.change(screen.getByLabelText(/^category/i), { target: { value: "Returns" } });
    fireEvent.click(screen.getByRole("button", { name: /add faq/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/all required/i);
    expect(global.fetch.mock.calls.length).toBe(before);
  });

  it("creates a FAQ", async () => {
    mockFetch(listResponse());
    render(<AdminFaqs token="t" />);
    await screen.findByText("How long does delivery take?");

    fireEvent.change(screen.getByLabelText(/^category/i), { target: { value: "Returns" } });
    fireEvent.change(screen.getByLabelText(/^question/i), { target: { value: "Can I return it?" } });
    fireEvent.change(screen.getByLabelText(/^answer/i), { target: { value: "Within 7 days." } });
    fireEvent.click(screen.getByRole("button", { name: /add faq/i }));

    await waitFor(() => {
      const post = global.fetch.mock.calls.find(([, opts]) => opts && opts.method === "POST");
      expect(post).toBeDefined();
      expect(JSON.parse(post[1].body).question).toBe("Can I return it?");
    });
  });

  it("hides a FAQ instead of deleting it", async () => {
    mockFetch(listResponse());
    render(<AdminFaqs token="t" />);
    await screen.findByText("How long does delivery take?");

    fireEvent.click(screen.getByRole("button", { name: /^hide$/i }));

    await waitFor(() => {
      const put = global.fetch.mock.calls.find(([, opts]) => opts && opts.method === "PUT");
      expect(JSON.parse(put[1].body).isActive).toBe(false);
    });
  });

  it("deletes a FAQ", async () => {
    mockFetch(listResponse());
    render(<AdminFaqs token="t" />);
    await screen.findByText("How long does delivery take?");

    fireEvent.click(screen.getByRole("button", { name: /delete/i }));

    await waitFor(() =>
      expect(global.fetch.mock.calls.some(([, opts]) => opts && opts.method === "DELETE")).toBe(true)
    );
  });

  it("surfaces a failure instead of pretending it saved", async () => {
    mockFetch(listResponse());
    render(<AdminFaqs token="t" />);
    await screen.findByText("How long does delivery take?");

    mockFetch({ message: "Could not save the FAQ." }, false);
    fireEvent.change(screen.getByLabelText(/^category/i), { target: { value: "Returns" } });
    fireEvent.change(screen.getByLabelText(/^question/i), { target: { value: "Q" } });
    fireEvent.change(screen.getByLabelText(/^answer/i), { target: { value: "A" } });
    fireEvent.click(screen.getByRole("button", { name: /add faq/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/could not save/i);
  });
});
