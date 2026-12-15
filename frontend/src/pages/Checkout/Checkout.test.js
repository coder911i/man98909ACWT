import React from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import Checkout from "./Checkout";
import { buildCheckoutSummary } from "../../utils/orderPricing";
import { useAuth } from "../../context/AuthContext";
import * as addressApi from "../../api/addressApi";
import * as orderApi from "../../api/orderApi";
import * as checkoutApi from "../../api/checkoutApi";
import * as couponApi from "../../api/couponApi";
import * as settingsApi from "../../api/settingsApi";

jest.mock("../../components/Header/Header", () => () => null);
jest.mock("../../components/Footer/Footer", () => () => null);
jest.mock("../../context/AuthContext", () => ({ useAuth: jest.fn() }));
jest.mock("../../api/addressApi");
jest.mock("../../api/orderApi");
jest.mock("../../api/checkoutApi");
jest.mock("../../api/couponApi");
// Keep the real money rules; only the network calls are replaced.
jest.mock("../../api/settingsApi", () => ({
  ...jest.requireActual("../../api/settingsApi"),
  getCheckoutSettings: jest.fn(),
  checkPincode: jest.fn(),
}));
// CRA 5's jest cannot resolve react-router v7's "react-router/dom" export; only RouterProvider lives there.
jest.mock("react-router/dom", () => ({ RouterProvider: () => null }), { virtual: true });

const mockNavigate = jest.fn();
jest.mock("react-router-dom", () => {
  // jsdom (in CRA 5) has no TextEncoder, which react-router v7 needs at load time.
  const util = require("util");
  global.TextEncoder = global.TextEncoder || util.TextEncoder;
  global.TextDecoder = global.TextDecoder || util.TextDecoder;
  return { ...jest.requireActual("react-router-dom"), useNavigate: () => mockNavigate };
});

const SETTINGS = {
  shippingFee: 99,
  freeShippingAbove: 5000,
  codFee: 30,
  codEnabled: true,
  codAdvanceEnabled: false,
  codAdvanceAbove: 1500,
  codAdvanceAmount: 49,
  codAdvanceHighAbove: null,
  codAdvanceHighAmount: 99,
  codAdvanceCoversDelivery: false,
  codRequiresAccount: true,
  prepaidDiscountType: "none",
  prepaidDiscountValue: 0,
  prepaidDiscountMax: null,
  deliveryMinDays: 4,
  deliveryMaxDays: 6,
  addOnMaxPrice: 0,
};

const PIN_OK = {
  status: "valid",
  city: "New Delhi",
  state: "Delhi",
  serviceable: true,
  deliveryFrom: "2026-10-22T06:00:00Z",
  deliveryTo: "2026-10-24T06:00:00Z",
};

const GUEST = { isLoggedIn: false, accessToken: null, initializing: false, phoneOtpRequired: false };
const CUSTOMER = { isLoggedIn: true, accessToken: "tok", initializing: false, phoneOtpRequired: false };

// Exactly what the product page sends for "1 Mukhi" at 2,344.99 a piece.
const renderCheckout = (quantity = 1, discount = 0, extra = {}) => {
  const summary = buildCheckoutSummary({ title: "1 Mukhi", image: "", quantity, unitPrice: 2344.99, discount, ...extra });
  render(
    <MemoryRouter initialEntries={[{ pathname: "/checkout", state: { items: [{ productId: "p1", quantity, selectedChoiceIds: [] }], summary } }]}>
      <Checkout />
    </MemoryRouter>
  );
};

const row = (label) => screen.getByText(label, { selector: ".checkout-summary-row span" }).closest(".checkout-summary-row");
const amount = (label) => within(row(label)).getByText(/₹|FREE/).textContent;
const type = (label, text) => userEvent.type(screen.getByLabelText(label), text);

const fillGuest = () => {
  type("YOUR NAME", "Asha Rao");
  type("MOBILE NUMBER", "9876543210");
  type("EMAIL", "asha@example.com");
};
const fillAddress = async () => {
  // the delivery name and phone are copied from the buyer's own details
  type("HOUSE / FLAT NO.", "Flat 4B");
  type("STREET / AREA", "MG Road, Karol Bagh");
  type("LANDMARK (OPTIONAL)", "Near the metro");
  type("PIN CODE", "110005");
  await screen.findByText(/Delivery available to your PIN code/);
};
const placeOrder = () => userEvent.click(screen.getByRole("button", { name: /PAY|CONFIRM ORDER/ }));

