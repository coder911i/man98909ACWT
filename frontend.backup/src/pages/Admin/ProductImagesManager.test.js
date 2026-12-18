import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ProductImagesManager from "./ProductImagesManager";
import * as api from "../../api/productImageApi";
import API from "../../config";

jest.mock("../../api/productImageApi");

// A tiny stand-in for the real backend, following its rules: the main image is listed first,
// deleting the main image promotes the next one, reorder numbers the images 0..n-1.
let stored;
let counter;

const ok = (data) => ({ ok: true, status: 200, success: true, data });
const fail = (message, status = 400) => ({ ok: false, status, success: false, message });
const listed = () =>
  [...stored].sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary) || a.displayOrder - b.displayOrder);

const makeImage = (id, displayOrder, isPrimary = false) => ({
  id,
  productId: "p1",
  imageUrl: `/uploads/products/p1/${id}_full.webp`,
  thumbUrl: `/uploads/products/p1/${id}_thumb.webp`,
  isPrimary,
  displayOrder,
});

const png = (name = "photo.png") => new File(["x"], name, { type: "image/png" });
const gif = (name = "party.gif") => new File(["x"], name, { type: "image/gif" });

beforeEach(() => {
  counter = 0;
  stored = [makeImage("a", 0, true), makeImage("b", 1), makeImage("c", 2)];

  api.listProductImages.mockImplementation(async () => ok(listed()));
  api.uploadProductImages.mockImplementation(async (_productId, files) => {
    const created = files.map((_file, i) => {
      counter += 1;
      return makeImage(`new${counter}`, stored.length + i, stored.length === 0 && i === 0);
    });
    stored.push(...created);
    return ok(created);
  });
  api.setMainProductImage.mockImplementation(async (_productId, imageId) => {
    stored = stored.map((image) => ({ ...image, isPrimary: image.id === imageId }));
    return ok({});
  });
  api.reorderProductImages.mockImplementation(async (_productId, order) => {
    // like the real endpoint: only the ids that are sent get a new position
    stored = stored.map((image) => ({
      ...image,
      displayOrder: order.includes(image.id) ? order.indexOf(image.id) : image.displayOrder,
    }));
    return ok(listed());
  });
  api.deleteProductImage.mockImplementation(async (_productId, imageId) => {
    const removed = stored.find((image) => image.id === imageId);
    stored = stored.filter((image) => image.id !== imageId);
    if (removed.isPrimary && stored.length > 0) {
      const next = [...stored].sort((x, y) => x.displayOrder - y.displayOrder)[0];
      stored = stored.map((image) => (image.id === next.id ? { ...image, isPrimary: true } : image));
    }
    return ok({});
  });
});

afterEach(() => jest.restoreAllMocks());

const show = async (props = {}) => {
  const onChanged = jest.fn();
  render(<ProductImagesManager productId="p1" productName="Laddu Gopal" token="tok" onChanged={onChanged} {...props} />);
  await waitFor(() => expect(screen.queryByText("Loading images...")).not.toBeInTheDocument());
  return { onChanged };
};

// the stored image ids in the order they are shown, read from each thumbnail's address
const shownIds = () =>
  screen.getAllByRole("img").map((el) => /\/p1\/(.+)_thumb\.webp$/.exec(el.getAttribute("src"))[1]);

