import React from "react";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AdminAccountSettings, { SIGN_OUT_DELAY_MS } from "./AdminAccountSettings";
import * as authApi from "../../api/authApi";
import { useAuth } from "../../context/AuthContext";

jest.mock("../../api/authApi");
jest.mock("../../context/AuthContext", () => ({ useAuth: jest.fn() }));

const reply = (status, message = "", data = null) => ({
  ok: status < 400,
  status,
  data: { success: status < 400, message, data },
});

let logout;
let onSignedOut;
beforeEach(() => {
  logout = jest.fn(async () => {});
  onSignedOut = jest.fn();
  useAuth.mockReturnValue({ logout });
  authApi.getMe.mockResolvedValue(reply(200, "", { user: { email: "admin@example.com", role: "ADMIN" } }));
  authApi.changeLogin.mockResolvedValue(reply(200, "Login details updated"));
});
afterEach(() => jest.useRealTimers());

const show = async () => {
  const view = render(<AdminAccountSettings token="tok" onSignedOut={onSignedOut} />);
  await screen.findByText("admin@example.com");
  return view;
};

// Labels start differently, so each pattern finds exactly one box.
const BOX = {
  current: /^Current password/,
  email: /^New email$/,
  email2: /^Confirm new email$/,
  password: /^Password$/,
  password2: /^Confirm password$/,
};
const box = (name) => screen.getByLabelText(BOX[name]);
const fill = (values) => Object.entries(values).forEach(([name, value]) => userEvent.type(box(name), value));

const CURRENT = { current: "OldPassword123" };
const EMAIL = { email: "owner@example.com", email2: "owner@example.com" };
const PASSWORD = { password: "NewPassword456", password2: "NewPassword456" };

// Lets the promise returned by the mocked API settle.
const press = (name) => act(async () => userEvent.click(screen.getByRole("button", { name })));
const save = () => press("Save changes");

