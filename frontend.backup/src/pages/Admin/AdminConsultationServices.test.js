import React from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AdminConsultations from "./AdminConsultations";
import * as api from "../../api/consultationApi";

jest.mock("../../api/consultationApi");

const birthChart = {
  id: "s1",
  category: "astrology",
  title: "Birth Chart Analysis",
  tagline: "",
  shortDescription: "Understand your chart.",
  sortOrder: 1,
  isActive: true,
  imageUrl: "",
  content: {
    intro: ["Your chart is a map."],
    provide: [{ title: "Complete Analysis", description: "Structured.", points: ["Lagna", "Houses"] }],
    receive: ["A report"],
  },
};
const mobile = {
  id: "s2",
  category: "numerology",
  title: "Mobile Number Analysis",
  sortOrder: 1,
  isActive: true,
  imageUrl: "/uploads/services/m.webp",
  content: { sections: ["about", "receive"], about: { heading: "Who we are", paragraphs: ["x"] }, receive: ["Analysis"] },
};

// Everything the form sent, as plain values.
const sent = (callIndex = 0) => {
  const [id, formData] = api.adminSaveConsultationService.mock.calls[callIndex];
  const fields = {};
  formData.forEach((v, k) => {
    fields[k] = v;
  });
  return { id, fields, content: JSON.parse(fields.content) };
};

const openServices = async () => {
  render(<AdminConsultations token="adm" />);
  userEvent.click(screen.getByRole("button", { name: "Services" }));
  await screen.findByText("Birth Chart Analysis");
};

beforeEach(() => {
  jest.clearAllMocks();
  api.adminGetBookings.mockResolvedValue({ ok: true, success: true, data: [], pagination: null });
  api.adminGetConsultationServices.mockResolvedValue({ ok: true, success: true, data: [birthChart, mobile] });
  api.adminSaveConsultationService.mockResolvedValue({ ok: true, success: true, data: {} });
  api.adminDeleteConsultationService.mockResolvedValue({ ok: true, success: true, message: "Service deleted successfully" });
  window.URL.createObjectURL = jest.fn(() => "blob:preview");
  window.URL.revokeObjectURL = jest.fn();
});