beforeEach(() => {
  jest.clearAllMocks();
  useAuth.mockReturnValue(GUEST);
  settingsApi.getCheckoutSettings.mockResolvedValue(SETTINGS);
  settingsApi.checkPincode.mockResolvedValue(PIN_OK);
  checkoutApi.getAddOns.mockResolvedValue([]);
  couponApi.getLoginOffer.mockResolvedValue({ ok: false, data: null });
  couponApi.validateCoupon.mockResolvedValue({ success: false, message: "not set" });
  addressApi.getAddresses.mockResolvedValue({ data: [] });
  addressApi.createAddress.mockResolvedValue({ ok: true, success: true, data: { uuid: "addr-1" } });
  orderApi.createOrder.mockResolvedValue({ ok: true, success: true, data: { id: "o1", payuPayment: { action: "https://pay.example/_payment", params: { txnid: "t1", amount: "2443.99" } } } });
  HTMLFormElement.prototype.submit = jest.fn();
});

// ------------------------------------------------------------ the order summary
describe("Checkout order summary follows the quantity", () => {
  it("quantity 1: one piece", async () => {
    renderCheckout(1);
    await screen.findByText("Qty: 1");
    expect(amount("Product Price")).toBe("₹2,344.99");
    expect(amount("Total Payable")).toBe("₹2,443.99"); // + 99 shipping, below the free-shipping line
  });

  it("quantity 2: product price and total are doubled", async () => {
    renderCheckout(2);
    expect(await screen.findByText(/Qty: 2/)).toHaveTextContent("Qty: 2 × ₹2,344.99");
    expect(amount("Product Price")).toBe("₹4,689.98");
    expect(amount("Shipping")).toBe("₹99");
    expect(amount("Total Payable")).toBe("₹4,788.98");
    expect(screen.getByText(/Add ₹310.02 more for free shipping/)).toBeInTheDocument();
  });

  it("shipping is judged on the whole line, so a bigger quantity can earn free delivery", async () => {
    renderCheckout(3);
    await screen.findByText(/Qty: 3/);
    expect(amount("Shipping")).toBe("FREE");
    expect(amount("Total Payable")).toBe("₹7,034.97");
  });

  it("a coupon comes off the multiplied amount", async () => {
    renderCheckout(2, 234.5);
    await screen.findByText(/Qty: 2/);
    expect(amount("Discount")).toBe("− ₹234.5");
    expect(amount("Total Payable")).toBe("₹4,554.48");
  });
});

