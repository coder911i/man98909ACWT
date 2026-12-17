// jest-dom adds custom jest matchers for asserting on DOM nodes.
// allows you to do things like:
// expect(element).toHaveTextContent(/react/i)
// learn more: https://github.com/testing-library/jest-dom
import '@testing-library/jest-dom';

// react-router v7 (and the browser APIs it uses) expect TextEncoder/TextDecoder,
// which jsdom does not provide. Node's implementation is a drop-in.
import { TextEncoder, TextDecoder } from "util";

if (typeof global.TextEncoder === "undefined") global.TextEncoder = TextEncoder;
if (typeof global.TextDecoder === "undefined") global.TextDecoder = TextDecoder;

// jsdom does not implement window.matchMedia, but every real browser does. Several
// components (ScrollReveal, CinematicHero, the three.js capability probe) read it to
// respect prefers-reduced-motion, so without this they throw during render in tests
// even though they are correct in a browser.
//
// This is a missing browser API, not a swallowed error: the stub reports
// "no preference", which is exactly what a browser with no preference reports.
if (typeof window !== "undefined" && typeof window.matchMedia !== "function") {
  window.matchMedia = (query) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},      // deprecated, kept for older callers
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false
  });
}