describe("Account Settings", () => {
  it("is one form for the email and the password, with one button", async () => {
    await show();
    expect(authApi.getMe).toHaveBeenCalledWith("tok");
    expect(screen.getAllByRole("form")).toHaveLength(1);
    Object.keys(BOX).forEach((name) => expect(box(name)).toHaveValue(""));
    expect(screen.getAllByRole("button")).toHaveLength(1);
  });

  it("tells the password manager which account it is, and not to fill in new details", async () => {
    await show();
    const username = document.querySelector('input[autocomplete="username"]');
    expect(username).toHaveValue("admin@example.com");
    expect(username).not.toBeVisible();
    // the current password box comes first after it, so that is the one that gets filled
    const visible = document.querySelectorAll("form input:not([name=username])");
    expect(visible[0]).toBe(box("current"));
    expect(box("current")).toHaveAttribute("autocomplete", "current-password");
    expect(box("password")).toHaveAttribute("autocomplete", "new-password");
    expect(box("password2")).toHaveAttribute("autocomplete", "new-password");
  });

  it.each([
    ["both", { ...CURRENT, ...EMAIL, ...PASSWORD }, { newEmail: "owner@example.com", newPassword: "NewPassword456" }, "Your login email is now owner@example.com, and your password has been changed."],
    ["only the email", { ...CURRENT, ...EMAIL }, { newEmail: "owner@example.com", newPassword: "" }, "Your login email is now owner@example.com."],
    ["only the password", { ...CURRENT, ...PASSWORD }, { newEmail: "", newPassword: "NewPassword456" }, "Your password has been changed."],
    ["only the password when the current email sits in New email", { ...CURRENT, email: "admin@example.com", ...PASSWORD }, { newEmail: "", newPassword: "NewPassword456" }, "Your password has been changed."],
  ])("saves %s in one request", async (_what, typed, changes, message) => {
    await show();
    fill(typed);
    await save();

    expect(authApi.changeLogin).toHaveBeenCalledTimes(1);
    expect(authApi.changeLogin).toHaveBeenCalledWith("OldPassword123", changes, "tok");
    expect(screen.getByRole("status")).toHaveTextContent(message);
    expect(screen.queryByRole("form")).not.toBeInTheDocument();
  });

  it("signs out after a short wait, once, even if Log in now is pressed first", async () => {
    await show();
    jest.useFakeTimers();
    fill({ ...CURRENT, ...PASSWORD });
    await save();
    expect(onSignedOut).not.toHaveBeenCalled();

    await press("Log in now");
    await act(async () => {
      jest.advanceTimersByTime(SIGN_OUT_DELAY_MS);
    });
    expect(logout).toHaveBeenCalledTimes(1);
    expect(onSignedOut).toHaveBeenCalledTimes(1);
  });

  it("still signs out if the admin moves to another tab straight after saving", async () => {
    const { unmount } = await show();
    jest.useFakeTimers();
    fill({ ...CURRENT, ...EMAIL });
    await save();
    unmount();

    await act(async () => {
      jest.advanceTimersByTime(SIGN_OUT_DELAY_MS);
    });
    expect(onSignedOut).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["nothing to change", CURRENT, /new email, a new password, or both/],
    ["a password the boxes disagree on", { ...CURRENT, ...EMAIL, password: "NewPassword456", password2: "NewPassword457" }, /do not match/],
    ["a mistyped email", { ...CURRENT, ...PASSWORD, email: "owner@example.com", email2: "ownr@example.com" }, /do not match/],
    ["no current password", { ...EMAIL, ...PASSWORD }, /current password/],
  ])("sends nothing for %s", async (_what, typed, message) => {
    await show();
    fill(typed);
    await save();
    expect(screen.getByRole("alert")).toHaveTextContent(message);
    expect(authApi.changeLogin).not.toHaveBeenCalled();
  });

  it.each([
    [400, "Current password is incorrect"],
    [409, "Another account already uses this email address"],
  ])("shows the server's reason (%s) and keeps what was typed", async (status, message) => {
    authApi.changeLogin.mockResolvedValue(reply(status, message));
    await show();
    fill({ ...CURRENT, ...EMAIL, ...PASSWORD });
    await save();

    expect(screen.getByRole("alert")).toHaveTextContent(message);
    expect(box("email")).toHaveValue("owner@example.com");
    expect(box("password")).toHaveValue("NewPassword456");
    expect(screen.getByRole("button", { name: "Save changes" })).toBeEnabled();
    expect(onSignedOut).not.toHaveBeenCalled();
  });

  it("explains a network failure", async () => {
    authApi.changeLogin.mockRejectedValue(new TypeError("Failed to fetch"));
    await show();
    fill({ ...CURRENT, ...PASSWORD });
    await save();
    expect(screen.getByRole("alert")).toHaveTextContent(/Could not reach the server/);
  });

  it("sends one request even if the button is pressed twice", async () => {
    let finish;
    authApi.changeLogin.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    await show();
    fill({ ...CURRENT, ...PASSWORD });
    userEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(screen.getByRole("button", { name: "Saving..." })).toBeDisabled();
    userEvent.click(screen.getByRole("button", { name: "Saving..." }));
    expect(authApi.changeLogin).toHaveBeenCalledTimes(1);

    await act(async () => finish(reply(400, "Nope")));
    expect(screen.getByRole("button", { name: "Save changes" })).toBeEnabled();
  });
});

describe("when the admin session has expired", () => {
  const expired = reply(401, "Not authorized, token validation failed.");

  it("says so as soon as the tab opens, and offers to log in again", async () => {
    authApi.getMe.mockResolvedValue(expired);
    render(<AdminAccountSettings token="old" onSignedOut={onSignedOut} />);

    expect(await screen.findByRole("alert")).toHaveTextContent(/session has expired/);
    expect(screen.queryByRole("form")).not.toBeInTheDocument();
    await press("Log in again");
    expect(onSignedOut).toHaveBeenCalledTimes(1);
  });

  it("says so if it runs out before the change is saved", async () => {
    authApi.changeLogin.mockResolvedValue(expired);
    await show();
    fill({ ...CURRENT, ...EMAIL, ...PASSWORD });
    await save();
    expect(screen.getByRole("alert")).toHaveTextContent(/session has expired, so nothing was changed/);
  });

  it("can retry when the account could not be loaded for another reason", async () => {
    authApi.getMe.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    render(<AdminAccountSettings token="tok" onSignedOut={onSignedOut} />);
    expect(await screen.findByRole("alert")).toHaveTextContent(/Could not reach the server/);

    userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("admin@example.com")).toBeInTheDocument();
  });
});