// --------------------------------------------------------------- guest checkout
describe("guest checkout", () => {
  it("needs no account: contact details, address and payment are all on the page (no login wall)", async () => {
    renderCheckout();
    await screen.findByText("Qty: 1");
    expect(screen.getByRole("heading", { name: "Your details" })).toBeInTheDocument();
    expect(screen.getByLabelText("YOUR NAME")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Delivery Address" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Payment Method" })).toBeInTheDocument();
    expect(screen.queryByText("Verify your mobile number")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /PAY ₹2,443.99 SECURELY/ })).toBeEnabled();
  });

  it("the delivery address has separate house, street, landmark, PIN, city and state fields", async () => {
    renderCheckout();
    await screen.findByText("Qty: 1");
    ["HOUSE / FLAT NO.", "STREET / AREA", "LANDMARK (OPTIONAL)", "PIN CODE", "CITY", "STATE"].forEach((l) => expect(screen.getByLabelText(l)).toBeInTheDocument());
  });

  it("typing the PIN fills the city and state, and shows that we deliver there and when", async () => {
    renderCheckout();
    await screen.findByText("Qty: 1");
    type("PIN CODE", "110005");
    await waitFor(() => expect(screen.getByLabelText("CITY")).toHaveValue("New Delhi"));
    expect(screen.getByLabelText("STATE")).toHaveValue("Delhi");
    expect(settingsApi.checkPincode).toHaveBeenCalledWith("110005", { cod: false });
    expect(screen.getByText(/Delivery available to your PIN code \(New Delhi, Delhi\)/)).toBeInTheDocument();
    // the delivery window appears in the address, the delivery-date step and the summary
    expect(screen.getAllByText(/Delivery by 22 Oct – 24 Oct/).length).toBeGreaterThanOrEqual(2);
  });

  it("does not overwrite a city or state the buyer typed", async () => {
    renderCheckout();
    await screen.findByText("Qty: 1");
    type("CITY", "Gurugram");
    type("PIN CODE", "110005");
    await screen.findByText(/Delivery available/);
    expect(screen.getByLabelText("CITY")).toHaveValue("Gurugram");
    expect(screen.getByLabelText("STATE")).toHaveValue("Delhi");
  });

  it("copies the buyer's own name and phone into the delivery address, until they edit them there", async () => {
    renderCheckout();
    await screen.findByText("Qty: 1");
    type("YOUR NAME", "Asha Rao");
    type("MOBILE NUMBER", "9876543210");
    expect(screen.getByLabelText("FULL NAME")).toHaveValue("Asha Rao");
    expect(screen.getByLabelText("PHONE")).toHaveValue("9876543210");

    // delivering to someone else: once the delivery name is edited it is theirs, not the buyer's
    userEvent.clear(screen.getByLabelText("FULL NAME"));
    type("FULL NAME", "Ravi Kumar");
    type("YOUR NAME", " Jr");
    expect(screen.getByLabelText("FULL NAME")).toHaveValue("Ravi Kumar");
    expect(screen.getByLabelText("YOUR NAME")).toHaveValue("Asha Rao Jr");
    // the phone was not edited, so it still follows
    userEvent.clear(screen.getByLabelText("MOBILE NUMBER"));
    type("MOBILE NUMBER", "9123456780");
    expect(screen.getByLabelText("PHONE")).toHaveValue("9123456780");
  });

  it("places an online order: the address and guest details go to the server, then PayU opens", async () => {
    renderCheckout();
    await screen.findByText("Qty: 1");
    fillGuest();
    await fillAddress();
    placeOrder();

    await waitFor(() => expect(orderApi.createOrder).toHaveBeenCalledTimes(1));
    expect(addressApi.createAddress).toHaveBeenCalledWith(
      expect.objectContaining({ fullName: "Asha Rao", phone: "9876543210", line1: "Flat 4B", line2: "MG Road, Karol Bagh", landmark: "Near the metro", city: "New Delhi", state: "Delhi", pincode: "110005", isDefault: false }),
      undefined // a guest has no token
    );
    expect(orderApi.createOrder).toHaveBeenCalledWith(
      {
        items: [{ productId: "p1", quantity: 1, selectedChoiceIds: [] }],
        addressId: "addr-1",
        paymentMethod: "payu",
        guestName: "Asha Rao",
        guestEmail: "asha@example.com",
        guestPhone: "9876543210",
      },
      null
    );
    await waitFor(() => expect(HTMLFormElement.prototype.submit).toHaveBeenCalled());
    const payForm = document.querySelector('form[action="https://pay.example/_payment"]');
    expect(payForm.querySelector('input[name="txnid"]').value).toBe("t1");
  });

  it("asks for what is missing before anything is sent", async () => {
    renderCheckout();
    await screen.findByText("Qty: 1");
    placeOrder();
    expect(await screen.findByRole("alert")).toHaveTextContent("Please enter your name.");

    type("YOUR NAME", "Asha Rao");
    placeOrder();
    expect(await screen.findByRole("alert")).toHaveTextContent(/valid email address/);

    type("EMAIL", "not-an-email");
    placeOrder();
    expect(await screen.findByRole("alert")).toHaveTextContent(/valid email address/);
    userEvent.clear(screen.getByLabelText("EMAIL"));
    type("EMAIL", "asha@example.com");
    placeOrder();
    expect(await screen.findByRole("alert")).toHaveTextContent(/10 digit mobile number/);

    type("MOBILE NUMBER", "9876543210");
    placeOrder();
    expect(await screen.findByRole("alert")).toHaveTextContent("Please enter the house / flat number.");
    type("HOUSE / FLAT NO.", "Flat 4B");
    placeOrder();
    expect(await screen.findByRole("alert")).toHaveTextContent("Please enter the street / area.");
    expect(addressApi.createAddress).not.toHaveBeenCalled();
    expect(orderApi.createOrder).not.toHaveBeenCalled();
  });

  it("shows the server's reason when it refuses the order", async () => {
    orderApi.createOrder.mockResolvedValue({ ok: false, status: 400, success: false, message: "Sorry, we cannot deliver to PIN code 110005 yet." });
    renderCheckout();
    await screen.findByText("Qty: 1");
    fillGuest();
    await fillAddress();
    placeOrder();
    expect(await screen.findByRole("alert")).toHaveTextContent("Sorry, we cannot deliver to PIN code 110005 yet.");
    expect(screen.getByRole("button", { name: /PAY/ })).toBeEnabled(); // can try again
  });
});

