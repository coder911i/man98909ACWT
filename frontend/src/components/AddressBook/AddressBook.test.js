import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import AddressBook from "./AddressBook";
import { deleteAddress, getAddresses, updateAddress } from "../../api/addressApi";

jest.mock("../../api/addressApi", () => ({
  getAddresses: jest.fn(),
  updateAddress: jest.fn(),
  deleteAddress: jest.fn(),
}));

const address = (overrides = {}) => ({
  uuid: "a1",
  fullName: "Asha Sharma",
  phone: "9876543210",
  line1: "12 Lane 9",
  line2: "",
  city: "Muzaffarnagar",
  state: "Uttar Pradesh",
  pincode: "251001",
  ...overrides,
});

describe("AddressBook", () => {
  beforeEach(() => {
    getAddresses.mockResolvedValue({ ok: true, data: { addresses: [address()] } });
    updateAddress.mockResolvedValue({ ok: true });
    deleteAddress.mockResolvedValue({ ok: true });
  });

  it("lists the saved addresses", async () => {
    render(<AddressBook token="t" />);

    expect(await screen.findByText("Asha Sharma")).toBeInTheDocument();
    expect(screen.getByText(/Muzaffarnagar, Uttar Pradesh — 251001/)).toBeInTheDocument();
  });

  it("edits an address — the endpoint existed but nothing ever called it", async () => {
    render(<AddressBook token="t" />);
    await screen.findByText("Asha Sharma");

    fireEvent.click(screen.getByRole("button", { name: /^edit$/i }));
    fireEvent.change(screen.getByLabelText(/^city$/i), { target: { value: "Meerut" } });
    fireEvent.click(screen.getByRole("button", { name: /^save$/i }));

    await waitFor(() =>
      expect(updateAddress).toHaveBeenCalledWith(
        "a1",
        expect.objectContaining({ city: "Meerut" }),
        "t"
      )
    );
  });

  it("refuses a PIN that is not six digits before calling the API", async () => {
    render(<AddressBook token="t" />);
    await screen.findByText("Asha Sharma");

    fireEvent.click(screen.getByRole("button", { name: /^edit$/i }));
    fireEvent.change(screen.getByLabelText(/pin code/i), { target: { value: "251" } });
    fireEvent.click(screen.getByRole("button", { name: /^save$/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/6-digit pin/i);
    expect(updateAddress).not.toHaveBeenCalled();
  });

  it("removes an address", async () => {
    render(<AddressBook token="t" />);
    await screen.findByText("Asha Sharma");

    fireEvent.click(screen.getByRole("button", { name: /remove/i }));

    await waitFor(() => expect(deleteAddress).toHaveBeenCalledWith("a1", "t"));
  });

  it("shows an empty state", async () => {
    getAddresses.mockResolvedValue({ ok: true, data: { addresses: [] } });
    render(<AddressBook token="t" />);

    expect(await screen.findByText(/no saved addresses yet/i)).toBeInTheDocument();
  });

  it("surfaces a failure instead of pretending it saved", async () => {
    updateAddress.mockResolvedValue({ ok: false, message: "PIN code is not serviceable." });

    render(<AddressBook token="t" />);
    await screen.findByText("Asha Sharma");

    fireEvent.click(screen.getByRole("button", { name: /^edit$/i }));
    fireEvent.click(screen.getByRole("button", { name: /^save$/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/not serviceable/i);
  });
});
