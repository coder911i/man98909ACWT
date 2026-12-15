import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ProductFaq from "./ProductFaq";

// Render Helmet's children in place so the structured-data script can be inspected.
jest.mock("react-helmet-async", () => ({ Helmet: ({ children }) => <div data-testid="helmet">{children}</div> }));

const faqs = [
  { id: "a", question: "Is this Rudraksha original?", answer: "Yes.\nEvery bead is lab certified." },
  { id: "b", question: "Which day should I wear it?", answer: "Monday." },
];

describe("ProductFaq", () => {
  it("renders nothing for a product with no FAQs", () => {
    [undefined, null, [], [{ question: "", answer: "x" }], [{ question: "x", answer: "" }], "junk"].forEach((value) => {
      const { container, unmount } = render(<ProductFaq faqs={value} productName="5 Mukhi" />);
      expect(container).toBeEmptyDOMElement();
      unmount();
    });
  });

  it("lists this product's questions in the order given, all collapsed at first", () => {
    render(<ProductFaq faqs={faqs} productName="5 Mukhi Rudraksha" />);
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("Frequently Asked Questions");
    expect(screen.getByText("About 5 Mukhi Rudraksha")).toBeInTheDocument();
    const buttons = screen.getAllByRole("button");
    expect(buttons.map((b) => b.textContent.replace(/[+−]/, ""))).toEqual(["Is this Rudraksha original?", "Which day should I wear it?"]);
    buttons.forEach((b) => expect(b).toHaveAttribute("aria-expanded", "false"));
    expect(screen.queryByText("Monday.")).not.toBeVisible();
  });

  it("opens one answer at a time and closes it again", () => {
    render(<ProductFaq faqs={faqs} />);
    const [first, second] = screen.getAllByRole("button");

    userEvent.click(first);
    expect(first).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText(/lab certified/)).toBeVisible();

    userEvent.click(second);
    expect(first).toHaveAttribute("aria-expanded", "false");
    expect(second).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Monday.")).toBeVisible();
    expect(screen.getByText(/lab certified/)).not.toBeVisible();

    userEvent.click(second);
    expect(screen.getByText("Monday.")).not.toBeVisible();
  });

  it("links each button to its answer panel for screen readers", () => {
    render(<ProductFaq faqs={faqs} />);
    const [first] = screen.getAllByRole("button");
    const panel = document.getElementById(first.getAttribute("aria-controls"));
    expect(panel).toHaveTextContent("Every bead is lab certified.");
  });

  it("describes the same questions to search engines as FAQPage structured data", () => {
    render(<ProductFaq faqs={faqs} />);
    const script = screen.getByTestId("helmet").querySelector('script[type="application/ld+json"]');
    const data = JSON.parse(script.textContent);
    expect(data["@type"]).toBe("FAQPage");
    expect(data.mainEntity).toEqual([
      { "@type": "Question", name: faqs[0].question, acceptedAnswer: { "@type": "Answer", text: faqs[0].answer } },
      { "@type": "Question", name: faqs[1].question, acceptedAnswer: { "@type": "Answer", text: faqs[1].answer } },
    ]);
  });

  it("cannot be broken out of its script tag by an answer containing markup", () => {
    render(<ProductFaq faqs={[{ id: "x", question: "Q?", answer: "</script><img src=x onerror=alert(1)>" }]} />);
    const script = screen.getByTestId("helmet").querySelector("script");
    expect(script.textContent).not.toContain("</script>");
    expect(JSON.parse(script.textContent).mainEntity[0].acceptedAnswer.text).toBe("</script><img src=x onerror=alert(1)>");
    expect(document.querySelector("img")).toBeNull();
  });
});
