import { uploadNewProductMedia } from "./uploadProductMedia";
import { uploadProductImages } from "../api/productImageApi";
import { uploadProductVideo } from "../api/productVideoApi";

jest.mock("../api/productImageApi");
jest.mock("../api/productVideoApi");

const photo = new File(["p"], "a.png", { type: "image/png" });
const video = new File(["v"], "a.mp4", { type: "video/mp4" });

beforeEach(() => {
  uploadProductImages.mockResolvedValue({ ok: true });
  uploadProductVideo.mockResolvedValue({ ok: true });
});

describe("uploading the photos and video of a newly added product", () => {
  it("uploads the photos, then the video, and reports each step including the percentage", async () => {
    uploadProductVideo.mockImplementation(async (_id, _file, _token, { onProgress }) => {
      onProgress(40);
      onProgress(100);
      return { ok: true };
    });
    const stages = [];

    const failures = await uploadNewProductMedia("p1", { images: [photo], video }, "tok", (s) => stages.push(s));

    expect(failures).toEqual([]);
    expect(uploadProductImages).toHaveBeenCalledWith("p1", [photo], "tok");
    expect(uploadProductVideo).toHaveBeenCalledWith("p1", video, "tok", expect.any(Object));
    expect(stages).toEqual(["Uploading images...", "Uploading video...", "Uploading video... 40%", "Saving video..."]);
  });

  it("sends nothing when there is no photo or video", async () => {
    expect(await uploadNewProductMedia("p1", { images: [], video: null }, "tok")).toEqual([]);
    expect(uploadProductImages).not.toHaveBeenCalled();
    expect(uploadProductVideo).not.toHaveBeenCalled();
  });

  it("works for a video without photos", async () => {
    expect(await uploadNewProductMedia("p1", { video }, "tok")).toEqual([]);
    expect(uploadProductImages).not.toHaveBeenCalled();
    expect(uploadProductVideo).toHaveBeenCalled();
  });

  it("still tries the video when the photos are refused, and says why", async () => {
    uploadProductImages.mockResolvedValue({ ok: false, message: "No files uploaded" });
    const failures = await uploadNewProductMedia("p1", { images: [photo], video }, "tok");
    expect(failures).toEqual(["images (No files uploaded)"]);
    expect(uploadProductVideo).toHaveBeenCalled();
  });

  it("never throws: network failures are listed like any other failure", async () => {
    uploadProductImages.mockRejectedValue(new TypeError("Failed to fetch"));
    uploadProductVideo.mockRejectedValue(new TypeError("Network error"));
    await expect(uploadNewProductMedia("p1", { images: [photo], video }, "tok")).resolves.toEqual([
      "images (network error)",
      "video (network error)",
    ]);
  });
});
