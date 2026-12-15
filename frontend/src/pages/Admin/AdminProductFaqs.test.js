import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AdminProductFaqs, { checkRows } from "./AdminProductFaqs";
import * as api from "../../api/productFaqApi";

jest.mock("../../api/productFaqApi");

const product = { id: "p1", name: "5 Mukhi Rudraksha" };
const existing = [
  { id: "a", question: "Is it original?", answer: "Yes." },
  { id: "b", question: "How to wear?", answer: "Daily." },
];

const setup = async (loaded = existing) => {
  api.getProductFaqs.mockResolvedValue({ ok: true, success: true, data: loaded });
  const onClose = jest.fn();
  const showFeedback = jest.fn();
  render(<AdminProductFaqs product={product} onClose={onClose} showFeedback={showFeedback} />);
  await screen.findByRole("button", { name: "+ Add FAQ" });
  return { onClose, showFeedback };
};

const questions = () => screen.getAllByLabelText("Question").map((i) => i.value);

beforeEach(() => {
  jest.clearAllMocks();
  api.saveProductFaqs.mockResolvedValue({ ok: true, success: true, data: [] });
  window.confirm = jest.fn(() => true);
});

describe("checkRows", () => {
  const row = (question, answer) => ({ question, answer });
  it("ignores blank rows and rejects half-filled ones, naming the row", () => {
    expect(checkRows([row("Q", "A"), row("", ""), row("  ", " ")])).toBeNull();
    expect(checkRows([row("Q", "A"), row("Only q", "")])).toBe("FAQ 2 is missing its answer");
    expect(checkRows([row("", "Only a")])).toBe("FAQ 1 is missing its question");
  });
});

describe("Admin product FAQ editor", () => {
  it("loads this product's FAQs in their saved order", async () => {
    await setup();
    expect(api.getProductFaqs).toHaveBeenCalledWith("p1");
    expect(screen.getByRole("dialog", { name: "FAQs for 5 Mukhi Rudraksha" })).toBeInTheDocument();
    expect(questions()).toEqual(["Is it original?", "How to wear?"]);
    expect(screen.getByText(/2 of 50 used/)).toBeInTheDocument();
  });

  it("shows an empty state for a product with no FAQs", async () => {
    await setup([]);
    expect(screen.getByText("No FAQs yet for this product.")).toBeInTheDocument();
  });

  it("starts with Save disabled and enables it once something changes", async () => {
    await setup();
    const save = screen.getByRole("button", { name: "Save FAQs" });
    expect(save).toBeDisabled();
    userEvent.type(screen.getAllByLabelText("Answer")[0], " Certified.");
    expect(save).toBeEnabled();
  });

  it("adds, edits, reorders and removes rows, then saves exactly what is shown", async () => {
    const { onClose, showFeedback } = await setup();

    userEvent.click(screen.getByRole("button", { name: "+ Add FAQ" }));
    userEvent.type(screen.getAllByLabelText("Question")[2], "  Any certificate?  ");
    userEvent.type(screen.getAllByLabelText("Answer")[2], "Yes, lab report included.");

    userEvent.click(screen.getByRole("button", { name: "Move FAQ 3 up" })); // new one to position 2
    expect(questions()).toEqual(["Is it original?", "  Any certificate?  ", "How to wear?"]); // shown as typed
    userEvent.click(screen.getByRole("button", { name: "Move FAQ 1 down" }));
    expect(questions()).toEqual(["  Any certificate?  ", "Is it original?", "How to wear?"]);

    userEvent.click(screen.getByRole("button", { name: "Remove FAQ 3" }));
    userEvent.click(screen.getByRole("button", { name: "Save FAQs" }));

    await waitFor(() => expect(api.saveProductFaqs).toHaveBeenCalledTimes(1));
    expect(api.saveProductFaqs).toHaveBeenCalledWith("p1", [
      { question: "Any certificate?", answer: "Yes, lab report included." }, // trimmed
      { question: "Is it original?", answer: "Yes." },
    ]);
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(showFeedback).toHaveBeenCalledWith("FAQs saved successfully!", "success");
  });

  it("cannot move the first row up or the last row down", async () => {
    await setup();
    expect(screen.getByRole("button", { name: "Move FAQ 1 up" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Move FAQ 2 down" })).toBeDisabled();
  });

  it("can clear every FAQ (sends an empty list)", async () => {
    await setup();
    userEvent.click(screen.getByRole("button", { name: "Remove FAQ 2" }));
    userEvent.click(screen.getByRole("button", { name: "Remove FAQ 1" }));
    userEvent.click(screen.getByRole("button", { name: "Save FAQs" }));
    await waitFor(() => expect(api.saveProductFaqs).toHaveBeenCalledWith("p1", []));
  });

  it("ignores a blank row left at the bottom, but stops on a half-filled one", async () => {
    await setup();
    userEvent.click(screen.getByRole("button", { name: "+ Add FAQ" }));
    userEvent.type(screen.getAllByLabelText("Answer")[0], "!"); // make it dirty so Save is enabled
    userEvent.click(screen.getByRole("button", { name: "Save FAQs" }));
    await waitFor(() => expect(api.saveProductFaqs).toHaveBeenCalledTimes(1));
    expect(api.saveProductFaqs.mock.calls[0][1]).toHaveLength(2); // the blank third row was dropped

    userEvent.click(screen.getByRole("button", { name: "+ Add FAQ" }));
    userEvent.type(screen.getAllByLabelText("Question")[2], "Question without answer");
    userEvent.click(screen.getByRole("button", { name: "Save FAQs" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("FAQ 3 is missing its answer");
    expect(api.saveProductFaqs).toHaveBeenCalledTimes(1);
  });

  it("shows the server's message and stays open when saving fails", async () => {
    api.saveProductFaqs.mockResolvedValue({ ok: false, success: false, message: "A product can have at most 50 FAQs" });
    const { onClose } = await setup();
    userEvent.type(screen.getAllByLabelText("Answer")[0], "!");
    userEvent.click(screen.getByRole("button", { name: "Save FAQs" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("at most 50 FAQs");
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Save FAQs" })).toBeEnabled(); // can retry
  });

  it("asks before throwing away unsaved changes, but closes straight away when nothing changed", async () => {
    const { onClose } = await setup();
    userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(window.confirm).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);

    userEvent.type(screen.getAllByLabelText("Answer")[0], "!");
    window.confirm = jest.fn(() => false);
    userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(window.confirm).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1); // stayed open

    window.confirm = jest.fn(() => true);
    userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("reports a load failure instead of showing an empty list that could wipe the real one", async () => {
    api.getProductFaqs.mockResolvedValue({ ok: false, success: false, message: "Product not found" });
    render(<AdminProductFaqs product={product} onClose={jest.fn()} showFeedback={jest.fn()} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Product not found");
  });
});
