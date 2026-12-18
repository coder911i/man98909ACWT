import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import Login from "./Login";
import { useAuth } from "../context/AuthContext";

jest.mock("../context/AuthContext", () => ({ useAuth: jest.fn() }));
jest.mock("./OtpStep", () => ({ challenge, onBack, onVerified }) => (
  <div data-testid="otp-step">
    otp for {challenge.phoneMasked}
    <button onClick={onBack}>Back to login</button>
    <button onClick={() => onVerified({})}>Verified</button>
  </div>
));
// CRA 5's jest cannot resolve react-router v7's "react-router/dom" export; only RouterProvider lives there.
jest.mock("react-router/dom", () => ({ RouterProvider: () => null }), { virtual: true });

const mockNavigate = jest.fn();
let mockLocationState = null;
jest.mock("react-router-dom", () => {
  // jsdom (in CRA 5) has no TextEncoder, which react-router v7 needs at load time.
  const util = require("util");
  global.TextEncoder = global.TextEncoder || util.TextEncoder;
  global.TextDecoder = global.TextDecoder || util.TextDecoder;
  return {
    ...jest.requireActual("react-router-dom"),
    useNavigate: () => mockNavigate,
    useLocation: () => ({ pathname: "/login", state: mockLocationState }),
  };
});

const login = jest.fn();
const signup = jest.fn();

const renderPage = () =>
  render(
    <MemoryRouter>
      <Login />
    </MemoryRouter>,
  );

const submit = (name) => userEvent.click(screen.getByRole("button", { name }));

beforeEach(() => {
  jest.clearAllMocks();
  mockLocationState = null;
  useAuth.mockReturnValue({ login, signup });
  login.mockResolvedValue({});
  signup.mockResolvedValue({});
});

