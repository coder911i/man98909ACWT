import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ProductVideoManager from "./ProductVideoManager";
import * as api from "../../api/productVideoApi";
import API from "../../config";

jest.mock("../../api/productVideoApi");

const ok = (data) => ({ ok: true, status: 200, success: true, data });
const fail = (message, status = 400) => ({ ok: false, status, success: false, message });
const row = (name = "old") => ({
  id: "v1",
  productId: "p1",
  videoUrl: `/uploads/products/p1/${name}_video.mp4`,
  mimeType: "video/mp4",
  sizeBytes: 3 * 1024 * 1024,
});
const mp4 = (name = "new.mp4") => new File(["x"], name, { type: "video/mp4" });

let stored;
beforeEach(() => {
  stored = null;
  api.getProductVideo.mockImplementation(async () => ok(stored));
  api.uploadProductVideo.mockImplementation(async () => {
    stored = row("new");
    return ok(stored);
  });
  api.deleteProductVideo.mockImplementation(async () => {
    stored = null;
    return ok({});
  });
});
afterEach(() => jest.restoreAllMocks());

// An upload the test finishes (or lets the admin cancel) by hand.
const heldUpload = () => {
  const held = {};
  api.uploadProductVideo.mockImplementation(
    (_productId, _file, _token, options) =>
      new Promise((resolve, reject) => {
        held.options = options;
        held.finish = () => {
          stored = row("new");
          resolve(ok(stored));
        };
        options.signal.addEventListener("abort", () =>
          reject(Object.assign(new Error("Upload cancelled"), { name: "AbortError" })),
        );
      }),
  );
  return held;
};

const show = async (props = {}) => {
  const onBusyChange = jest.fn();
  const view = render(
    <ProductVideoManager productId="p1" productName="Laddu Gopal" token="tok" onBusyChange={onBusyChange} {...props} />,
  );
  await waitFor(() => expect(screen.queryByText("Loading video...")).not.toBeInTheDocument());
  return { ...view, onBusyChange };
};

const picker = () => screen.getByLabelText("Choose a video file");
const player = () => screen.queryByLabelText("Laddu Gopal video");

describe("showing the product's video", () => {
  it("offers to add one when there is none", async () => {
    await show();
    expect(api.getProductVideo).toHaveBeenCalledWith("p1");
    expect(screen.getByText(/No video yet/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "+ Add video" })).toBeEnabled();
    expect(player()).not.toBeInTheDocument();
  });

  it("plays the existing one from the API host, with replace and delete but no second Add", async () => {
    stored = row();
    await show();
    expect(player()).toHaveAttribute(
      "src",
      `${API.replace(/\/api\/v1\/?$/, "")}/uploads/products/p1/old_video.mp4`,
    );
    expect(player()).toHaveAttribute("controls");
    expect(screen.getByText("3.0 MB")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Replace video" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Delete video" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: "+ Add video" })).not.toBeInTheDocument();
  });

  it("says so when the file is missing or unplayable", async () => {
    stored = row();
    await show();
    fireEvent.error(player());
    expect(screen.getByRole("alert")).toHaveTextContent(/missing or cannot be played/);
    expect(screen.getByRole("button", { name: "Replace video" })).toBeEnabled();
  });

  it("shows why it could not load, and can try again", async () => {
    api.getProductVideo.mockResolvedValueOnce(fail("Route not found", 404));
    await show();
    expect(screen.getByRole("alert")).toHaveTextContent("Route not found");
    expect(screen.queryByRole("button", { name: "+ Add video" })).not.toBeInTheDocument();

    userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText(/No video yet/)).toBeInTheDocument();
  });
});

