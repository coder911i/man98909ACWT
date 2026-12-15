import { MAX_VIDEO_BYTES, formatFileSize, validateVideoFile } from "./productVideo";

const file = (name, type, size = 1000) => {
  const f = new File(["x"], name, { type });
  Object.defineProperty(f, "size", { value: size });
  return f;
};

describe("validateVideoFile", () => {
  it("accepts MP4 and WebM, up to exactly 50 MB", () => {
    expect(validateVideoFile(file("a.mp4", "video/mp4"))).toBe("");
    expect(validateVideoFile(file("a.webm", "video/webm"))).toBe("");
    expect(validateVideoFile(file("a.mp4", "video/mp4", MAX_VIDEO_BYTES))).toBe("");
  });

  it("refuses an iPhone .MOV and says what to do", () => {
    expect(validateVideoFile(file("IMG_01.MOV", "video/quicktime"))).toMatch(/IMG_01\.MOV.*not supported.*MP4/);
  });

  it("refuses anything that is not a video", () => {
    expect(validateVideoFile(file("photo.png", "image/png"))).toMatch(/not supported/);
  });

  it("refuses a file over 50 MB and shows its size", () => {
    expect(validateVideoFile(file("big.mp4", "video/mp4", 61 * 1024 * 1024))).toMatch(/61\.0 MB.*50 MB or smaller/);
  });

  it("has nothing to say when no file is chosen", () => {
    expect(validateVideoFile(null)).toBe("");
  });
});

describe("formatFileSize", () => {
  it("shows megabytes for large files and kilobytes for small ones", () => {
    expect(formatFileSize(12.4 * 1024 * 1024)).toBe("12.4 MB");
    expect(formatFileSize(300 * 1024)).toBe("300 KB");
    expect(formatFileSize(10)).toBe("1 KB");
  });
});
