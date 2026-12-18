import React, { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import BlogImagePicker from "./BlogImagePicker";
import { buildBlogFormData } from "../../utils/blogImage";
import API from "../../config";

const HOST = API.replace(/\/api\/v1\/?$/, "");

beforeEach(() => {
  // jsdom has no object URLs
  window.URL.createObjectURL = jest.fn(() => "blob:preview");
  window.URL.revokeObjectURL = jest.fn();
});

const file = (name, type, size) => {
  const f = new File(["x"], name, { type });
  if (size) Object.defineProperty(f, "size", { value: size });
  return f;
};

// Holds the choice like the blog form does, and shows what it would send.
function Form({ savedImage = "" }) {
  const [chosen, setChosen] = useState(null);
  const [removed, setRemoved] = useState(false);
  const data = buildBlogFormData(
    { title: "T", category: undefined, excerpt: "" },
    { imageFile: chosen, removeImage: removed },
  );
  const sent = [];
  data.forEach((value, key) => sent.push(`${key}=${value instanceof File ? value.name : value}`));
  return (
    <form onSubmit={(e) => e.preventDefault()}>
      <BlogImagePicker
        id="cover"
        file={chosen}
        savedImage={savedImage}
        removed={removed}
        onSelect={setChosen}
        onRemovedChange={setRemoved}
      />
      <output data-testid="sent">{sent.join(" ")}</output>
    </form>
  );
}

const input = () => screen.getByLabelText("Cover Image (Optional)");
const preview = () => screen.queryByAltText("Cover preview");
const sent = () => screen.getByTestId("sent").textContent;

describe("the blog cover image field", () => {
  it("is a file upload, not an address box", () => {
    render(<Form />);
    expect(input()).toHaveAttribute("type", "file");
    expect(input()).toHaveAttribute("accept", "image/jpeg,image/png,image/webp");
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(sent()).toBe("title=T excerpt=");
  });

  it("previews the chosen file and sends it; it can be taken out again", () => {
    render(<Form />);
    userEvent.upload(input(), file("cover.png", "image/png"));
    expect(preview()).toHaveAttribute("src", "blob:preview");
    expect(sent()).toBe("title=T excerpt= image=cover.png");

    userEvent.click(screen.getByRole("button", { name: "Remove image" }));
    expect(preview()).not.toBeInTheDocument();
    expect(input()).toHaveValue("");
    expect(sent()).toBe("title=T excerpt=");
    expect(window.URL.revokeObjectURL).toHaveBeenCalledWith("blob:preview");
  });

  it.each([
    ["a GIF", file("a.gif", "image/gif"), /Only JPEG, PNG or WebP/],
    ["a file over 5 MB", file("big.png", "image/png", 6 * 1024 * 1024), /5 MB or smaller/],
  ])("refuses %s and chooses nothing", (_what, bad, message) => {
    render(<Form />);
    userEvent.upload(input(), bad);
    expect(screen.getByRole("alert")).toHaveTextContent(message);
    expect(preview()).not.toBeInTheDocument();
    expect(sent()).toBe("title=T excerpt=");
  });

  it.each([
    ["an uploaded image, from the API host", "/uploads/blogs/a.webp", `${HOST}/uploads/blogs/a.webp`],
    ["an older outside address, unchanged", "https://res.cloudinary.com/x/old.png", "https://res.cloudinary.com/x/old.png"],
  ])("shows %s when editing, and keeps it by sending nothing", (_what, saved, src) => {
    render(<Form savedImage={saved} />);
    expect(preview()).toHaveAttribute("src", src);
    expect(sent()).toBe("title=T excerpt=");
  });

  it("removes the saved image only after Save, and can take that back", () => {
    render(<Form savedImage="/uploads/blogs/a.webp" />);
    userEvent.click(screen.getByRole("button", { name: "Remove image" }));
    expect(preview()).not.toBeInTheDocument();
    expect(screen.getByText(/will be removed when you save/)).toBeInTheDocument();
    expect(sent()).toBe("title=T excerpt= removeImage=true");

    userEvent.click(screen.getByRole("button", { name: "Keep image" }));
    expect(preview()).toBeInTheDocument();
    expect(sent()).toBe("title=T excerpt=");
  });

  it("replaces the saved image with a new file, and can go back to it", () => {
    render(<Form savedImage="/uploads/blogs/a.webp" />);
    userEvent.click(screen.getByRole("button", { name: "Remove image" }));
    userEvent.upload(input(), file("new.webp", "image/webp"));
    expect(preview()).toHaveAttribute("src", "blob:preview");
    expect(sent()).toBe("title=T excerpt= image=new.webp"); // not also "remove"

    userEvent.click(screen.getByRole("button", { name: "Discard new image" }));
    expect(preview()).toHaveAttribute("src", `${HOST}/uploads/blogs/a.webp`);
    expect(sent()).toBe("title=T excerpt=");
  });
});
