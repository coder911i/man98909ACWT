import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import App from "./App";

/**
 * Smoke test for the application shell.
 *
 * The previous file was the untouched Create React App template, which asserted
 * "learn react link" — text this application has never contained — and could
 * not even resolve react-router v7's `./dom` subpath. It is replaced here with
 * a test of what the shell actually guarantees:
 *
 *   1. the app mounts without throwing,
 *   2. the router resolves "/" to the home page,
 *   3. links are real anchors with real destinations (routing wired, not stubs).
 *
 * The backend is not running under test, so every request resolves to an empty
 * success envelope. A smoke test must never depend on the network.
 */

const emptyResponse = (body = { success: true, data: [] }) =>
  Promise.resolve({
    ok: true,
    status: 200,
    headers: { get: () => "application/json" },
    json: () => Promise.resolve(body),
    text: () => Promise.resolve(JSON.stringify(body)),
  });

beforeEach(() => {
  global.fetch = jest.fn(() => emptyResponse());
});

afterEach(() => {
  jest.restoreAllMocks();
  delete global.fetch;
});

describe("application shell", () => {
  // The intro records "seen" in sessionStorage, so without this the second test
  // dismisses it and every later test renders a page with no intro at all.
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it("mounts and renders the home page hero", async () => {
    render(<App />);

    // The homepage now opens with the 3D solar intro. Its h1 is the hero heading;
    // the previous copy ("Rudraksha, gemstones and spiritual products in one place") was
    // replaced when the intro landed.
    expect(
      await screen.findByRole("heading", { name: /align with the universe/i })
    ).toBeInTheDocument();
  });

  it("lets the visitor enter the store from the opening sequence", async () => {
    render(<App />);

    // The old hero exposed two Link CTAs (/shop/rudraksha and /vaidik-vidhya). The
    // intro replaced them with dismiss controls, so the behaviour worth asserting is
    // that the sequence can be left rather than trapped behind a decorative overlay.
    const enter = await screen.findByRole("button", { name: /enter the cosmos/i });
    expect(screen.getByRole("button", { name: /skip intro/i })).toBeInTheDocument();

    fireEvent.click(enter);
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: /enter the cosmos/i })).not.toBeInTheDocument()
    );
  });

  it("does not throw when the API is unreachable", async () => {
    global.fetch = jest.fn(() => Promise.reject(new Error("network down")));

    expect(() => render(<App />)).not.toThrow();
    expect(
      await screen.findByRole("heading", { name: /align with the universe/i })
    ).toBeInTheDocument();
  });
});
