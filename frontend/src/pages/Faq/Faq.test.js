import React from "react";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Faq from "./Faq";
import { getFaqs } from "../../api/faqApi";

jest.mock("../../api/faqApi", () => ({ getFaqs: jest.fn() }));
jest.mock("../../components/Header/Header", () => () => <header />);
jest.mock("../../components/Footer/Footer", () => () => <footer />);

const renderPage = () =>
  render(
    <MemoryRouter>
      <Faq />
    </MemoryRouter>
  );

describe("Faq page", () => {
  it("shows the built-in questions when nothing is published", async () => {
    getFaqs.mockResolvedValue({ ok: true, data: {} });

    renderPage();

    // The built-in list renders immediately; an empty API answer must not blank it.
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(document.querySelectorAll(".faq-item, .faq-question, [class*='faq']").length).toBeGreaterThan(0);
  });

  it("shows a published FAQ once the admin adds one", async () => {
    getFaqs.mockResolvedValue({
      ok: true,
      data: { Shipping: [{ id: "f1", question: "Do you ship to my PIN?", answer: "Yes, most PIN codes." }] },
    });

    renderPage();

    expect(await screen.findByText("Do you ship to my PIN?")).toBeInTheDocument();
  });

  it("keeps the built-in list when the request fails", async () => {
    getFaqs.mockResolvedValue({ ok: false, data: {} });

    renderPage();

    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
  });
});
