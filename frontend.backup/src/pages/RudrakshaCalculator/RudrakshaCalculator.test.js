import React from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import RudrakshaCalculator from "./RudrakshaCalculator";
import { fullResult, ambiguousResult } from "./rudrakshaFixtures";
import * as api from "../../api/rudrakshaApi";
import { useAuth } from "../../context/AuthContext";

jest.mock("../../components/Header/Header", () => () => null);
jest.mock("../../components/Footer/Footer", () => () => null);
jest.mock("react-helmet-async", () => ({ Helmet: () => null }));
jest.mock("../../context/AuthContext", () => ({ useAuth: jest.fn() }));
jest.mock("../../api/rudrakshaApi");

// CRA 5's jest cannot resolve react-router v7's "react-router/dom" export; only RouterProvider lives there.
jest.mock("react-router/dom", () => ({ RouterProvider: () => null }), { virtual: true });

const mockNavigate = jest.fn();
jest.mock("react-router-dom", () => {
  // jsdom (in CRA 5) has no TextEncoder, which react-router v7 needs at load time.
  const util = require("util");
  global.TextEncoder = global.TextEncoder || util.TextEncoder;
  global.TextDecoder = global.TextDecoder || util.TextDecoder;
  return { ...jest.requireActual("react-router-dom"), useNavigate: () => mockNavigate };
});

const CONCERNS = [
  { key: "career", title: "Career, leadership & confidence", titleHi: "करियर, नेतृत्व और आत्मविश्वास" },
  { key: "marriage", title: "Marriage & harmony in relationships", titleHi: "विवाह और रिश्तों में सामंजस्य" },
];

const renderPage = () =>
  render(
    <MemoryRouter>
      <RudrakshaCalculator />
    </MemoryRouter>,
  );

beforeEach(() => {
  jest.clearAllMocks();
  window.HTMLElement.prototype.scrollIntoView = jest.fn();
  useAuth.mockReturnValue({ accessToken: "tok", isLoggedIn: true, initializing: false, user: { name: "Account Name" } });
  api.getRudrakshaOptions.mockResolvedValue({ ok: true, success: true, data: { concerns: CONCERNS } });
  api.getMyRudrakshaReports.mockResolvedValue({ ok: true, success: true, data: [] });
});

const fill = async (dob = "26011990") => {
  const user = userEvent;
  const name = screen.getByLabelText(/^Name/);
  user.clear(name);
  user.type(name, "Asha Rao");
  user.type(screen.getByLabelText(/Date of birth/), dob);
  return user;
};