describe("adding and replacing", () => {
  it("adds a video, showing progress, and reports while it is busy", async () => {
    const held = heldUpload();
    const { onBusyChange } = await show();
    const file = mp4();
    userEvent.upload(picker(), file);

    expect(api.uploadProductVideo).toHaveBeenCalledWith("p1", file, "tok", expect.any(Object));
    expect(onBusyChange).toHaveBeenLastCalledWith(true);
    act(() => held.options.onProgress(40));
    expect(screen.getByText("Uploading... 40%")).toBeInTheDocument();
    expect(screen.getByLabelText("Video upload progress")).toHaveAttribute("value", "40");
    expect(screen.getByRole("button", { name: "+ Add video" })).toBeDisabled();
    act(() => held.options.onProgress(100));
    expect(screen.getByText("Saving...")).toBeInTheDocument();

    await act(async () => held.finish());

    expect(screen.getByRole("status")).toHaveTextContent("Video added.");
    expect(player()).toBeInTheDocument();
    expect(screen.queryByLabelText("Video upload progress")).not.toBeInTheDocument();
    expect(onBusyChange).toHaveBeenLastCalledWith(false);
  });

  it("replaces the existing video", async () => {
    stored = row();
    await show();
    userEvent.upload(picker(), mp4());

    expect(await screen.findByText("Video replaced.")).toBeInTheDocument();
    expect(player()).toHaveAttribute("src", expect.stringContaining("new_video.mp4"));
  });

  it("does not send a file the server would refuse", async () => {
    await show();
    userEvent.upload(picker(), new File(["x"], "IMG.MOV", { type: "video/quicktime" }));
    expect(screen.getByRole("alert")).toHaveTextContent(/not supported/);
    expect(api.uploadProductVideo).not.toHaveBeenCalled();
  });

  it("shows the server's reason when the upload is refused and keeps the old video", async () => {
    stored = row();
    api.uploadProductVideo.mockResolvedValueOnce(fail("This file is not a valid MP4 or WebM video"));
    const { onBusyChange } = await show();
    userEvent.upload(picker(), mp4());

    expect(await screen.findByRole("alert")).toHaveTextContent("not a valid MP4 or WebM");
    await waitFor(() => expect(screen.getByRole("button", { name: "Replace video" })).toBeEnabled());
    expect(player()).toHaveAttribute("src", expect.stringContaining("old_video.mp4"));
    expect(onBusyChange).toHaveBeenLastCalledWith(false);
  });

  it("explains a network failure", async () => {
    api.uploadProductVideo.mockRejectedValueOnce(new TypeError("Network error"));
    await show();
    userEvent.upload(picker(), mp4());
    expect(await screen.findByRole("alert")).toHaveTextContent(/Network error - please check/);
  });

  it("can be cancelled while uploading, then shows what is really stored", async () => {
    heldUpload();
    const { onBusyChange } = await show();
    userEvent.upload(picker(), mp4());

    userEvent.click(screen.getByRole("button", { name: "Cancel upload" }));

    expect(await screen.findByText("Upload cancelled.")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "+ Add video" })).toBeEnabled());
    expect(api.getProductVideo).toHaveBeenCalledTimes(2);
    expect(player()).not.toBeInTheDocument();
    expect(onBusyChange).toHaveBeenLastCalledWith(false);
  });

  it("cancels the upload if the dialog is closed", async () => {
    const held = heldUpload();
    const { unmount, onBusyChange } = await show();
    userEvent.upload(picker(), mp4());

    unmount();

    expect(held.options.signal.aborted).toBe(true);
    expect(onBusyChange).toHaveBeenLastCalledWith(false);
  });
});

describe("deleting", () => {
  it("does nothing when the admin says no", async () => {
    stored = row();
    jest.spyOn(window, "confirm").mockReturnValue(false);
    await show();
    userEvent.click(screen.getByRole("button", { name: "Delete video" }));
    expect(api.deleteProductVideo).not.toHaveBeenCalled();
    expect(player()).toBeInTheDocument();
  });

  it("deletes after a yes, and offers to add again", async () => {
    stored = row();
    jest.spyOn(window, "confirm").mockReturnValue(true);
    await show();
    userEvent.click(screen.getByRole("button", { name: "Delete video" }));

    expect(await screen.findByText("Video deleted.")).toBeInTheDocument();
    expect(api.deleteProductVideo).toHaveBeenCalledWith("p1", "tok");
    expect(player()).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "+ Add video" })).toBeInTheDocument();
  });

  it("keeps the video and shows why when deleting fails", async () => {
    stored = row();
    jest.spyOn(window, "confirm").mockReturnValue(true);
    api.deleteProductVideo.mockResolvedValueOnce(fail("This product has no video", 404));
    await show();
    userEvent.click(screen.getByRole("button", { name: "Delete video" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("This product has no video");
    expect(player()).toBeInTheDocument();
  });
});

describe("inside the Edit Product form", () => {
  it("none of its buttons submit the product form", async () => {
    stored = row();
    jest.spyOn(window, "confirm").mockReturnValue(true);
    const onSubmit = jest.fn((event) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <ProductVideoManager productId="p1" token="tok" />
      </form>,
    );
    userEvent.click(await screen.findByRole("button", { name: "Replace video" }));
    userEvent.click(screen.getByRole("button", { name: "Delete video" }));
    userEvent.click(await screen.findByRole("button", { name: "+ Add video" }));
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
