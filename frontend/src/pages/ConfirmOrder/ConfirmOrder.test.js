import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import ConfirmOrder from "./ConfirmOrder";
import OrderConfirmation from "../OrderConfirmation/OrderConfirmation";
import * as checkoutApi from "../../api/checkoutApi";
import { useAuth } from "../../context/AuthContext";

jest.mock("../../components/Header/Header", () => () => null);
jest.mock("../../components/Footer/Footer", () => () => null);
jest.mock("../../context/AuthContext", () => ({ useAuth: jest.fn() }));
jest.mock("../../api/checkoutApi");
// CRA 5's jest cannot resolve react-router v7's "react-router/dom" export; only RouterProvider lives there.
jest.mock("react-router/dom", () => ({ RouterProvider: () => null }), { virtual: true });
jest.mock("react-router-dom", () => {
  // jsdom (in CRA 5) has no TextEncoder, which react-router v7 needs at load time.
  const util = require("util");
  global.TextEncoder = global.TextEncoder || util.TextEncoder;
  global.TextDecoder = global.TextDecoder || util.TextDecoder;
  return jest.requireActual("react-router-dom");
});

const TOKEN = "a".repeat(48);
const order = (over = {}) => ({
  orderNumber: "AST-2026-00008",
  status: "pending",
  confirmed: false,
  cancelled: false,
  total: 2129,
  advanceAmount: 0,
  payOnDelivery: 2129,
  estimatedDeliveryFrom: "2026-10-22T06:00:00Z",
  estimatedDeliveryTo: "2026-10-24T06:00:00Z",
  customerName: "Asha",
  deliverTo: "New Delhi, Delhi - 110001",
  items: [{ name: "5 Mukhi", quantity: 2, lineTotal: 2000 }],
  ...over,
});

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={[`/confirm-order/${TOKEN}`]}>
      <Routes>
        <Route path="/confirm-order/:token" element={<ConfirmOrder />} />
      </Routes>
    </MemoryRouter>
  );

beforeEach(() => {
  jest.clearAllMocks();
  checkoutApi.getCodConfirmation.mockResolvedValue({ ok: true, success: true, data: order() });
  checkoutApi.confirmCodOrder.mockResolvedValue({ ok: true, success: true, data: order({ confirmed: true }) });
});