describe("Rudraksha calculator page", () => {
  it("asks anonymous visitors to sign in and sends them back here afterwards", () => {
    useAuth.mockReturnValue({ accessToken: null, isLoggedIn: false, initializing: false, user: null });
    renderPage();
    expect(screen.queryByLabelText(/Date of birth/)).not.toBeInTheDocument();
    userEvent.click(screen.getByRole("button", { name: /sign in to continue/i }));
    expect(mockNavigate).toHaveBeenCalledWith("/login", { state: { redirectTo: "/rudraksha-calculator" } });
  });

  it("pre-fills the account name and lists the goals in English and Hindi", async () => {
    renderPage();
    expect(screen.getByLabelText(/^Name/)).toHaveValue("Account Name");
    expect(await screen.findByRole("option", { name: /Career, leadership & confidence \(करियर/ })).toBeInTheDocument();
  });

  it("validates before calling the API", async () => {
    renderPage();
    userEvent.clear(screen.getByLabelText(/^Name/));
    userEvent.click(screen.getByRole("button", { name: /find my rudraksha/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/enter your name/i);

    userEvent.type(screen.getByLabelText(/^Name/), "Asha Rao");
    userEvent.click(screen.getByRole("button", { name: /find my rudraksha/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/date of birth/i);

    userEvent.type(screen.getByLabelText(/Date of birth/), "31021990");
    userEvent.click(screen.getByRole("button", { name: /find my rudraksha/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/DD\/MM\/YYYY/);
    expect(api.calculateRudraksha).not.toHaveBeenCalled();
  });

  it("sends only the optional fields that were filled, then shows the picks, numbers and Moon sign", async () => {
    api.calculateRudraksha.mockResolvedValue({ ok: true, success: true, data: fullResult });
    renderPage();
    await fill();
    userEvent.type(screen.getByLabelText(/Place of birth/), " Delhi ");
    userEvent.selectOptions(screen.getByLabelText(/Your goal/), "career");
    userEvent.click(screen.getByRole("button", { name: /find my rudraksha/i }));

    await screen.findByText(/Namaste, Asha Rao/);
    expect(api.calculateRudraksha).toHaveBeenCalledWith(
      { name: "Asha Rao", dob: "26/01/1990", placeOfBirth: "Delhi", concern: "career" },
      "tok",
    );

    // top picks, best first, with a link into the shop search
    const picks = screen.getAllByRole("article");
    expect(picks).toHaveLength(3);
    expect(within(picks[0]).getByText("5 Mukhi")).toBeInTheDocument();
    expect(within(picks[0]).getByText("Best match")).toBeInTheDocument();
    expect(within(picks[0]).getByRole("link", { name: /View 5 Mukhi/ })).toHaveAttribute("href", "/search?q=5%20mukhi");

    // numbers + the short note; the lists of friendly numbers are deliberately not shown
    expect(screen.queryByText("How we found them")).not.toBeInTheDocument();
    expect(screen.queryByText(/Numbers friendly to your/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Friendly to both/)).not.toBeInTheDocument();
    expect(screen.getByText("Mulank (day of birth)")).toBeInTheDocument();
    expect(screen.getByText(/no friendly number in common/i)).toBeInTheDocument();
    expect(screen.getByText(/Career, leadership & confidence/, { selector: ".rc-goal-title" })).toBeInTheDocument();

    // the time of birth was blank, but the fixture has one: Moon sign is shown
    expect(screen.getByText("Moon sign (Rashi)")).toBeInTheDocument();
    expect(screen.getByText(/Capricorn/, { selector: "strong" })).toBeInTheDocument(); // Makar
    expect(screen.getByText("(मकर)")).toBeInTheDocument();
  });

  it("explains an ambiguous Moon sign and lets the user jump to the time field", async () => {
    api.calculateRudraksha.mockResolvedValue({ ok: true, success: true, data: ambiguousResult });
    renderPage();
    await fill("11011990");
    userEvent.click(screen.getByRole("button", { name: /find my rudraksha/i }));

    expect(await screen.findByText(/Your Moon sign needs your time of birth/)).toBeInTheDocument();
    // 11 Jan 1990: the Moon moves from Gemini (Mithun) to Cancer (Kark)
    expect(screen.getByText(/Moon moves from Gemini .*to Cancer .*at about 15:39 IST/)).toBeInTheDocument();
    userEvent.click(screen.getByRole("button", { name: /add time of birth/i }));
    expect(screen.getByLabelText(/Time of birth/)).toHaveFocus();
  });

  it("shows the server's message when the API rejects the input", async () => {
    api.calculateRudraksha.mockResolvedValue({ ok: false, status: 400, success: false, message: "Time of birth must be 24-hour HH:MM" });
    renderPage();
    await fill();
    userEvent.click(screen.getByRole("button", { name: /find my rudraksha/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Time of birth must be 24-hour HH:MM");
    expect(screen.queryByText(/Namaste/)).not.toBeInTheDocument();
  });

  it("reopens a saved report into the form and the result", async () => {
    api.getMyRudrakshaReports.mockResolvedValue({
      ok: true,
      success: true,
      data: [{ id: "r1", name: "Asha Rao", dob: "1990-01-26", concern: "career", mulank: 8, bhagyank: 1, rashi: "makar", picks: "5,4,12", createdAt: "2026-10-16T05:00:00Z" }],
    });
    api.getMyRudrakshaReport.mockResolvedValue({ ok: true, success: true, data: { id: "r1", result: fullResult } });
    renderPage();
    userEvent.click(screen.getByRole("tab", { name: /my reports/i }));
    userEvent.click(await screen.findByRole("button", { name: /Asha Rao/ }));

    await screen.findByText(/Namaste, Asha Rao/);
    await waitFor(() => expect(screen.getByLabelText(/Date of birth/)).toHaveValue("26/01/1990"));
    expect(screen.getByLabelText(/Time of birth/)).toHaveValue("14:30");
    expect(screen.getByLabelText(/Place of birth/)).toHaveValue("Delhi");
  });
});
