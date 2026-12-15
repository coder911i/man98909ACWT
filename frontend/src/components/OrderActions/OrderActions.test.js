import React from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import OrderActions, { OrderBreakdown } from "./OrderActions";
import * as orderApi from "../../api/orderApi";
import * as settingsApi from "../../api/settingsApi";

jest.mock("../../api/orderApi");
jest.mock("../../api/settingsApi", () => ({ ...jest.requireActual("../../api/settingsApi"), checkPincode: jest.fn() }));

const order = (over = {}) => ({
  id: "o1",
  status: "paid",
  paymentMethod: "payu",
  canCancel: true,
  canEditAddress: true,
  canReschedule: true,
  codConfirmed: false,
  estimatedDeliveryFrom: "2026-10-22T06:00:00Z",
  estimatedDeliveryTo: "2026-10-24T06:00:00Z",
  address: { fullName: "Asha Rao", phone: "9876543210", line1: "Flat 4B", line2: "MG Road", landmark: "Near the metro", city: "New Delhi", state: "Delhi", pincode: "110005" },
  ...over,
});

const PIN_OK = { status: "valid", city: "New Delhi", state: "Delhi", serviceable: true };

beforeEach(() => {
  jest.clearAllMocks();
  settingsApi.checkPincode.mockResolvedValue(PIN_OK);
  orderApi.updateOrderAddress.mockResolvedValue({ ok: true, success: true, data: order() });
});

const show = (o = order()) => {
  const onUpdated = jest.fn();
  render(<OrderActions order={o} token="tok" onUpdated={onUpdated} />);
  return onUpdated;
};

describe("the delivery block of an order", () => {
  it("shows the address in parts and the promised delivery window", () => {
    show();
    expect(screen.getByText(/Flat 4B, MG Road \(Landmark: Near the metro\), New Delhi, Delhi - 110005/)).toBeInTheDocument();
    expect(screen.getByText("Delivery by 22 Oct – 24 Oct")).toBeInTheDocument();
  });

  it("an older address with everything in one line still reads well", () => {
    show(order({ address: { fullName: "A", phone: "9", line1: "Old house, Sector 5", line2: null, landmark: null, city: "Noida", state: "UP", pincode: "201301" } }));
    expect(screen.getByText(/Old house, Sector 5, Noida, UP - 201301/)).toBeInTheDocument();
  });

  it("no delivery window once it is delivered or cancelled", () => {
    show(order({ status: "delivered" }));
    expect(screen.queryByText(/Delivery by/)).not.toBeInTheDocument();
  });

  it("a COD order says whether it is waiting for the customer's confirmation", () => {
    const { unmount } = render(<OrderActions order={order({ paymentMethod: "cod", status: "pending" })} token="t" onUpdated={() => {}} />);
    expect(screen.getByText(/Waiting for your confirmation/)).toBeInTheDocument();
    unmount();
    render(<OrderActions order={order({ paymentMethod: "cod", status: "pending", codConfirmed: true })} token="t" onUpdated={() => {}} />);
    expect(screen.getByText(/You have confirmed this Cash on Delivery order/)).toBeInTheDocument();
  });

  it("an online order never asks for confirmation", () => {
    show();
    expect(screen.queryByText(/confirmation/i)).not.toBeInTheDocument();
  });
});

