import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import ConsultationSection from "./ConsultationSection";

const mockNavigate = jest.fn();
jest.mock("react-router-dom", () => ({ useNavigate: () => mockNavigate }));

const service = (overrides = {}) => ({
  id: "s1",
  slug: "kundli-reading",
  title: "Kundli Reading",
  shortDescription: "A full chart reading.",
  imageUrl: "/uploads/services/kundli.webp",
  consultantCount: 2,
  startingFee: 1500,
  ...overrides,
});

const mockFetch = (payload, ok = true) => {
  global.fetch = jest.fn(async () => ({ ok, json: async () => payload }));
};

describe("ConsultationSection", () => {
  afterEach(() => {
    delete global.fetch;
    mockNavigate.mockClear();
  });

  it("shows real services with their real starting fee", async () => {
    mockFetch({ data: [service()] });

    render(<ConsultationSection />);

    expect(await screen.findByText("Kundli Reading")).toBeInTheDocument();
    expect(screen.getByText("from ₹1,500")).toBeInTheDocument();
    expect(screen.getByText(/2 astrologers/)).toBeInTheDocument();
  });

  it("sends the visitor to the booking page for that service", async () => {
    mockFetch({ data: [service()] });

    render(<ConsultationSection />);
    fireEvent.click(await screen.findByRole("button", { name: /view details/i }));

    expect(mockNavigate).toHaveBeenCalledWith("/consultation/book/kundli-reading");
  });

  it("hides the fee when the service has no price rather than showing zero", async () => {
    mockFetch({ data: [service({ startingFee: null })] });

    render(<ConsultationSection />);
    await screen.findByText("Kundli Reading");

    expect(screen.queryByText(/from ₹/)).not.toBeInTheDocument();
  });

  it("stays out of the way when there are no services", async () => {
    mockFetch({ data: [] });

    const { container } = render(<ConsultationSection />);
    await waitFor(() => expect(container.querySelector(".consultation-section")).toBeNull());
  });

  it("hides itself when the request fails", async () => {
    mockFetch({}, false);

    const { container } = render(<ConsultationSection />);
    await waitFor(() => expect(container.querySelector(".consultation-section")).toBeNull());
  });
});
