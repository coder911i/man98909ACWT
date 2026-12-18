import React from "react";
import { render, screen, fireEvent, act } from "@testing-library/react";
import SolarIntro, { shouldShowIntro, markIntroSeen } from "./SolarIntro";

const memoryStorage = () => {
  const store = new Map();
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
  };
};

const throwingStorage = {
  getItem: () => {
    throw new Error("blocked");
  },
  setItem: () => {
    throw new Error("blocked");
  },
};

describe("intro session logic", () => {
  it("shows once and stays hidden afterwards", () => {
    const storage = memoryStorage();

    expect(shouldShowIntro(storage)).toBe(true);
    markIntroSeen(storage);
    expect(shouldShowIntro(storage)).toBe(false);
  });

  it("shows the intro when storage is unavailable rather than crashing", () => {
    expect(shouldShowIntro(throwingStorage)).toBe(true);
    expect(() => markIntroSeen(throwingStorage)).not.toThrow();
  });
});

describe("SolarIntro", () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  it("renders the opening as a labelled dialog over the store", () => {
    render(<SolarIntro storage={memoryStorage()} />);

    const dialog = screen.getByRole("dialog");
    expect(dialog.getAttribute("aria-label")).toMatch(/opening sequence/i);
    expect(screen.getByText("Align with the Universe")).toBeInTheDocument();
  });

  it("can be skipped immediately and records that it was seen", () => {
    const storage = memoryStorage();
    render(<SolarIntro storage={storage} />);

    fireEvent.click(screen.getByRole("button", { name: /skip intro/i }));

    // Fade completes, then the overlay unmounts.
    act(() => {
      jest.advanceTimersByTime(800);
    });

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(shouldShowIntro(storage)).toBe(false);
  });

  it("closes on Escape", () => {
    const storage = memoryStorage();
    render(<SolarIntro storage={storage} />);

    fireEvent.keyDown(document, { key: "Escape" });
    act(() => {
      jest.advanceTimersByTime(800);
    });

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("dismisses itself so nobody is trapped", () => {
    render(<SolarIntro storage={memoryStorage()} />);
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    act(() => {
      jest.advanceTimersByTime(15000);
    });

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("renders nothing at all once the session has seen it", () => {
    const storage = memoryStorage();
    markIntroSeen(storage);

    const { container } = render(<SolarIntro storage={storage} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("unmounts the 3D stage on dismissal so the scene is disposed", () => {
    const { container } = render(<SolarIntro storage={memoryStorage()} />);
    expect(container.querySelector(".solar-intro-stage")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /skip intro/i }));
    act(() => {
      jest.advanceTimersByTime(800);
    });

    // Returning null from the shell unmounts the stage, which runs the hook's
    // cleanup. Leaving it mounted would keep the render loop alive forever.
    expect(container.querySelector(".solar-intro-stage")).toBeNull();
    expect(container.querySelector("canvas")).toBeNull();
  });

  it("falls back to a static sky where WebGL is unavailable", () => {
    // jsdom has no WebGL context, which is exactly the fallback path.
    const { container } = render(<SolarIntro storage={memoryStorage()} />);
    expect(container.querySelector(".solar-intro-stage")).toHaveClass("solar-intro-stage--poster");
    expect(container.querySelector("canvas")).toBeNull();
  });
});
