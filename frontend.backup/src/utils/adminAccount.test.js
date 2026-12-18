import { loginChanges, validateLoginChange } from "./adminAccount";

const ME = "admin@example.com";
const EMPTY = { currentPassword: "", newEmail: "", confirmEmail: "", newPassword: "", confirmPassword: "" };
const EMAIL = { newEmail: "owner@example.com", confirmEmail: "owner@example.com" };
const PASSWORD = { newPassword: "NewPassword456", confirmPassword: "NewPassword456" };
const form = (...parts) => Object.assign({}, EMPTY, { currentPassword: "OldPassword123" }, ...parts);
const check = (...parts) => validateLoginChange(form(...parts), ME);

describe("what can be saved", () => {
  it.each([
    ["the email alone", [EMAIL], { newEmail: "owner@example.com", newPassword: "" }],
    ["the password alone", [PASSWORD], { newEmail: "", newPassword: "NewPassword456" }],
    ["both", [EMAIL, PASSWORD], { newEmail: "owner@example.com", newPassword: "NewPassword456" }],
    ["the password, with the current email filled in by the browser", [{ newEmail: ME }, PASSWORD], { newEmail: "", newPassword: "NewPassword456" }],
    ["the password, with the current email in both boxes", [{ newEmail: ME, confirmEmail: ME }, PASSWORD], { newEmail: "", newPassword: "NewPassword456" }],
    ["an email with spaces around it and other capitals in the confirmation", [{ newEmail: " owner@example.com ", confirmEmail: "Owner@Example.com" }], { newEmail: "owner@example.com", newPassword: "" }],
  ])("%s", (_what, parts, changes) => {
    expect(check(...parts)).toBe("");
    expect(loginChanges(form(...parts), ME)).toEqual(changes);
  });
});

describe("what is refused", () => {
  it.each([
    ["nothing filled in", [], /new email, a new password, or both/],
    ["only the current email", [{ newEmail: ME }], /already your email/],
    ["no current password", [EMAIL, { currentPassword: "" }], /current password/],
    ["an email typed once", [{ newEmail: "owner@example.com" }], /both email boxes/],
    ["only the confirmation", [{ confirmEmail: "owner@example.com" }, PASSWORD], /both email boxes/],
    ["a bad email", [{ newEmail: "owner@localhost", confirmEmail: "owner@localhost" }], /valid email/],
    ["a too long email", [{ newEmail: `${"a".repeat(185)}@example.com`, confirmEmail: "x@y.co" }], /valid email/],
    ["emails that differ", [{ ...EMAIL, confirmEmail: "ownr@example.com" }], /addresses do not match/],
    ["a new email confirmed as another, from the current one", [{ newEmail: ME, confirmEmail: "owner@example.com" }], /addresses do not match/],
    ["a password typed once", [EMAIL, { newPassword: "NewPassword456" }], /both password boxes/],
    ["a short password", [{ newPassword: "short1", confirmPassword: "short1" }], /at least 8/],
    ["a password of spaces", [{ newPassword: "        ", confirmPassword: "        " }], /only spaces/],
    ["passwords that differ", [{ ...PASSWORD, confirmPassword: "NewPassword457" }], /do not match/],
    ["the same password again", [{ newPassword: "OldPassword123", confirmPassword: "OldPassword123" }], /must be different/],
    ["a good email with a bad password", [EMAIL, { newPassword: "short1", confirmPassword: "short1" }], /at least 8/],
  ])("%s", (_what, parts, message) => {
    expect(check(...parts)).toMatch(message);
  });
});