describe("showing the images", () => {
  it("lists a product's images with the main one marked and thumbnails served from the API host", async () => {
    await show();
    expect(api.listProductImages).toHaveBeenCalledWith("p1");
    expect(shownIds()).toEqual(["a", "b", "c"]);
    expect(screen.getAllByRole("img")[0]).toHaveAttribute(
      "src",
      `${API.replace(/\/api\/v1\/?$/, "")}/uploads/products/p1/a_thumb.webp`,
    );
    expect(screen.getByText("Main")).toBeInTheDocument();
    expect(screen.getAllByText("Main")).toHaveLength(1);
    expect(screen.getByAltText("Laddu Gopal, 1 of 3")).toBeInTheDocument();
  });

  it("says so, and still offers to add, when the product has no images", async () => {
    stored = [];
    await show();
    expect(screen.getByText(/No images yet/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "+ Add images" })).toBeEnabled();
  });

  it("shows a loading message first", async () => {
    render(<ProductImagesManager productId="p1" token="tok" />);
    expect(screen.getByText("Loading images...")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "+ Add images" })).toBeDisabled();
    await waitFor(() => expect(screen.getAllByRole("img")).toHaveLength(3));
    expect(screen.getByRole("button", { name: "+ Add images" })).toBeEnabled();
  });

  it("explains when the server cannot be reached, and loads again on request", async () => {
    api.listProductImages.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    render(<ProductImagesManager productId="p1" token="tok" />);
    expect(await screen.findByRole("alert")).toHaveTextContent(/Network error/);
    userEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(screen.getAllByRole("img")).toHaveLength(3));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("shows the server's reason when the list cannot be loaded", async () => {
    api.listProductImages.mockResolvedValueOnce(fail("Product with ID p1 not found", 404));
    render(<ProductImagesManager productId="p1" token="tok" />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Product with ID p1 not found");
  });

  it("marks an image whose file is missing on the server so it can be replaced", async () => {
    await show();
    fireEvent.error(screen.getAllByRole("img")[1]);
    expect(screen.getByText("Image file is missing. Replace it.")).toBeInTheDocument();
    expect(screen.getAllByRole("img")).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Replace image 2" })).toBeEnabled();
  });
});

describe("adding images", () => {
  it("uploads the chosen files, refreshes the list and tells the page", async () => {
    const { onChanged } = await show();
    const first = png("one.png");
    const second = png("two.png");
    userEvent.upload(screen.getByLabelText("Choose images to add"), [first, second]);

    expect(await screen.findByText("2 images added.")).toBeInTheDocument();
    expect(api.uploadProductImages).toHaveBeenCalledWith("p1", [first, second], "tok");
    expect(shownIds()).toEqual(["a", "b", "c", "new1", "new2"]);
    expect(onChanged).toHaveBeenCalled();
  });

  it("makes the first image the main one when the product had none", async () => {
    stored = [];
    await show();
    userEvent.upload(screen.getByLabelText("Choose images to add"), png());
    expect(await screen.findByText("1 image added.")).toBeInTheDocument();
    expect(screen.getByText("Main")).toBeInTheDocument();
  });

  it("does not send a file the server would refuse, and says why", async () => {
    await show();
    userEvent.upload(screen.getByLabelText("Choose images to add"), gif("party.gif"));
    expect(await screen.findByRole("alert")).toHaveTextContent(/party\.gif.*JPEG, PNG or WebP/);
    expect(api.uploadProductImages).not.toHaveBeenCalled();
    expect(shownIds()).toEqual(["a", "b", "c"]);
  });

  it("uploads the good files from a mixed choice and reports the skipped one", async () => {
    await show();
    const good = png("good.png");
    userEvent.upload(screen.getByLabelText("Choose images to add"), [good, gif("bad.gif")]);

    const status = await screen.findByRole("status");
    expect(status).toHaveTextContent("1 image added.");
    expect(status).toHaveTextContent(/bad\.gif.*skipped/);
    expect(api.uploadProductImages).toHaveBeenCalledWith("p1", [good], "tok");
  });

  it("shows the server's message when the upload is refused, and changes nothing", async () => {
    api.uploadProductImages.mockResolvedValueOnce(fail("Product with ID p1 not found", 404));
    const { onChanged } = await show();
    userEvent.upload(screen.getByLabelText("Choose images to add"), png());

    expect(await screen.findByRole("alert")).toHaveTextContent("Product with ID p1 not found");
    expect(shownIds()).toEqual(["a", "b", "c"]);
    expect(onChanged).not.toHaveBeenCalled();
  });

  it("locks the buttons while it is saving, so two actions cannot overlap", async () => {
    let finish;
    api.uploadProductImages.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = () => resolve(ok([]));
        }),
    );
    await show();
    userEvent.upload(screen.getByLabelText("Choose images to add"), png());

    expect(await screen.findByText("Saving...")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "+ Add images" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Delete image 2" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Replace image 2" })).toBeDisabled();

    finish();
    await waitFor(() => expect(screen.queryByText("Saving...")).not.toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Delete image 2" })).toBeEnabled();
  });
});