describe("editing the delivery address before dispatch", () => {
  const open = () => {
    const onUpdated = show();
    userEvent.click(screen.getByRole("button", { name: "Edit delivery address" }));
    return onUpdated;
  };
  const field = (label) => screen.getByLabelText(label);

  it("has separate fields, pre-filled, with only the landmark and street optional", () => {
    open();
    expect(field("House / flat no.")).toHaveValue("Flat 4B");
    expect(field("Street / area")).toHaveValue("MG Road");
    expect(field("Landmark (optional)")).toHaveValue("Near the metro");
    expect(field("House / flat no.")).toBeRequired();
    expect(field("Street / area")).not.toBeRequired(); // older addresses have none
    expect(field("Landmark (optional)")).not.toBeRequired();
  });

  it("saves every part, trimmed to what the server expects", async () => {
    const onUpdated = open();
    userEvent.clear(field("Street / area"));
    userEvent.type(field("Street / area"), "Rajendra Place");
    userEvent.clear(field("Landmark (optional)"));
    userEvent.click(screen.getByRole("button", { name: "Save address" }));

    await waitFor(() => expect(orderApi.updateOrderAddress).toHaveBeenCalledTimes(1));
    expect(orderApi.updateOrderAddress).toHaveBeenCalledWith(
      "o1",
      { fullName: "Asha Rao", phone: "9876543210", line1: "Flat 4B", line2: "Rajendra Place", landmark: "", city: "New Delhi", state: "Delhi", pincode: "110005" },
      "tok"
    );
    await waitFor(() => expect(onUpdated).toHaveBeenCalled());
    expect(await screen.findByRole("status")).toHaveTextContent("Delivery address updated.");
  });

  it("checks the new PIN as it is typed, with the delivery window", async () => {
    settingsApi.checkPincode.mockResolvedValue({ ...PIN_OK, deliveryFrom: "2026-10-22T06:00:00Z", deliveryTo: "2026-10-24T06:00:00Z" });
    open();
    expect(await screen.findByText(/Delivery available to your PIN code/)).toBeInTheDocument();
    expect(settingsApi.checkPincode).toHaveBeenCalledWith("110005", { cod: false });
  });

  it("asks the courier about COD for a COD order", async () => {
    show(order({ paymentMethod: "cod", status: "pending" }));
    userEvent.click(screen.getByRole("button", { name: "Edit delivery address" }));
    await waitFor(() => expect(settingsApi.checkPincode).toHaveBeenCalledWith("110005", { cod: true }));
  });

  it("will not save a PIN we do not deliver to, nor one that does not exist", async () => {
    settingsApi.checkPincode.mockResolvedValue({ status: "valid", serviceable: false, reason: "blocked" });
    open();
    expect(await screen.findByText(/cannot deliver to this PIN code yet/)).toBeInTheDocument();
    userEvent.click(screen.getByRole("button", { name: "Save address" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/cannot deliver to this PIN code yet/);
    expect(orderApi.updateOrderAddress).not.toHaveBeenCalled();

    settingsApi.checkPincode.mockResolvedValue({ status: "invalid", serviceable: false });
    userEvent.clear(field(/^PIN code/));
    userEvent.type(field(/^PIN code/), "999999");
    await screen.findByText(/PIN code was not found/);
    userEvent.click(screen.getByRole("button", { name: "Save address" }));
    expect(orderApi.updateOrderAddress).not.toHaveBeenCalled();
  });

  it("shows the server's reason when it refuses (for example the order was just dispatched)", async () => {
    orderApi.updateOrderAddress.mockResolvedValue({ ok: false, success: false, message: "This order has just been dispatched, so the address can no longer be changed." });
    open();
    userEvent.click(screen.getByRole("button", { name: "Save address" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/just been dispatched/);
  });
});

describe("the amounts of an order", () => {
  const items = [{ id: "i1", productName: "5 Mukhi", quantity: 2, lineTotal: "2000" }];
  const rowOf = (label) => screen.getByText(label).closest(".oa-row");

  it("shows the prepaid discount that was given", () => {
    render(<OrderBreakdown order={{ orderItems: items, subtotal: "2000", shippingFee: "99", codFee: "0", discountAmount: "0", prepaidDiscount: "50", total: "2049", paymentMethod: "payu", advanceAmount: "0" }} />);
    expect(within(rowOf("Prepaid discount")).getByText("− ₹50")).toBeInTheDocument();
    expect(within(rowOf("Total Payable")).getByText("₹2,049")).toBeInTheDocument();
  });

  it("shows the advance and the balance for partial COD", () => {
    render(<OrderBreakdown order={{ orderItems: items, subtotal: "2000", shippingFee: "99", codFee: "30", discountAmount: "0", prepaidDiscount: "0", total: "2129", paymentMethod: "cod", advanceAmount: "99" }} />);
    expect(within(rowOf("Advance paid online")).getByText("₹99")).toBeInTheDocument();
    expect(within(rowOf("Pay on delivery (cash)")).getByText("₹2,030")).toBeInTheDocument();
    expect(screen.queryByText("Prepaid discount")).not.toBeInTheDocument();
  });
});