// --------------------------------------------------------------- COD needs an account
describe("Cash on Delivery needs an account", () => {
  it("a guest sees COD but cannot choose it, with a link to log in; online stays selected", async () => {
    renderCheckout();
    await screen.findByText("Qty: 1");
    const cod = screen.getByRole("radio", { name: /Cash on Delivery/ });
    expect(cod).toBeDisabled();
    expect(screen.getByRole("radio", { name: /Pay Online/ })).toBeChecked();
    expect(screen.getByText(/Cash on Delivery is for customers with an account/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Log in" })).toHaveAttribute("href", "/login");
  });

  it("a guest is invited to create an account, naming the discount when the admin has one", async () => {
    couponApi.getLoginOffer.mockResolvedValue({ ok: true, data: { code: "WELCOME", discountType: "percentage", discountValue: 5 } });
    renderCheckout();
    expect(await screen.findByText(/Create an account and get 5% off/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Log in or create an account" })).toHaveAttribute("href", "/login");
  });

  it("without an offer the invitation is plain", async () => {
    renderCheckout();
    expect(await screen.findByText("Have an account?")).toBeInTheDocument();
    expect(screen.queryByText(/Create an account and get/)).not.toBeInTheDocument();
  });

  it("the admin can let guests use COD", async () => {
    settingsApi.getCheckoutSettings.mockResolvedValue({ ...SETTINGS, codRequiresAccount: false });
    renderCheckout();
    await screen.findByText("Qty: 1");
    await waitFor(() => expect(screen.getByRole("radio", { name: /Cash on Delivery/ })).toBeEnabled());
  });

  it("a customer can choose COD: the COD fee is added and the confirmation step is explained", async () => {
    useAuth.mockReturnValue(CUSTOMER);
    renderCheckout();
    await screen.findByText("Qty: 1");
    userEvent.click(screen.getByRole("radio", { name: /Cash on Delivery/ }));
    expect(amount("COD Fee")).toBe("₹30");
    expect(amount("Total Payable")).toBe("₹2,473.99");
    expect(screen.getByText(/we send a confirmation link by WhatsApp \/ email/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /CONFIRM ORDER \(COD\) ₹2,473.99/ })).toBeInTheDocument();
  });
});

// ------------------------------------------------------------ prepaid incentive
describe("prepaid discount", () => {
  beforeEach(() => {
    settingsApi.getCheckoutSettings.mockResolvedValue({ ...SETTINGS, prepaidDiscountType: "flat", prepaidDiscountValue: 50 });
    useAuth.mockReturnValue(CUSTOMER);
  });

  it("motivates paying online: the banner, the saving on the card, the discount row and the lower total", async () => {
    renderCheckout();
    await screen.findByText("Qty: 1");
    expect(await screen.findByText("Pay online and save ₹50 on this order.")).toBeInTheDocument();
    expect(screen.getByText("Save ₹50 - you pay ₹2,393.99")).toBeInTheDocument();
    expect(amount("Prepaid discount")).toBe("− ₹50");
    expect(amount("Total Payable")).toBe("₹2,393.99"); // 2,344.99 + 99 - 50
    expect(screen.getByRole("button", { name: /PAY ₹2,393.99 SECURELY/ })).toBeInTheDocument();
  });

  it("choosing Cash on Delivery gives it up: no discount row, the COD fee instead", async () => {
    renderCheckout();
    await screen.findByText("Qty: 1");
    userEvent.click(screen.getByRole("radio", { name: /Cash on Delivery/ }));
    expect(screen.queryByText("Prepaid discount")).not.toBeInTheDocument();
    expect(amount("Total Payable")).toBe("₹2,473.99");
    // the online card still shows what paying online would save
    expect(screen.getByText("Save ₹50 - you pay ₹2,393.99")).toBeInTheDocument();
  });

  it("is not shown at all when the admin has not set one", async () => {
    settingsApi.getCheckoutSettings.mockResolvedValue(SETTINGS);
    renderCheckout();
    await screen.findByText("Qty: 1");
    expect(screen.queryByText(/Pay online and save/)).not.toBeInTheDocument();
    expect(screen.queryByText("Prepaid discount")).not.toBeInTheDocument();
  });

  it("a percentage with a cap", async () => {
    settingsApi.getCheckoutSettings.mockResolvedValue({ ...SETTINGS, prepaidDiscountType: "percent", prepaidDiscountValue: 5, prepaidDiscountMax: 100 });
    renderCheckout();
    await screen.findByText("Qty: 1");
    expect(await screen.findByText("Pay online and save ₹100 on this order.")).toBeInTheDocument(); // 5% of 2,344.99 = 117 -> capped
  });
});

// --------------------------------------------------------------- partial COD
describe("partial COD", () => {
  beforeEach(() => useAuth.mockReturnValue(CUSTOMER));

  it("collects the delivery charge online and the rest in cash", async () => {
    settingsApi.getCheckoutSettings.mockResolvedValue({ ...SETTINGS, codAdvanceCoversDelivery: true });
    renderCheckout();
    await screen.findByText("Qty: 1");
    userEvent.click(screen.getByRole("radio", { name: /Cash on Delivery/ }));
    await screen.findByText(/The delivery charge \(₹99\) is paid online to confirm your order; the rest \(₹2,374.99\) is paid in cash on delivery\./);
    expect(amount("Total Payable")).toBe("₹2,473.99");
    expect(amount("Pay now (advance)")).toBe("₹99");
    expect(amount("Pay in cash on delivery")).toBe("₹2,374.99");
    expect(screen.getByRole("button", { name: "PAY ₹99 ADVANCE & CONFIRM" })).toBeInTheDocument();
  });

  it("the high-risk tier still works on its own", async () => {
    settingsApi.getCheckoutSettings.mockResolvedValue({ ...SETTINGS, codAdvanceEnabled: true, codAdvanceAbove: 1500, codAdvanceAmount: 49 });
    renderCheckout();
    await screen.findByText("Qty: 1");
    userEvent.click(screen.getByRole("radio", { name: /Cash on Delivery/ }));
    await screen.findByText(/₹49 advance is paid online to confirm your order/);
    expect(amount("Pay now (advance)")).toBe("₹49");
  });

  it("no advance rows when none is needed", async () => {
    renderCheckout();
    await screen.findByText("Qty: 1");
    userEvent.click(screen.getByRole("radio", { name: /Cash on Delivery/ }));
    expect(screen.queryByText("Pay now (advance)")).not.toBeInTheDocument();
  });
});

// --------------------------------------------------- serviceability and delivery
describe("where we deliver", () => {
  it("a PIN we do not deliver to is called out and blocks the order button before payment", async () => {
    settingsApi.checkPincode.mockResolvedValue({ status: "valid", city: "Bengaluru", state: "Karnataka", serviceable: false, reason: "blocked" });
    renderCheckout();
    await screen.findByText("Qty: 1");
    fillGuest();
    type("HOUSE / FLAT NO.", "12");
    type("STREET / AREA", "MG Road");
    type("PIN CODE", "560001");
    expect(await screen.findByText(/cannot deliver to this PIN code yet/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /PAY/ })).toBeDisabled();
    expect(screen.queryByText(/Delivery by/)).not.toBeInTheDocument();
    expect(orderApi.createOrder).not.toHaveBeenCalled();
  });

  it("a PIN that does not exist is refused", async () => {
    settingsApi.checkPincode.mockResolvedValue({ status: "invalid", serviceable: false });
    renderCheckout();
    await screen.findByText("Qty: 1");
    type("PIN CODE", "999999");
    expect(await screen.findByText(/PIN code was not found/)).toBeInTheDocument();
  });

  it("a PIN check that is unavailable never stops the customer", async () => {
    settingsApi.checkPincode.mockResolvedValue({ status: "unverified" });
    renderCheckout();
    await screen.findByText("Qty: 1");
    fillGuest();
    type("HOUSE / FLAT NO.", "12");
    type("STREET / AREA", "MG Road");
    type("CITY", "Delhi");
    type("STATE", "Delhi");
    type("PIN CODE", "110001");
    await waitFor(() => expect(settingsApi.checkPincode).toHaveBeenCalled());
    placeOrder();
    await waitFor(() => expect(orderApi.createOrder).toHaveBeenCalled());
  });

  it("COD is checked for the PIN too (the courier can serve a PIN for prepaid only)", async () => {
    useAuth.mockReturnValue(CUSTOMER);
    renderCheckout();
    await screen.findByText("Qty: 1");
    type("PIN CODE", "110005");
    await waitFor(() => expect(settingsApi.checkPincode).toHaveBeenLastCalledWith("110005", { cod: false }));
    userEvent.click(screen.getByRole("radio", { name: /Cash on Delivery/ }));
    await waitFor(() => expect(settingsApi.checkPincode).toHaveBeenLastCalledWith("110005", { cod: true }));
  });
});

// --------------------------------------------------------------- a customer
describe("a logged-in customer", () => {
  const saved = [
    { uuid: "a1", fullName: "Asha Rao", phone: "9876543210", line1: "Flat 4B", line2: "MG Road", landmark: "Near the metro", city: "New Delhi", state: "Delhi", pincode: "110005", isDefault: true },
    { uuid: "a2", fullName: "Asha Rao", phone: "9876543210", line1: "Old house, Sector 5, Noida", line2: null, landmark: null, city: "Noida", state: "Uttar Pradesh", pincode: "201301", isDefault: false },
  ];
  beforeEach(() => {
    useAuth.mockReturnValue(CUSTOMER);
    addressApi.getAddresses.mockResolvedValue({ data: saved });
    orderApi.createOrder.mockResolvedValue({ ok: true, success: true, data: { id: "o9" } });
  });

  it("sees saved addresses with their street and landmark, and the default is preselected", async () => {
    renderCheckout();
    expect(await screen.findByText(/Flat 4B, MG Road \(Landmark: Near the metro\)/)).toBeInTheDocument();
    expect(screen.getByText("Old house, Sector 5, Noida")).toBeInTheDocument(); // an older address with only line1
    expect(screen.getByRole("radio", { name: /Asha Rao DEFAULT/ })).toBeChecked();
    expect(screen.queryByRole("heading", { name: "Your details" })).not.toBeInTheDocument(); // no guest form
  });

  it("the delivery window and serviceability are shown for the chosen saved address", async () => {
    renderCheckout();
    await screen.findByText(/Flat 4B, MG Road/);
    await waitFor(() => expect(settingsApi.checkPincode).toHaveBeenCalledWith("110005", { cod: false }));
    expect((await screen.findAllByText(/Delivery by 22 Oct – 24 Oct/)).length).toBeGreaterThanOrEqual(1);

    settingsApi.checkPincode.mockResolvedValue({ status: "valid", serviceable: false, reason: "blocked" });
    userEvent.click(screen.getByRole("radio", { name: /Old house/ }));
    await waitFor(() => expect(settingsApi.checkPincode).toHaveBeenCalledWith("201301", { cod: false }));
    expect(await screen.findByText(/cannot deliver to this PIN code yet/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /PAY/ })).toBeDisabled();
  });

  it("places a COD order with the saved address, sends no guest details, and goes to the confirmation page", async () => {
    renderCheckout();
    await screen.findByText(/Flat 4B, MG Road/);
    userEvent.click(screen.getByRole("radio", { name: /Cash on Delivery/ }));
    userEvent.click(screen.getByRole("button", { name: /CONFIRM ORDER \(COD\)/ }));

    await waitFor(() => expect(orderApi.createOrder).toHaveBeenCalledTimes(1));
    expect(orderApi.createOrder).toHaveBeenCalledWith(
      { items: [{ productId: "p1", quantity: 1, selectedChoiceIds: [] }], addressId: "a1", paymentMethod: "cod" },
      "tok"
    );
    expect(addressApi.createAddress).not.toHaveBeenCalled();
    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith("/order-confirmation?orderId=o9&status=success&method=cod"));
  });

  it("can add a new address instead, with the same separate fields", async () => {
    renderCheckout();
    await screen.findByText(/Flat 4B, MG Road/);
    userEvent.click(screen.getByRole("button", { name: /Add new address/ }));
    expect(screen.getByLabelText("STREET / AREA")).toBeInTheDocument();
    expect(screen.getByLabelText("Make this my default address")).toBeInTheDocument();
  });
});

