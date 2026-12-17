import { render, screen } from "@testing-library/react";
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
  it("mounts and renders the home page hero", async () => {
    render(<App />);

    expect(
      await screen.findByRole("heading", {
        name: /rudraksha, gemstones and consultations in one place/i,
      })
    ).toBeInTheDocument();
  });

  it("wires the hero CTAs to real routes", async () => {
    render(<App />);

    const explore = await screen.findByRole("link", { name: /explore products/i });
    const consult = screen.getByRole("link", { name: /book a consultation/i });

    // A Link that rendered as a bare button would have no href — that is the
    // regression this assertion exists to catch.
    expect(explore).toHaveAttribute("href", "/shop/rudraksha");
    expect(consult).toHaveAttribute("href", "/vaidik-vidhya");
  });

  it("does not throw when the API is unreachable", async () => {
    global.fetch = jest.fn(() => Promise.reject(new Error("network down")));

    expect(() => render(<App />)).not.toThrow();
    expect(
      await screen.findByRole("heading", {
        name: /rudraksha, gemstones and consultations in one place/i,
      })
    ).toBeInTheDocument();
  });
});