describe("Login page - layout", () => {
  it("shows the brand, a way back to the site, and the Login form first", () => {
    renderPage();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/Astro Logical™ Solutions/);
    expect(screen.getByRole("heading", { level: 2, name: "Welcome back" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "← Back to website" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "Astro Logical Solutions home" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("tab", { name: "Login" })).toHaveAttribute("aria-selected", "true");
    expect(screen.queryByLabelText("Full name")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Mobile number")).not.toBeInTheDocument();
  });

  it("ties every label to its field and gives the browser autocomplete hints", () => {
    renderPage();
    expect(screen.getByLabelText("Email")).toHaveAttribute("autocomplete", "email");
    expect(screen.getByLabelText("Password")).toHaveAttribute("autocomplete", "current-password");

    userEvent.click(screen.getByRole("tab", { name: "Create account" }));
    expect(screen.getByLabelText("Full name")).toHaveAttribute("autocomplete", "name");
    expect(screen.getByLabelText("Mobile number")).toHaveAttribute("autocomplete", "tel");
    expect(screen.getByLabelText("Password")).toHaveAttribute("autocomplete", "new-password");
  });

  it("says what the mobile number is for, following the backend's OTP switch", () => {
    // off (default): no mention of a one-time password anywhere
    renderPage();
    userEvent.click(screen.getByRole("tab", { name: "Create account" }));
    expect(screen.getByText("We use it for order and delivery updates.")).toBeInTheDocument();
    expect(screen.queryByText(/one-time password/)).not.toBeInTheDocument();
  });

  it("mentions the one-time password only while the backend has the OTP step switched on", () => {
    useAuth.mockReturnValue({ login, signup, phoneOtpRequired: true });
    renderPage();
    userEvent.click(screen.getByRole("tab", { name: "Create account" }));
    expect(screen.getByText("We will text you a one-time password to verify it.")).toBeInTheDocument();
  });

  it("links the terms and privacy policy", () => {
    renderPage();
    expect(screen.getByRole("link", { name: /Terms & Conditions/ })).toHaveAttribute("href", "/terms-and-conditions");
    expect(screen.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute("href", "/privacy-policy");
  });

  it("can show and hide the password", () => {
    renderPage();
    const field = screen.getByLabelText("Password");
    expect(field).toHaveAttribute("type", "password");
    userEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(field).toHaveAttribute("type", "text");
    userEvent.click(screen.getByRole("button", { name: "Hide password" }));
    expect(field).toHaveAttribute("type", "password");
  });

  it("switching tabs swaps the form and clears an old error but keeps what was typed", () => {
    renderPage();
    userEvent.type(screen.getByLabelText("Email"), "a@b.com");
    submit("Login");
    expect(screen.getByRole("alert")).toHaveTextContent("Please enter email and password.");

    userEvent.click(screen.getByRole("tab", { name: "Create account" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Create your account" })).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveValue("a@b.com");
  });
});

describe("Login page - signing in", () => {
  it("asks for both email and password", () => {
    renderPage();
    submit("Login");
    expect(screen.getByRole("alert")).toHaveTextContent("Please enter email and password.");
    expect(login).not.toHaveBeenCalled();
  });

  it("signs in and goes to the account page by default", async () => {
    renderPage();
    userEvent.type(screen.getByLabelText("Email"), "  asha@example.com ");
    userEvent.type(screen.getByLabelText("Password"), "secret123");
    submit("Login");
    await waitFor(() => expect(mockNavigate).toHaveBeenCalled());
    expect(login).toHaveBeenCalledWith("asha@example.com", "secret123");
    expect(mockNavigate).toHaveBeenCalledWith("/account", { state: { intent: null } });
  });

  it("returns to the page that sent the visitor here, carrying its state", async () => {
    mockLocationState = { redirectTo: "/rudraksha-calculator", intent: "buy", carryState: { productId: "p1" } };
    renderPage();
    userEvent.type(screen.getByLabelText("Email"), "asha@example.com");
    userEvent.type(screen.getByLabelText("Password"), "secret123");
    submit("Login");
    await waitFor(() => expect(mockNavigate).toHaveBeenCalled());
    expect(mockNavigate).toHaveBeenCalledWith("/rudraksha-calculator", { state: { intent: "buy", productId: "p1" } });
  });

  it("shows the server's message when the login fails, and stays on the page", async () => {
    login.mockRejectedValue(new Error("Invalid email or password"));
    renderPage();
    userEvent.type(screen.getByLabelText("Email"), "asha@example.com");
    userEvent.type(screen.getByLabelText("Password"), "wrong");
    submit("Login");
    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid email or password");
    expect(mockNavigate).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Login" })).toBeEnabled();
  });

  it("goes to the OTP step when the mobile number still needs verifying, and can come back", async () => {
    login.mockResolvedValue({ challenge: { challengeToken: "t", phoneMasked: "98XXXXXX10", hasPhone: true } });
    renderPage();
    userEvent.type(screen.getByLabelText("Email"), "asha@example.com");
    userEvent.type(screen.getByLabelText("Password"), "secret123");
    submit("Login");

    expect(await screen.findByTestId("otp-step")).toHaveTextContent("98XXXXXX10");
    expect(screen.getByRole("heading", { level: 2, name: "Verify your mobile number" })).toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: "Login" })).not.toBeInTheDocument();
    expect(mockNavigate).not.toHaveBeenCalled();

    userEvent.click(screen.getByRole("button", { name: "Verified" }));
    expect(mockNavigate).toHaveBeenCalledWith("/account", { state: { intent: null } });

    userEvent.click(screen.getByRole("button", { name: "Back to login" }));
    expect(screen.getByRole("tab", { name: "Login" })).toBeInTheDocument();
  });
});

describe("Login page - creating an account", () => {
  const open = () => {
    renderPage();
    userEvent.click(screen.getByRole("tab", { name: "Create account" }));
  };

  it("needs a name and a valid Indian mobile number before calling the server", () => {
    open();
    userEvent.type(screen.getByLabelText("Email"), "asha@example.com");
    userEvent.type(screen.getByLabelText("Password"), "secret123");
    submit("Create account");
    expect(screen.getByRole("alert")).toHaveTextContent("Please enter your name.");

    userEvent.type(screen.getByLabelText("Full name"), "Asha Rao");
    userEvent.type(screen.getByLabelText("Mobile number"), "12345");
    submit("Create account");
    expect(screen.getByRole("alert")).toHaveTextContent("Please enter a valid 10-digit mobile number.");
    expect(signup).not.toHaveBeenCalled();
  });

  it("accepts +91 and 0 prefixes and sends trimmed details", async () => {
    open();
    userEvent.type(screen.getByLabelText("Full name"), " Asha Rao ");
    userEvent.type(screen.getByLabelText("Email"), "asha@example.com");
    userEvent.type(screen.getByLabelText("Mobile number"), "+91 98765-43210");
    userEvent.type(screen.getByLabelText("Password"), "secret123");
    submit("Create account");
    await waitFor(() => expect(signup).toHaveBeenCalledTimes(1));
    expect(signup).toHaveBeenCalledWith({ email: "asha@example.com", password: "secret123", name: "Asha Rao", phone: "+91 98765-43210" });
  });

  it("continues to OTP verification after sign-up", async () => {
    signup.mockResolvedValue({ challenge: { challengeToken: "t", phoneMasked: "98XXXXXX10", hasPhone: true } });
    open();
    userEvent.type(screen.getByLabelText("Full name"), "Asha Rao");
    userEvent.type(screen.getByLabelText("Email"), "asha@example.com");
    userEvent.type(screen.getByLabelText("Mobile number"), "9876543210");
    userEvent.type(screen.getByLabelText("Password"), "secret123");
    submit("Create account");
    expect(await screen.findByTestId("otp-step")).toBeInTheDocument();
  });
});
