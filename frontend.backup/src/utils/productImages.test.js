import {
  MAX_IMAGE_BYTES,
  buildDeleteImageMessage,
  imageSrc,
  orderAfterReplace,
  planMove,
  validateImageFiles,
} from "./productImages";

const file = (name, type, size = 1000) => {
  const f = new File(["x"], name, { type });
  Object.defineProperty(f, "size", { value: size });
  return f;
};

const img = (id, isPrimary = false) => ({ id, isPrimary });

describe("validateImageFiles", () => {
  it("accepts JPEG, PNG and WebP", () => {
    const files = [file("a.jpg", "image/jpeg"), file("b.png", "image/png"), file("c.webp", "image/webp")];
    const { valid, problems } = validateImageFiles(files);
    expect(valid).toEqual(files);
    expect(problems).toEqual([]);
  });

  it("skips other types and says which file and why", () => {
    const gif = file("party.gif", "image/gif");
    const ok = file("a.png", "image/png");
    const { valid, problems } = validateImageFiles([gif, ok]);
    expect(valid).toEqual([ok]);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/party\.gif.*JPEG, PNG or WebP/);
  });

  it("allows exactly 10 MB and skips anything larger", () => {
    const exact = file("exact.png", "image/png", MAX_IMAGE_BYTES);
    const big = file("big.png", "image/png", MAX_IMAGE_BYTES + 1);
    const { valid, problems } = validateImageFiles([exact, big]);
    expect(valid).toEqual([exact]);
    expect(problems[0]).toMatch(/big\.png.*10 MB/);
  });

  it("keeps the first 10 valid files and skips the rest", () => {
    const files = Array.from({ length: 12 }, (_, i) => file(`p${i}.png`, "image/png"));
    const { valid, problems } = validateImageFiles(files);
    expect(valid).toEqual(files.slice(0, 10));
    expect(problems).toHaveLength(2);
    expect(problems[0]).toMatch(/p10\.png.*at most 10/);
  });

  it("does not count skipped files against the limit of 10", () => {
    const bad = Array.from({ length: 5 }, (_, i) => file(`x${i}.gif`, "image/gif"));
    const good = Array.from({ length: 10 }, (_, i) => file(`g${i}.png`, "image/png"));
    const { valid } = validateImageFiles([...bad, ...good]);
    expect(valid).toEqual(good);
  });

  it("copes with nothing chosen", () => {
    expect(validateImageFiles(null)).toEqual({ valid: [], problems: [] });
    expect(validateImageFiles([])).toEqual({ valid: [], problems: [] });
  });
});

describe("imageSrc", () => {
  const api = "https://shop.example.com/api/v1";

  it("points an uploaded image at the API host, not at /api/v1", () => {
    expect(imageSrc("/uploads/products/p1/a_thumb.webp", api)).toBe(
      "https://shop.example.com/uploads/products/p1/a_thumb.webp",
    );
    expect(imageSrc("/uploads/x.webp", `${api}/`)).toBe("https://shop.example.com/uploads/x.webp");
  });

  it("leaves a full CDN address alone", () => {
    expect(imageSrc("https://cdn.example.com/a.webp", api)).toBe("https://cdn.example.com/a.webp");
  });

  it("returns an empty string when there is no url", () => {
    expect(imageSrc("", api)).toBe("");
    expect(imageSrc(undefined, api)).toBe("");
  });
});

describe("planMove", () => {
  const list = [img("main", true), img("b"), img("c"), img("d")];

  it("swaps an image with its neighbour", () => {
    expect(planMove(list, "c", 1)).toEqual(["main", "b", "d", "c"]);
    expect(planMove(list, "c", -1)).toEqual(["main", "c", "b", "d"]);
  });

  it("cannot move past either end", () => {
    expect(planMove(list, "d", 1)).toBeNull();
  });

  it("never moves the main image, and never moves anything in front of it", () => {
    expect(planMove(list, "main", 1)).toBeNull();
    expect(planMove(list, "b", -1)).toBeNull();
  });

  it("lets the first image move when no image is marked main", () => {
    const plain = [img("a"), img("b")];
    expect(planMove(plain, "a", 1)).toEqual(["b", "a"]);
  });

  it("returns null for an unknown image and does not change the list", () => {
    const before = JSON.stringify(list);
    expect(planMove(list, "nope", 1)).toBeNull();
    planMove(list, "c", 1);
    expect(JSON.stringify(list)).toBe(before);
  });
});

describe("orderAfterReplace", () => {
  it("puts the new image in the old one's place", () => {
    expect(orderAfterReplace([img("a", true), img("b"), img("c")], "b", "NEW")).toEqual(["a", "NEW", "c"]);
  });
});

describe("buildDeleteImageMessage", () => {
  it("warns when it is the only image", () => {
    expect(buildDeleteImageMessage(img("a", true), 1)).toMatch(/only image/);
  });

  it("explains that the next image becomes main when the main one goes", () => {
    expect(buildDeleteImageMessage(img("a", true), 3)).toMatch(/next image will become the main/);
  });

  it("is a plain confirmation for any other image", () => {
    const message = buildDeleteImageMessage(img("b"), 3);
    expect(message).toMatch(/Delete this image/);
    expect(message).not.toMatch(/main/);
  });
});
