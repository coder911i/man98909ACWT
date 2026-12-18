import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AdminCheckoutSettings, { toPayload } from "./AdminCheckoutSettings";
import * as settingsApi from "../../api/settingsApi";

jest.mock("../../api/settingsApi");

const SETTINGS = {
  shippingFee: 99,
  freeShippingAbove: 999,
  codFee: 30,
  codEnabled: true,
  codRequiresAccount: true,
  codAdvanceEnabled: false,
  codAdvanceAbove: 1500,
  codAdvanceAmount: 49,
  codAdvanceHighAbove: null,
  codAdvanceHighAmount: 99,
  codAdvanceCoversDelivery: false,
  prepaidDiscountType: "none",
  prepaidDiscountValue: 0,
  prepaidDiscountMax: null,
  deliveryMinDays: 4,
  deliveryMaxDays: 6,
  unserviceablePincodes: ["560001", "560002"],
  addOnMaxPrice: 0,
};

const open = async () => {
  render(<AdminCheckoutSettings token="adm" />);
  await screen.findByRole("heading", { name: "Checkout charges" });
};
const save = () => userEvent.click(screen.getByRole("button", { name: "Save" }));
const sent = () => settingsApi.adminSaveCheckoutSettings.mock.calls[0][0];

beforeEach(() => {
  jest.clearAllMocks();
  settingsApi.adminGetCheckoutSettings.mockResolvedValue({ ok: true, success: true, data: SETTINGS });
  settingsApi.adminSaveCheckoutSettings.mockImplementation(async (payload) => ({ ok: true, success: true, data: { ...SETTINGS, ...payload, unserviceablePincodes: [] } }));
});

describe("Admin -> Checkout charges", () => {
  it("loads the full settings from the admin endpoint, including the blocked PIN codes", async () => {
    await open();
    expect(settingsApi.adminGetCheckoutSettings).toHaveBeenCalledWith("adm");
    expect(screen.getByLabelText(/PIN codes we do not deliver to/)).toHaveValue("560001, 560002");
    expect(screen.getByLabelText("Shipping fee")).toHaveValue(99);
    expect(screen.getByLabelText("Earliest delivery (days)")).toHaveValue(4);
  });

  it("sends everything back unchanged when nothing is touched", async () => {
    await open();
    save();
    await waitFor(() => expect(settingsApi.adminSaveCheckoutSettings).toHaveBeenCalled());
    expect(sent()).toEqual({
      shippingFee: 99,
      codFee: 30,
      freeShippingAbove: 999,
      codEnabled: true,
      codRequiresAccount: true,
      codAdvanceEnabled: false,
      codAdvanceAbove: 1500,
      codAdvanceAmount: 49,
      codAdvanceHighAbove: null,
      codAdvanceHighAmount: 99,
      codAdvanceCoversDelivery: false,
      prepaidDiscountType: "none",
      prepaidDiscountValue: 0,
      prepaidDiscountMax: null,
      deliveryMinDays: 4,
      deliveryMaxDays: 6,
      unserviceablePincodes: "560001, 560002",
      addOnMaxPrice: 0,
    });
    expect(settingsApi.adminSaveCheckoutSettings.mock.calls[0][1]).toBe("adm");
  });

  it("sets up a prepaid discount: a percentage with a cap", async () => {
    await open();
    userEvent.selectOptions(screen.getByLabelText("Discount type"), "percent");
    userEvent.clear(screen.getByLabelText("Discount (%)"));
    userEvent.type(screen.getByLabelText("Discount (%)"), "5");
    userEvent.type(screen.getByLabelText(/Largest discount in ₹/), "150");
    save();
    await waitFor(() => expect(settingsApi.adminSaveCheckoutSettings).toHaveBeenCalled());
    expect(sent()).toMatchObject({ prepaidDiscountType: "percent", prepaidDiscountValue: 5, prepaidDiscountMax: 150 });
    expect(await screen.findByText("Checkout settings saved")).toBeInTheDocument();
  });

  it("the discount amount is switched off until a type is chosen, and the cap only exists for a percentage", async () => {
    await open();
    expect(screen.getByLabelText("Discount (₹)")).toBeDisabled();
    expect(screen.queryByLabelText(/Largest discount/)).not.toBeInTheDocument();
    userEvent.selectOptions(screen.getByLabelText("Discount type"), "flat");
    expect(screen.getByLabelText("Discount (₹)")).toBeEnabled();
    expect(screen.queryByLabelText(/Largest discount/)).not.toBeInTheDocument();
  });

  it("turns on partial COD (delivery charge first), account-only COD, add-ons and the blocked PIN list", async () => {
    await open();
    userEvent.click(screen.getByLabelText(/Every COD order pays its delivery charge online first/));
    userEvent.click(screen.getByLabelText(/Cash on Delivery only for customers with an account/)); // switch it off
    userEvent.type(screen.getByLabelText("Add-on price limit (₹)"), "299");
    userEvent.clear(screen.getByLabelText(/PIN codes we do not deliver to/));
    userEvent.type(screen.getByLabelText(/PIN codes we do not deliver to/), "190001, 744101");
    save();
    await waitFor(() => expect(settingsApi.adminSaveCheckoutSettings).toHaveBeenCalled());
    expect(sent()).toMatchObject({ codAdvanceCoversDelivery: true, codRequiresAccount: false, addOnMaxPrice: 299, unserviceablePincodes: "190001, 744101" });
  });

  it("an emptied optional field is sent as 'none', not zero", () => {
    const blank = { shippingFee: "", codFee: "", freeShippingAbove: "", prepaidDiscountMax: "", codAdvanceHighAbove: "", codEnabled: true };
    const payload = toPayload(blank);
    expect(payload).toMatchObject({ shippingFee: 0, freeShippingAbove: null, prepaidDiscountMax: null, codAdvanceHighAbove: null });
  });

  it("shows the server's reason when it refuses (for example a bad PIN code)", async () => {
    settingsApi.adminSaveCheckoutSettings.mockResolvedValue({ ok: false, success: false, message: "These are not valid 6-digit PIN codes: 123" });
    await open();
    save();
    expect(await screen.findByText(/not valid 6-digit PIN codes: 123/)).toBeInTheDocument();
    expect(screen.getByLabelText("Shipping fee")).toBeInTheDocument(); // still on the form
  });

  it("says so when the settings cannot be loaded, instead of showing an empty form that would wipe them", async () => {
    settingsApi.adminGetCheckoutSettings.mockResolvedValue({ ok: false, success: false, message: "Forbidden" });
    render(<AdminCheckoutSettings token="bad" />);
    expect(await screen.findByText("Forbidden")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save" })).not.toBeInTheDocument();
  });
});
