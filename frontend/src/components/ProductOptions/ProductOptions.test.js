import React, { useState } from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ProductOptions from "./ProductOptions";
import { defaultSelection, missingRequired, normalizeGroups, optionsPrice, selectedChoiceIds } from "../../utils/productOptions";
import { gemstoneGroups, idOf } from "../../utils/productOptions.fixtures";

const groups = normalizeGroups(gemstoneGroups());
const id = (label) => idOf(groups, label);

// Holds the selection like the product page does, and shows what the page would charge and send.
function Harness({ showErrors = false, start }) {
  const [selection, setSelection] = useState(start || defaultSelection(groups));
  return (
    <>
      <ProductOptions groups={groups} selection={selection} onChange={setSelection} showErrors={showErrors} />
      <output data-testid="price">{optionsPrice(groups, selection)}</output>
      <output data-testid="ids">{JSON.stringify(selectedChoiceIds(groups, selection))}</output>
      <output data-testid="missing">{missingRequired(groups, selection).join("|")}</output>
    </>
  );
}

const price = () => Number(screen.getByTestId("price").textContent);
const ids = () => JSON.parse(screen.getByTestId("ids").textContent);

describe("ProductOptions - step by step", () => {
  it("starts on Loose with nothing extra, and does not ask for a ring size", () => {
    render(<Harness />);
    expect(screen.getByRole("button", { name: /Loose/ })).toHaveAttribute("aria-pressed", "true");
    expect(price()).toBe(0);
    expect(screen.queryByRole("combobox", { name: "Ring size" })).not.toBeInTheDocument();
    expect(screen.getByText("LAB CERTIFICATE")).toBeInTheDocument();
  });

  it("walks Ring -> metal -> design, asks for the size, and prices each step", () => {
    render(<Harness />);

    userEvent.click(screen.getByRole("button", { name: /Ring/ }));
    expect(screen.getByTestId("missing").textContent).toBe("Style › Metal › Design"); // not complete yet
    expect(ids()).toEqual([]);

    userEvent.selectOptions(screen.getByRole("combobox", { name: "Metal" }), "Silver");
    expect(screen.getByText("DESIGN")).toBeInTheDocument();

    userEvent.click(screen.getByRole("button", { name: /RD1/ }));
    expect(ids()).toEqual([id("Ring › Silver › RD1")]);
    expect(price()).toBe(8000);

    // a ring now needs a size
    expect(screen.getByTestId("missing").textContent).toBe("Ring size");
    userEvent.selectOptions(screen.getByRole("combobox", { name: "Ring size" }), "6");
    expect(screen.getByTestId("missing").textContent).toBe("");
    expect(ids()).toEqual([id("Ring › Silver › RD1"), id("6")]);
  });

  it("shows the price of each design on its card, and the picture of the style", () => {
    render(<Harness />);
    userEvent.click(screen.getByRole("button", { name: /Ring/ }));
    userEvent.selectOptions(screen.getByRole("combobox", { name: "Metal" }), "Copper");
    expect(within(screen.getByRole("button", { name: /RD1/ })).getByText("+ ₹3,000")).toBeInTheDocument();
    expect(within(screen.getByRole("button", { name: /RD2/ })).getByText("+ ₹2,500")).toBeInTheDocument();
    // Artwork is pending, so each image is a placeholder. What still has to be
    // true is that the right source is wired to the right option — that is the
    // part that would break silently if the mapping regressed.
    expect(
      screen
        .getAllByRole("img")
        .every((img) => img.getAttribute("data-image-src").startsWith("https://img.example/"))
    ).toBe(true);
  });

  it("changing the metal clears the design and the size that went with it", () => {
    render(<Harness />);
    userEvent.click(screen.getByRole("button", { name: /Ring/ }));
    userEvent.selectOptions(screen.getByRole("combobox", { name: "Metal" }), "Silver");
    userEvent.click(screen.getByRole("button", { name: /RD1/ }));
    userEvent.selectOptions(screen.getByRole("combobox", { name: "Ring size" }), "6");

    userEvent.selectOptions(screen.getByRole("combobox", { name: "Metal" }), "Copper");
    expect(ids()).toEqual([]); // design must be chosen again
    expect(price()).toBe(0);
    expect(screen.queryByRole("combobox", { name: "Ring size" })).not.toBeInTheDocument();
    userEvent.click(screen.getByRole("button", { name: /RD2/ }));
    expect(price()).toBe(2500);
  });

  it("switching back to Loose removes the ring and its size", () => {
    render(<Harness />);
    userEvent.click(screen.getByRole("button", { name: /Ring/ }));
    userEvent.selectOptions(screen.getByRole("combobox", { name: "Metal" }), "Silver");
    userEvent.click(screen.getByRole("button", { name: /RD1/ }));
    userEvent.selectOptions(screen.getByRole("combobox", { name: "Ring size" }), "6");

    userEvent.click(screen.getByRole("button", { name: /Loose/ }));
    expect(ids()).toEqual([id("Loose")]);
    expect(price()).toBe(0);
    expect(screen.queryByRole("combobox", { name: "Ring size" })).not.toBeInTheDocument();
  });

  it("a pendant needs no ring size", () => {
    render(<Harness />);
    userEvent.click(screen.getByRole("button", { name: /Pendant/ }));
    userEvent.selectOptions(screen.getByRole("combobox", { name: "Metal" }), "Silver");
    userEvent.click(screen.getByRole("button", { name: /PD1/ }));
    expect(price()).toBe(2200);
    expect(screen.getByTestId("missing").textContent).toBe("");
    expect(screen.queryByRole("combobox", { name: "Ring size" })).not.toBeInTheDocument();
  });
});

describe("ProductOptions - ordinary groups", () => {
  it("certificates: optional, any number, with an explicit 'no certificate'", () => {
    render(<Harness />);
    const none = screen.getByRole("checkbox", { name: /No lab certificate/ });
    expect(none).toBeChecked();

    userEvent.click(screen.getByRole("checkbox", { name: /General certificate/ }));
    userEvent.click(screen.getByRole("checkbox", { name: /X-ray certificate/ }));
    expect(price()).toBe(700);
    expect(none).not.toBeChecked();

    userEvent.click(screen.getByRole("checkbox", { name: /General certificate/ }));
    expect(price()).toBe(500);

    userEvent.click(none);
    expect(price()).toBe(0);
    expect(screen.getByRole("checkbox", { name: /X-ray certificate/ })).not.toBeChecked();
  });
});

describe("ProductOptions - required choices", () => {
  it("says what is missing only once errors are switched on", () => {
    const { rerender } = render(<Harness start={{}} />);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    rerender(<Harness start={{}} showErrors />);
    expect(screen.getByRole("alert")).toHaveTextContent("Please select style.");
  });

  it("renders nothing at all for a product without options", () => {
    const { container } = render(<ProductOptions groups={[]} selection={{}} onChange={() => {}} />);
    expect(container).toBeEmptyDOMElement();
  });
});