// ------------------------------------------------------------------- add-ons
describe("add-on products", () => {
  const ADDONS = [
    { id: "a1", name: "Rudraksha Thread", price: 49, image: "https://img/t.jpg" },
    { id: "a2", name: "Incense", price: 120, image: null },
  ];
  beforeEach(() => {
    checkoutApi.getAddOns.mockResolvedValue(ADDONS);
    useAuth.mockReturnValue(CUSTOMER);
    addressApi.getAddresses.mockResolvedValue({ data: [{ uuid: "a1", fullName: "A", phone: "9876543210", line1: "Flat 4B", city: "Delhi", state: "Delhi", pincode: "110005", isDefault: true }] });
    orderApi.createOrder.mockResolvedValue({ ok: true, success: true, data: { id: "o9" } });
  });

  it("offers cheap products, and never the one already being bought", async () => {
    renderCheckout();
    expect(await screen.findByRole("heading", { name: "Add to your order" })).toBeInTheDocument();
    expect(screen.getByText("Rudraksha Thread")).toBeInTheDocument();
    expect(checkoutApi.getAddOns).toHaveBeenCalledWith(["p1"]);
  });

  it("is not shown when there is nothing to offer", async () => {
    checkoutApi.getAddOns.mockResolvedValue([]);
    renderCheckout();
    await screen.findByText("Qty: 1");
    expect(screen.queryByRole("heading", { name: "Add to your order" })).not.toBeInTheDocument();
  });

  it("adding one puts it in the summary, raises the price, and can earn free delivery", async () => {
    renderCheckout(2); // 4,689.98 + 99 delivery; 310.02 short of free delivery
    await screen.findByText(/Add ₹310.02 more to get free delivery/);
    userEvent.click(within(screen.getByText("Incense").closest(".checkout-addon-card")).getByRole("button", { name: "+ Add" }));

    expect(await screen.findByText("Qty: 1 × ₹120")).toBeInTheDocument();
    expect(amount("Product Price")).toBe("₹4,809.98");
    expect(amount("Total Payable")).toBe("₹4,908.98");
    expect(screen.queryByText("Incense", { selector: ".checkout-addon-card strong" })).not.toBeInTheDocument(); // moved out of the offers

    userEvent.click(within(screen.getByText("Rudraksha Thread").closest(".checkout-addon-card")).getByRole("button", { name: "+ Add" }));
    expect(amount("Product Price")).toBe("₹4,858.98");
    expect(amount("Shipping")).toBe("₹99"); // 4,858.98 is still below 5,000
  });

  it("enough add-ons make delivery free", async () => {
    checkoutApi.getAddOns.mockResolvedValue([{ id: "a3", name: "Big extra", price: 400, image: null }]);
    renderCheckout(2);
    await screen.findByText("Big extra");
    userEvent.click(screen.getByRole("button", { name: "+ Add" }));
    await screen.findByText("Qty: 1 × ₹400");
    expect(amount("Shipping")).toBe("FREE"); // 4,689.98 + 400 >= 5,000
    expect(amount("Total Payable")).toBe("₹5,089.98");
  });

  it("can be removed again", async () => {
    renderCheckout();
    await screen.findByText("Incense");
    userEvent.click(within(screen.getByText("Incense").closest(".checkout-addon-card")).getByRole("button", { name: "+ Add" }));
    userEvent.click(await screen.findByRole("button", { name: "Remove Incense" }));
    expect(amount("Product Price")).toBe("₹2,344.99");
    expect(screen.getByText("Incense", { selector: ".checkout-addon-card strong" })).toBeInTheDocument(); // offered again
  });

  it("goes into the order as an extra line of one piece", async () => {
    renderCheckout();
    await screen.findByText("Incense");
    userEvent.click(within(screen.getByText("Incense").closest(".checkout-addon-card")).getByRole("button", { name: "+ Add" }));
    await screen.findByText("Qty: 1 × ₹120");
    userEvent.click(screen.getByRole("button", { name: /PAY/ }));
    await waitFor(() => expect(orderApi.createOrder).toHaveBeenCalled());
    expect(orderApi.createOrder.mock.calls[0][0].items).toEqual([
      { productId: "p1", quantity: 1, selectedChoiceIds: [] },
      { productId: "a2", quantity: 1, selectedChoiceIds: [] },
    ]);
  });

  it("a coupon is worked out again on everything in the order", async () => {
    couponApi.validateCoupon.mockResolvedValue({ success: true, data: { discountAmount: 300 } });
    renderCheckout(1, 100, { couponCode: "SAVE10" }); // 100 off the product on its own
    await screen.findByText("Incense");
    expect(amount("Discount (SAVE10)")).toBe("− ₹100");

    userEvent.click(within(screen.getByText("Incense").closest(".checkout-addon-card")).getByRole("button", { name: "+ Add" }));
    await waitFor(() => expect(amount("Discount (SAVE10)")).toBe("− ₹300"));
    expect(couponApi.validateCoupon).toHaveBeenLastCalledWith(
      "SAVE10",
      [{ productId: "p1", quantity: 1, selectedChoiceIds: [] }, { productId: "a2", quantity: 1, selectedChoiceIds: [] }],
      "tok"
    );

    // removing it restores what the product page worked out
    userEvent.click(screen.getByRole("button", { name: "Remove Incense" }));
    await waitFor(() => expect(amount("Discount (SAVE10)")).toBe("− ₹100"));
  });

  it("a coupon that no longer applies is dropped with an explanation, never silently mis-charged", async () => {
    couponApi.validateCoupon.mockResolvedValue({ success: false, message: "Minimum order not met" });
    renderCheckout(1, 100, { couponCode: "BIGSPEND" });
    await screen.findByText("Incense");
    userEvent.click(within(screen.getByText("Incense").closest(".checkout-addon-card")).getByRole("button", { name: "+ Add" }));
    expect(await screen.findByText(/Coupon BIGSPEND no longer applies to this order: Minimum order not met/)).toBeInTheDocument();
    expect(screen.queryByText(/Discount \(/)).not.toBeInTheDocument();
    userEvent.click(screen.getByRole("button", { name: /PAY/ }));
    await waitFor(() => expect(orderApi.createOrder).toHaveBeenCalled());
    expect(orderApi.createOrder.mock.calls[0][0]).not.toHaveProperty("couponCode");
  });
});

// ---------------------------------------------------------------- login offer
describe("the login reward", () => {
  it("is applied for a customer who logs in at checkout and has no coupon yet", async () => {
    useAuth.mockReturnValue(CUSTOMER);
    couponApi.getLoginOffer.mockResolvedValue({ ok: true, data: { code: "WELCOME", discountType: "percentage", discountValue: 5 } });
    couponApi.validateCoupon.mockResolvedValue({ success: true, data: { discountAmount: 117.25 } });
    renderCheckout();
    await waitFor(() => expect(amount("Discount (WELCOME)")).toBe("− ₹117.25"));
    expect(couponApi.validateCoupon).toHaveBeenCalledWith("WELCOME", [{ productId: "p1", quantity: 1, selectedChoiceIds: [] }], "tok");
    expect(amount("Total Payable")).toBe("₹2,326.74"); // 2,344.99 + 99 - 117.25
  });

  it("is not tried for a guest, and a failure is quiet", async () => {
    couponApi.getLoginOffer.mockResolvedValue({ ok: true, data: { code: "WELCOME", discountType: "percentage", discountValue: 5 } });
    renderCheckout();
    await screen.findByText("Qty: 1");
    expect(couponApi.validateCoupon).not.toHaveBeenCalled();

    useAuth.mockReturnValue(CUSTOMER);
    couponApi.validateCoupon.mockResolvedValue({ success: false, message: "nope" });
    renderCheckout();
    await waitFor(() => expect(couponApi.validateCoupon).toHaveBeenCalled());
    expect(screen.queryByText(/no longer applies/)).not.toBeInTheDocument();
  });
});

// --------------------------------------------------------- the OTP switch
describe("mobile OTP", () => {
  it("while OTP is switched on a guest must log in first (as before): no guest form", async () => {
    useAuth.mockReturnValue({ ...GUEST, phoneOtpRequired: true });
    renderCheckout();
    await screen.findByText("Qty: 1");
    expect(screen.getByRole("heading", { name: "Verify your mobile number" })).toBeInTheDocument();
    expect(screen.getByText(/confirm every order with an OTP/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "LOGIN WITH MOBILE OTP" })).toHaveAttribute("href", "/login");
    expect(screen.queryByLabelText("YOUR NAME")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "VERIFY MOBILE TO CONTINUE" })).toBeDisabled();
  });

  it("a logged-in customer is unaffected by the switch", async () => {
    useAuth.mockReturnValue({ ...CUSTOMER, phoneOtpRequired: true });
    addressApi.getAddresses.mockResolvedValue({ data: [] });
    renderCheckout();
    await screen.findByText("Qty: 1");
    expect(screen.getByRole("heading", { name: "Delivery Address" })).toBeInTheDocument();
    expect(screen.queryByText("Verify your mobile number")).not.toBeInTheDocument();
  });
});

describe("while the saved login is being restored", () => {
  it("shows a loader instead of guessing whether this is a guest or a customer", async () => {
    useAuth.mockReturnValue({ ...GUEST, initializing: true });
    renderCheckout();
    expect(await screen.findByText("Loading checkout...")).toBeInTheDocument();
    expect(screen.queryByLabelText("YOUR NAME")).not.toBeInTheDocument();
  });
});
