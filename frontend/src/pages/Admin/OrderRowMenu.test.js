import React from "react";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import OrderRowMenu from "./OrderRowMenu";

const show = (props = {}) => {
  const onDelete = jest.fn();
  render(<OrderRowMenu orderNumber="AST-2026-00007" onDelete={onDelete} {...props} />);
  return { onDelete, dots: screen.getByRole("button", { name: "Actions for order AST-2026-00007" }) };
};

describe("the three-dots menu on an order row", () => {
  it("starts closed", () => {
    const { dots } = show();
    expect(dots).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("opens with a Delete order item, and a second click closes it", () => {
    const { dots } = show();
    userEvent.click(dots);
    expect(dots).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("menuitem", { name: /Delete order/ })).toBeInTheDocument();
    userEvent.click(dots);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("Delete order asks the page to delete and closes the menu", () => {
    const { dots, onDelete } = show();
    userEvent.click(dots);
    userEvent.click(screen.getByRole("menuitem", { name: /Delete order/ }));
    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("closes on Escape without deleting anything", () => {
    const { dots, onDelete } = show();
    userEvent.click(dots);
    userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(onDelete).not.toHaveBeenCalled();
  });

  it("closes when the admin clicks elsewhere", () => {
    const { dots, onDelete } = show();
    userEvent.click(dots);
    userEvent.click(document.body);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(onDelete).not.toHaveBeenCalled();
  });

  it("closes if the page scrolls, so it never floats away from its row", () => {
    const { dots } = show();
    userEvent.click(dots);
    // a raw DOM event is outside React's own event system, so flush its state update with act()
    act(() => {
      window.dispatchEvent(new Event("scroll"));
    });
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(dots).toHaveAttribute("aria-expanded", "false");
  });

  it("cannot be opened while a delete is running", () => {
    const { dots } = show({ disabled: true });
    expect(dots).toBeDisabled();
    userEvent.click(dots);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("closes an open menu when it becomes disabled", () => {
    const onDelete = jest.fn();
    const { rerender } = render(<OrderRowMenu orderNumber="X-1" onDelete={onDelete} />);
    userEvent.click(screen.getByRole("button", { name: /Actions for order X-1/ }));
    expect(screen.getByRole("menu")).toBeInTheDocument();
    rerender(<OrderRowMenu orderNumber="X-1" disabled onDelete={onDelete} />);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("draws the menu outside the row it belongs to, so a clipped table cannot hide it", () => {
    const { container } = render(<OrderRowMenu orderNumber="X-9" onDelete={() => {}} />);
    userEvent.click(screen.getByRole("button", { name: /Actions for order X-9/ }));
    const menu = screen.getByRole("menu");
    expect(container).not.toContainElement(menu);
    expect(document.body).toContainElement(menu);
  });
});
