import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AddressFields, { addressLine, PinStatus } from "./AddressFields";

const empty = { fullName: "", phone: "", line1: "", line2: "", landmark: "", city: "", state: "", pincode: "" };

describe("AddressFields", () => {
  it("has one clearly labelled field per part of the address", () => {
    render(<AddressFields value={empty} onChange={() => {}} />);
    ["FULL NAME", "PHONE", "HOUSE / FLAT NO.", "STREET / AREA", "LANDMARK (OPTIONAL)", "PIN CODE", "CITY", "STATE"].forEach((label) => {
      expect(screen.getByLabelText(label)).toBeInTheDocument();
    });
  });

  it("asks the browser to autofill, and requires everything except the landmark", () => {
    render(<AddressFields value={empty} onChange={() => {}} />);
    expect(screen.getByLabelText("PIN CODE")).toHaveAttribute("autocomplete", "postal-code");
    expect(screen.getByLabelText("HOUSE / FLAT NO.")).toBeRequired();
    expect(screen.getByLabelText("STREET / AREA")).toBeRequired();
    expect(screen.getByLabelText("LANDMARK (OPTIONAL)")).not.toBeRequired();
  });

  it("reports each change by field name", () => {
    const onChange = jest.fn();
    render(<AddressFields value={empty} onChange={onChange} />);
    userEvent.type(screen.getByLabelText("STREET / AREA"), "M");
    expect(onChange).toHaveBeenCalledWith("line2", "M");
  });

  it("shows what it was given, and keeps ids unique per form", () => {
    render(<AddressFields value={{ ...empty, line1: "Flat 4B", landmark: "Near the metro" }} onChange={() => {}} idPrefix="edit" />);
    expect(screen.getByLabelText("HOUSE / FLAT NO.")).toHaveValue("Flat 4B");
    expect(screen.getByLabelText("LANDMARK (OPTIONAL)")).toHaveAttribute("id", "edit-landmark");
  });

  it("shows the PIN status under the PIN field", () => {
    render(<AddressFields value={empty} onChange={() => {}} pinCheck={{ status: "invalid" }} />);
    expect(screen.getByText(/PIN code was not found/)).toBeInTheDocument();
  });
});

describe("PinStatus", () => {
  const status = (pinCheck) => render(<PinStatus pinCheck={pinCheck} />);

  it("says nothing before there is anything to say, or when the lookup was unavailable", () => {
    expect(status(undefined).container).toBeEmptyDOMElement();
    expect(status({ status: "idle" }).container).toBeEmptyDOMElement();
    expect(status({ status: "unverified" }).container).toBeEmptyDOMElement();
  });

  it("checking", () => {
    status({ status: "checking" });
    expect(screen.getByText("Checking PIN code...")).toBeInTheDocument();
  });

  it("a serviceable PIN: delivery available, the place, and the delivery window", () => {
    status({ status: "valid", serviceable: true, city: "New Delhi", state: "Delhi", deliveryFrom: "2026-10-22T06:00:00Z", deliveryTo: "2026-10-24T06:00:00Z" });
    expect(screen.getByText(/Delivery available to your PIN code \(New Delhi, Delhi\)/)).toBeInTheDocument();
    expect(screen.getByText(/Delivery by 22 Oct – 24 Oct/)).toBeInTheDocument();
  });

  it("an older server answer without serviceability still counts as available", () => {
    status({ status: "valid", city: "New Delhi", state: "Delhi" });
    expect(screen.getByText(/Delivery available to your PIN code/)).toBeInTheDocument();
  });

  it("a PIN we do not deliver to says so plainly", () => {
    status({ status: "valid", serviceable: false, reason: "blocked", city: "Bengaluru", state: "Karnataka" });
    expect(screen.getByText(/cannot deliver to this PIN code yet/)).toBeInTheDocument();
    expect(screen.queryByText(/Delivery available/)).not.toBeInTheDocument();
  });
});

describe("addressLine", () => {
  it("joins house, street and landmark, and copes with older addresses", () => {
    expect(addressLine({ line1: "Flat 4B", line2: "MG Road", landmark: "Near the metro" })).toBe("Flat 4B, MG Road (Landmark: Near the metro)");
    expect(addressLine({ line1: "Flat 4B, MG Road, Karol Bagh", line2: null, landmark: null })).toBe("Flat 4B, MG Road, Karol Bagh");
  });
});