describe("choosing the main image", () => {
  it("offers Set as main only on the images that are not main, and makes the pick the main one", async () => {
    const { onChanged } = await show();
    expect(screen.getAllByRole("button", { name: "Set as main" })).toHaveLength(2);

    userEvent.click(screen.getAllByRole("button", { name: "Set as main" })[1]); // image "c"
    expect(await screen.findByText("Main image changed.")).toBeInTheDocument();

    expect(api.setMainProductImage).toHaveBeenCalledWith("p1", "c", "tok");
    expect(shownIds()[0]).toBe("c");
    expect(screen.getAllByText("Main")).toHaveLength(1);
    expect(onChanged).toHaveBeenCalled();
  });
});

describe("deleting an image", () => {
  it("does nothing when the admin says no", async () => {
    jest.spyOn(window, "confirm").mockReturnValue(false);
    await show();
    userEvent.click(screen.getByRole("button", { name: "Delete image 2" }));
    expect(api.deleteProductImage).not.toHaveBeenCalled();
    expect(shownIds()).toEqual(["a", "b", "c"]);
  });

  it("deletes the image after a yes", async () => {
    const confirm = jest.spyOn(window, "confirm").mockReturnValue(true);
    const { onChanged } = await show();
    userEvent.click(screen.getByRole("button", { name: "Delete image 2" }));

    expect(await screen.findByText("Image deleted.")).toBeInTheDocument();
    expect(confirm).toHaveBeenCalledWith(expect.stringMatching(/Delete this image/));
    expect(api.deleteProductImage).toHaveBeenCalledWith("p1", "b", "tok");
    expect(shownIds()).toEqual(["a", "c"]);
    expect(onChanged).toHaveBeenCalled();
  });

  it("warns that the next image becomes main when the main image is deleted", async () => {
    const confirm = jest.spyOn(window, "confirm").mockReturnValue(true);
    await show();
    userEvent.click(screen.getByRole("button", { name: "Delete image 1" }));

    expect(await screen.findByText("Image deleted.")).toBeInTheDocument();
    expect(confirm).toHaveBeenCalledWith(expect.stringMatching(/next image will become the main/));
    expect(shownIds()).toEqual(["b", "c"]);
    expect(screen.getAllByText("Main")).toHaveLength(1);
  });

  it("warns when it is the only image", async () => {
    stored = [makeImage("a", 0, true)];
    const confirm = jest.spyOn(window, "confirm").mockReturnValue(false);
    await show();
    userEvent.click(screen.getByRole("button", { name: "Delete image 1" }));
    expect(confirm).toHaveBeenCalledWith(expect.stringMatching(/only image/));
  });

  it("shows the server's message when the delete fails", async () => {
    jest.spyOn(window, "confirm").mockReturnValue(true);
    api.deleteProductImage.mockResolvedValueOnce(fail("Image not found for this product", 404));
    await show();
    userEvent.click(screen.getByRole("button", { name: "Delete image 3" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Image not found for this product");
  });
});

describe("changing the order", () => {
  it("moves an image one step and shows the new order", async () => {
    await show();
    userEvent.click(screen.getByRole("button", { name: "Move image 3 earlier" }));

    await waitFor(() => expect(shownIds()).toEqual(["a", "c", "b"]));
    expect(api.reorderProductImages).toHaveBeenCalledWith("p1", ["a", "c", "b"], "tok");
  });

  it("does not let the main image move, or anything move in front of it, or off either end", async () => {
    await show();
    expect(screen.getByRole("button", { name: "Move image 1 earlier" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Move image 1 later" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Move image 2 earlier" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Move image 2 later" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Move image 3 later" })).toBeDisabled();
  });
});

describe("replacing an image", () => {
  it("replaces the main image: the new one takes its place and main status, the old one is removed", async () => {
    const { onChanged } = await show();
    const replacement = png("fresh.png");
    userEvent.click(screen.getByRole("button", { name: "Replace image 1" }));
    userEvent.upload(screen.getByLabelText("Choose the replacement image"), replacement);

    expect(await screen.findByText("Image replaced.")).toBeInTheDocument();
    expect(api.uploadProductImages).toHaveBeenCalledWith("p1", [replacement], "tok");
    expect(api.setMainProductImage).toHaveBeenCalledWith("p1", "new1", "tok");
    expect(api.reorderProductImages).toHaveBeenCalledWith("p1", ["new1", "b", "c"], "tok");
    expect(api.deleteProductImage).toHaveBeenCalledWith("p1", "a", "tok");
    // the new file is stored before the old one is removed
    expect(api.uploadProductImages.mock.invocationCallOrder[0]).toBeLessThan(
      api.deleteProductImage.mock.invocationCallOrder[0],
    );
    expect(shownIds()).toEqual(["new1", "b", "c"]);
    expect(screen.getAllByText("Main")).toHaveLength(1);
    expect(onChanged).toHaveBeenCalled();
  });

  it("replaces an ordinary image in the same slot without touching which image is main", async () => {
    await show();
    userEvent.click(screen.getByRole("button", { name: "Replace image 2" }));
    userEvent.upload(screen.getByLabelText("Choose the replacement image"), png("fresh.png"));

    expect(await screen.findByText("Image replaced.")).toBeInTheDocument();
    expect(api.setMainProductImage).not.toHaveBeenCalled();
    expect(shownIds()).toEqual(["a", "new1", "c"]);
  });

  it("refuses a replacement the server would not accept, and keeps the old image", async () => {
    await show();
    userEvent.click(screen.getByRole("button", { name: "Replace image 2" }));
    userEvent.upload(screen.getByLabelText("Choose the replacement image"), gif());

    expect(await screen.findByRole("alert")).toHaveTextContent(/JPEG, PNG or WebP/);
    expect(api.uploadProductImages).not.toHaveBeenCalled();
    expect(shownIds()).toEqual(["a", "b", "c"]);
  });

  it("keeps the old image when the upload fails", async () => {
    api.uploadProductImages.mockResolvedValueOnce(fail("No files uploaded"));
    await show();
    userEvent.click(screen.getByRole("button", { name: "Replace image 2" }));
    userEvent.upload(screen.getByLabelText("Choose the replacement image"), png());

    expect(await screen.findByRole("alert")).toHaveTextContent("No files uploaded");
    expect(api.deleteProductImage).not.toHaveBeenCalled();
    expect(shownIds()).toEqual(["a", "b", "c"]);
  });

  it("says plainly when the new image was added but the old one could not be removed", async () => {
    api.deleteProductImage.mockResolvedValueOnce(fail("Image not found for this product", 404));
    const { onChanged } = await show();
    userEvent.click(screen.getByRole("button", { name: "Replace image 2" }));
    userEvent.upload(screen.getByLabelText("Choose the replacement image"), png());

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/new image was added, but the old one is still there/);
    expect(alert).toHaveTextContent("Image not found for this product");
    // the list reflects what is really stored: both the new and the old image are still shown
    expect([...shownIds()].sort()).toEqual(["a", "b", "c", "new1"]);
    expect(onChanged).toHaveBeenCalled();
  });
});

describe("inside the Edit Product form", () => {
  it("none of its buttons submit the product form", async () => {
    jest.spyOn(window, "confirm").mockReturnValue(true);
    const onSubmit = jest.fn((event) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <ProductImagesManager productId="p1" token="tok" />
      </form>,
    );
    await waitFor(() => expect(screen.getAllByRole("img")).toHaveLength(3));

    userEvent.click(screen.getAllByRole("button", { name: "Set as main" })[0]);
    await waitFor(() => expect(api.setMainProductImage).toHaveBeenCalled());
    userEvent.click(screen.getByRole("button", { name: "Move image 3 earlier" }));
    userEvent.click(screen.getByRole("button", { name: "Delete image 3" }));
    userEvent.click(screen.getByRole("button", { name: "Replace image 2" }));
    userEvent.click(screen.getByRole("button", { name: "+ Add images" }));

    await waitFor(() => expect(screen.queryByText("Saving...")).not.toBeInTheDocument());
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