describe("the one-click COD confirmation page", () => {
  it("shows the customer what they are confirming", async () => {
    renderPage();
    expect(await screen.findByRole("heading", { name: "Confirm your order, Asha" })).toBeInTheDocument();
    expect(checkoutApi.getCodConfirmation).toHaveBeenCalledWith(TOKEN);
    expect(screen.getByText("#AST-2026-00008")).toBeInTheDocument();
    expect(screen.getByText("By 22 Oct – 24 Oct")).toBeInTheDocument();
    expect(screen.getByText("New Delhi, Delhi - 110001")).toBeInTheDocument();
    expect(screen.getByText("5 Mukhi × 2")).toBeInTheDocument();
    expect(screen.getAllByText("₹2,129").length).toBe(2); // total, and the amount to pay on delivery
  });

  it("one tap confirms it, and the page says so", async () => {
    renderPage();
    userEvent.click(await screen.findByRole("button", { name: "Confirm my order" }));
    expect(await screen.findByRole("heading", { name: "Thank you, your order is confirmed" })).toBeInTheDocument();
    expect(checkoutApi.confirmCodOrder).toHaveBeenCalledWith(TOKEN);
    expect(screen.queryByRole("button", { name: "Confirm my order" })).not.toBeInTheDocument();
  });

  it("an order that was already confirmed (link opened twice) just says so", async () => {
    checkoutApi.getCodConfirmation.mockResolvedValue({ ok: true, success: true, data: order({ confirmed: true }) });
    renderPage();
    expect(await screen.findByRole("heading", { name: "Thank you, your order is confirmed" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Confirm my order" })).not.toBeInTheDocument();
  });

  it("a cancelled order cannot be confirmed", async () => {
    checkoutApi.getCodConfirmation.mockResolvedValue({ ok: true, success: true, data: order({ cancelled: true, status: "cancelled" }) });
    renderPage();
    expect(await screen.findByRole("heading", { name: "Order cancelled" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Confirm my order" })).not.toBeInTheDocument();
  });

  it("shows what was paid online already and what is left for the courier", async () => {
    checkoutApi.getCodConfirmation.mockResolvedValue({ ok: true, success: true, data: order({ advanceAmount: 99, payOnDelivery: 2030 }) });
    renderPage();
    expect(await screen.findByText("Paid online already")).toBeInTheDocument();
    expect(screen.getByText("₹99")).toBeInTheDocument();
    expect(screen.getByText("₹2,030")).toBeInTheDocument();
  });

  it("a link that is not valid says so and offers help", async () => {
    checkoutApi.getCodConfirmation.mockResolvedValue({ ok: false, success: false, message: "This confirmation link is not valid" });
    renderPage();
    expect(await screen.findByRole("heading", { name: "Link not valid" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Contact us" })).toHaveAttribute("href", "/contact");
  });

  it("keeps the button when confirming fails, and shows why", async () => {
    checkoutApi.confirmCodOrder.mockResolvedValue({ ok: false, success: false, message: "This order has already been delivered." });
    renderPage();
    userEvent.click(await screen.findByRole("button", { name: "Confirm my order" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("This order has already been delivered.");
    expect(screen.getByRole("button", { name: "Confirm my order" })).toBeEnabled();
  });
});

// --------------------------------------------------- the page after placing an order
describe("order confirmation page", () => {
  const tracking = (over = {}) => ({
    orderNumber: "AST-2026-00008",
    currentStatus: "pending",
    paymentMethod: "cod",
    total: 2129,
    advanceAmount: 0,
    prepaidDiscount: 0,
    codConfirmed: false,
    estimatedDeliveryFrom: "2026-10-22T06:00:00Z",
    estimatedDeliveryTo: "2026-10-24T06:00:00Z",
    timeline: [],
    ...over,
  });
  const show = async (query, data) => {
    global.fetch = jest.fn(async () => ({ json: async () => ({ success: true, data }) }));
    render(
      <MemoryRouter initialEntries={[`/order-confirmation?${query}`]}>
        <Routes>
          <Route path="/order-confirmation" element={<OrderConfirmation />} />
        </Routes>
      </MemoryRouter>
    );
    await screen.findByText("#AST-2026-00008");
  };

  beforeEach(() => useAuth.mockReturnValue({ isLoggedIn: true }));

  it("a COD order shows the delivery window and asks the customer to confirm", async () => {
    await show("orderId=o1&status=success&method=cod", tracking());
    expect(screen.getByText("By 22 Oct – 24 Oct")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(/we have sent you a confirmation link/);
  });

  it("once the customer has confirmed, the reminder goes away", async () => {
    await show("orderId=o1&status=success&method=cod", tracking({ codConfirmed: true }));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("an online order does not ask for confirmation, and shows what the prepaid discount saved", async () => {
    await show("orderId=o1&status=success", tracking({ paymentMethod: "payu", prepaidDiscount: 50 }));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.getByText("You saved by paying online")).toBeInTheDocument();
    expect(screen.getByText("₹50")).toBeInTheDocument();
  });

  it("a COD order with an advance shows what was paid and what is left for the courier", async () => {
    await show("orderId=o1&status=success&method=cod-advance", tracking({ advanceAmount: 99, codConfirmed: true }));
    expect(screen.getByText("Paid online now")).toBeInTheDocument();
    expect(screen.getByText("₹99")).toBeInTheDocument();
    expect(screen.getByText("₹2,030")).toBeInTheDocument();
  });

  it("a guest is told to contact us to change or cancel (My Orders needs a login)", async () => {
    useAuth.mockReturnValue({ isLoggedIn: false });
    await show("orderId=o1&status=success", tracking({ paymentMethod: "payu" }));
    expect(screen.getByText(/Contact us before the order is dispatched/)).toBeInTheDocument();
    expect(screen.queryByText(/from My Orders/)).not.toBeInTheDocument();
  });

  it("a customer is pointed to My Orders", async () => {
    await show("orderId=o1&status=success", tracking({ paymentMethod: "payu" }));
    expect(screen.getByText(/cancel it, edit the delivery address or reschedule delivery from My Orders/)).toBeInTheDocument();
  });
});
