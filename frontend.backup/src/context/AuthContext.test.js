import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import { AuthProvider, useAuth } from "./AuthContext";
import * as authApi from "../api/authApi";

jest.mock("../api/authApi");

const Probe = () => {
  const { phoneOtpRequired, initializing, login, signup } = useAuth();
  const [out, setOut] = React.useState("");
  return (
    <>
      <output data-testid="otp">{String(phoneOtpRequired)}</output>
      <output data-testid="init">{String(initializing)}</output>
      <output data-testid="out">{out}</output>
      <button onClick={() => login("a@b.c", "pw").then((r) => setOut(JSON.stringify(Object.keys(r))))}>login</button>
      <button onClick={() => signup({}).then((r) => setOut(JSON.stringify(Object.keys(r))))}>signup</button>
    </>
  );
};

const renderProbe = () =>
  render(
    <AuthProvider>
      <Probe />
    </AuthProvider>
  );

beforeEach(() => {
  jest.clearAllMocks();
  authApi.refreshAccessToken.mockResolvedValue({ ok: false, data: {} });
  authApi.scheduleTokenRefresh.mockReturnValue(() => {});
});

describe("AuthContext - mobile OTP switch", () => {
  it("is off until the backend says it is on", async () => {
    authApi.getAuthConfig.mockResolvedValue({ ok: true, data: { data: { phoneOtpRequired: false } } });
    renderProbe();
    await waitFor(() => expect(screen.getByTestId("init")).toHaveTextContent("false"));
    expect(screen.getByTestId("otp")).toHaveTextContent("false");
  });

  it("follows the backend when OTP is switched on", async () => {
    authApi.getAuthConfig.mockResolvedValue({ ok: true, data: { data: { phoneOtpRequired: true } } });
    renderProbe();
    await waitFor(() => expect(screen.getByTestId("otp")).toHaveTextContent("true"));
  });

  it("stays off when the backend cannot be reached or answers with an error", async () => {
    authApi.getAuthConfig.mockRejectedValue(new Error("down"));
    const { unmount } = renderProbe();
    await waitFor(() => expect(screen.getByTestId("init")).toHaveTextContent("false"));
    expect(screen.getByTestId("otp")).toHaveTextContent("false");
    unmount();

    authApi.getAuthConfig.mockResolvedValue({ ok: false, data: {} });
    renderProbe();
    await waitFor(() => expect(screen.getByTestId("init")).toHaveTextContent("false"));
    expect(screen.getByTestId("otp")).toHaveTextContent("false");
  });

  it("with OTP off the backend returns a session, and login / signup sign the customer in directly", async () => {
    authApi.getAuthConfig.mockResolvedValue({ ok: true, data: { data: { phoneOtpRequired: false } } });
    authApi.login.mockResolvedValue({ ok: true, data: { data: { token: "t", user: { id: "u" } } } });
    authApi.signup.mockResolvedValue({ ok: true, data: { data: { token: "t2", user: { id: "u2" } } } });
    renderProbe();
    await waitFor(() => expect(screen.getByTestId("init")).toHaveTextContent("false"));

    screen.getByRole("button", { name: "login" }).click();
    await waitFor(() => expect(screen.getByTestId("out")).toHaveTextContent('["user"]'));
    screen.getByRole("button", { name: "signup" }).click();
    await waitFor(() => expect(authApi.signup).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByTestId("out")).toHaveTextContent('["user"]'));
  });

  it("with OTP on, login still hands back the challenge instead of a session", async () => {
    authApi.getAuthConfig.mockResolvedValue({ ok: true, data: { data: { phoneOtpRequired: true } } });
    authApi.login.mockResolvedValue({ ok: true, data: { data: { requiresPhoneVerification: true, challengeToken: "c" } } });
    renderProbe();
    await waitFor(() => expect(screen.getByTestId("otp")).toHaveTextContent("true"));
    screen.getByRole("button", { name: "login" }).click();
    await waitFor(() => expect(screen.getByTestId("out")).toHaveTextContent('["challenge"]'));
  });
});