describe("Admin -> Consultations -> Services", () => {
  it("lists the services with their category, image and visibility", async () => {
    await openServices();
    const rows = screen.getAllByRole("row");
    expect(within(rows[1]).getByText("Astrology")).toBeInTheDocument();
    expect(within(rows[2]).getByText("Numerology")).toBeInTheDocument();
    // Service artwork is a placeholder now, so the cell is identified by its slot.
    expect(rows[2].querySelector('[data-image-slot]')).toBeInTheDocument();
  });

  it("adds a service: category, title and form content are sent, and the list reloads", async () => {
    await openServices();
    userEvent.click(screen.getByRole("button", { name: "+ Add service" }));
    userEvent.selectOptions(screen.getByLabelText(/^Category/), "vastu");
    userEvent.type(screen.getByLabelText(/^Title/), "Plot Vastu");
    userEvent.type(screen.getByLabelText(/^Introduction/), "Para one.{enter}{enter}Para two.");
    userEvent.type(screen.getByLabelText(/^What the customer receives/), "Report{enter}Call");
    userEvent.click(screen.getByRole("button", { name: "+ Add block" }));
    const blockTitle = screen.getAllByLabelText(/^Title/)[1]; // [0] is the service title
    userEvent.type(blockTitle, "Site visit");
    userEvent.click(screen.getByRole("button", { name: "Add service" }));

    await waitFor(() => expect(api.adminSaveConsultationService).toHaveBeenCalledTimes(1));
    const { id, fields, content } = sent();
    expect(id).toBeNull();
    expect(fields).toMatchObject({ category: "vastu", title: "Plot Vastu", isActive: "true" });
    expect(fields).not.toHaveProperty("sortOrder"); // blank = last in its category
    expect(content).toEqual({
      intro: ["Para one.", "Para two."],
      receive: ["Report", "Call"],
      provide: [{ title: "Site visit", description: "", points: [] }],
    });
    await screen.findByText("Service added");
    expect(api.adminGetConsultationServices).toHaveBeenCalledTimes(2);
  });

  it("will not send a service without a title or with a block that has no title", async () => {
    await openServices();
    userEvent.click(screen.getByRole("button", { name: "+ Add service" }));
    userEvent.click(screen.getByRole("button", { name: "Add service" }));
    expect(api.adminSaveConsultationService).not.toHaveBeenCalled();

    userEvent.type(screen.getByLabelText(/^Title/), "X service");
    userEvent.click(screen.getByRole("button", { name: "+ Add block" }));
    userEvent.type(screen.getAllByLabelText(/^Description/)[0], "no title here");
    userEvent.click(screen.getByRole("button", { name: "Add service" }));
    expect(await screen.findByText(/block needs a title/)).toBeInTheDocument();
    expect(api.adminSaveConsultationService).not.toHaveBeenCalled();
  });

  it("edits an existing service in the form and keeps what was not touched", async () => {
    await openServices();
    userEvent.click(screen.getAllByRole("button", { name: "Edit" })[0]);
    expect(screen.getAllByLabelText(/^Title/)[0]).toHaveValue("Birth Chart Analysis"); // [1] is the block title
    expect(screen.getByLabelText(/^Points/)).toHaveValue("Lagna\nHouses");

    userEvent.selectOptions(screen.getByLabelText(/^Category/), "numerology"); // move to another category
    userEvent.click(screen.getByRole("button", { name: "Save service" }));

    await waitFor(() => expect(api.adminSaveConsultationService).toHaveBeenCalled());
    const { id, fields, content } = sent();
    expect(id).toBe("s1");
    expect(fields).toMatchObject({ category: "numerology" });
    expect(fields).not.toHaveProperty("sortOrder"); // no position typed: last in the new category
    expect(content).toEqual({
      intro: ["Your chart is a map."],
      provide: [{ title: "Complete Analysis", description: "Structured.", points: ["Lagna", "Houses"] }],
      receive: ["A report"],
    });
  });

  it("opens a custom-layout page (with sections) as JSON and saves it unchanged", async () => {
    await openServices();
    userEvent.click(screen.getAllByRole("button", { name: "Edit" })[1]);
    const box = screen.getByLabelText(/Page content \(JSON object\)/);
    expect(box.value).toContain('"sections"');
    userEvent.click(screen.getByRole("button", { name: "Save service" }));
    await waitFor(() => expect(api.adminSaveConsultationService).toHaveBeenCalled());
    expect(sent().content).toEqual(mobile.content);
  });

  it("switches between Form and JSON without losing edits, and blocks a switch on invalid JSON", async () => {
    await openServices();
    userEvent.click(screen.getAllByRole("button", { name: "Edit" })[0]);
    userEvent.type(screen.getByLabelText(/^What the customer receives/), "{enter}Extra item");

    userEvent.click(screen.getByRole("tab", { name: "Advanced (JSON)" }));
    const box = screen.getByLabelText(/Page content \(JSON object\)/);
    expect(JSON.parse(box.value).receive).toEqual(["A report", "Extra item"]);

    userEvent.clear(box);
    userEvent.type(box, "{{ not json");
    userEvent.click(screen.getByRole("tab", { name: "Form" }));
    expect(await screen.findByText(/not a valid JSON object/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Page content \(JSON object\)/)).toBeInTheDocument(); // still on JSON

    userEvent.click(screen.getByRole("button", { name: "Save service" }));
    expect(api.adminSaveConsultationService).not.toHaveBeenCalled();
  });

  it("uploads an image and can clear an existing one", async () => {
    await openServices();
    userEvent.click(screen.getAllByRole("button", { name: "Edit" })[0]);
    const file = new File(["x"], "pic.png", { type: "image/png" });
    userEvent.upload(screen.getByLabelText(/^Image/), file);
    userEvent.click(screen.getByRole("button", { name: "Save service" }));
    await waitFor(() => expect(api.adminSaveConsultationService).toHaveBeenCalledTimes(1));
    expect(sent(0).fields.image).toBeInstanceOf(File);

    await screen.findByText("Service updated");
    userEvent.click(screen.getAllByRole("button", { name: "Edit" })[1]);
    userEvent.click(screen.getByRole("button", { name: "Remove image" }));
    userEvent.click(screen.getByRole("button", { name: "Save service" }));
    await waitFor(() => expect(api.adminSaveConsultationService).toHaveBeenCalledTimes(2));
    expect(sent(1).fields).toMatchObject({ removeImage: "true" });
    expect(sent(1).fields).not.toHaveProperty("image");
  });

  it("removes a service after confirming, and reports what the server did", async () => {
    window.confirm = jest.fn(() => false);
    await openServices();
    userEvent.click(screen.getAllByRole("button", { name: "Remove" })[0]);
    expect(api.adminDeleteConsultationService).not.toHaveBeenCalled();

    window.confirm = jest.fn(() => true);
    api.adminDeleteConsultationService.mockResolvedValue({ ok: true, success: true, message: "Service has bookings, so was hidden instead of deleted" });
    userEvent.click(screen.getAllByRole("button", { name: "Remove" })[0]);
    await waitFor(() => expect(api.adminDeleteConsultationService).toHaveBeenCalledWith("s1", "adm"));
    expect(await screen.findByText(/hidden instead of deleted/)).toBeInTheDocument();
  });

  describe("display order", () => {
    // What the server holds today: two astrology services numbered 2, none numbered 1.
    const tied = [
      { ...birthChart, sortOrder: 2 },
      { ...birthChart, id: "s3", title: "Career, Business & Job", sortOrder: 2 },
      { ...birthChart, id: "s4", title: "Marriage & Relationships", sortOrder: 3 },
      mobile,
    ];
    beforeEach(() => api.adminGetConsultationServices.mockResolvedValue({ ok: true, success: true, data: tied }));

    const orderBox = () => screen.getByRole("spinbutton", { name: /^Display order/ });
    const edit = (row) => userEvent.click(screen.getAllByRole("button", { name: "Edit" })[row]);
    const save = async () => {
      userEvent.click(screen.getByRole("button", { name: "Save service" }));
      await waitFor(() => expect(api.adminSaveConsultationService).toHaveBeenCalled());
      return sent().fields;
    };

    it("lists each service's place in its category, not the stored number", async () => {
      await openServices();
      const places = screen.getAllByRole("row").slice(1).map((r) => within(r).getAllByRole("cell")[1].textContent);
      expect(places).toEqual(["1", "2", "3", "1"]);
    });

    it("opens with the current place, even where the stored number differs", async () => {
      await openServices();
      edit(0);
      expect(orderBox()).toHaveValue(1);
    });

    it("sends the new place when it is changed", async () => {
      await openServices();
      edit(1);
      userEvent.clear(orderBox());
      userEvent.type(orderBox(), "1");
      expect((await save()).sortOrder).toBe("1");
    });

    it("sends no place when only other details change", async () => {
      await openServices();
      edit(0);
      userEvent.type(screen.getByLabelText(/^Tagline/), "New tagline");
      expect(await save()).not.toHaveProperty("sortOrder");
    });

    it("empties the box in another category and restores it on the way back", async () => {
      await openServices();
      edit(1);
      userEvent.selectOptions(screen.getByLabelText(/^Category/), "vastu");
      expect(orderBox()).toHaveValue(null);
      userEvent.selectOptions(screen.getByLabelText(/^Category/), "astrology");
      expect(orderBox()).toHaveValue(2);
      expect(await save()).not.toHaveProperty("sortOrder");
    });

    it("sends a place typed for the new category, even the same number as before", async () => {
      await openServices();
      edit(0);
      userEvent.selectOptions(screen.getByLabelText(/^Category/), "numerology");
      userEvent.type(orderBox(), "1");
      expect(await save()).toMatchObject({ category: "numerology", sortOrder: "1" });
    });

    it("keeps a typed place for a new service when its category is changed", async () => {
      await openServices();
      userEvent.click(screen.getByRole("button", { name: "+ Add service" }));
      userEvent.type(orderBox(), "2");
      userEvent.selectOptions(screen.getByLabelText(/^Category/), "vastu");
      expect(orderBox()).toHaveValue(2);
    });
  });

  it("shows the server's message when saving fails", async () => {
    api.adminSaveConsultationService.mockResolvedValue({ ok: false, success: false, message: "category must be one of astrology, numerology, vastu" });
    await openServices();
    userEvent.click(screen.getAllByRole("button", { name: "Edit" })[0]);
    userEvent.click(screen.getByRole("button", { name: "Save service" }));
    expect(await screen.findByText(/category must be one of/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save service" })).toBeInTheDocument(); // stays on the form
  });
});
