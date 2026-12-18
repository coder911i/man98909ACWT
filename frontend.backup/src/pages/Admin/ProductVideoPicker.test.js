import React, { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ProductVideoPicker from "./ProductVideoPicker";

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

const onSubmit = jest.fn();
// Holds the chosen file like the Add Product form does.
function Form() {
  const [video, setVideo] = useState(null);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <ProductVideoPicker id="video" file={video} onSelect={setVideo} />
      <span>{video ? `chosen:${video.name}` : "chosen:none"}</span>
      <button type="button" onClick={() => setVideo(null)}>
        reset form
      </button>
    </form>
  );
}

const input = () => screen.getByLabelText("Product Video (optional, 1 file)");
const preview = () => screen.queryByLabelText("Preview of the chosen video");

describe("choosing a video on the Add Product form", () => {
  it("is optional and takes one MP4 or WebM file", () => {
    render(<Form />);
    expect(input()).toHaveAttribute("accept", "video/mp4,video/webm");
    expect(input()).not.toHaveAttribute("multiple");
    expect(input()).not.toBeRequired();
    expect(preview()).not.toBeInTheDocument();
  });

  it("shows a preview with the file's name and size", () => {
    render(<Form />);
    userEvent.upload(input(), file("pooja.mp4", "video/mp4", 5 * 1024 * 1024));

    expect(screen.getByText("chosen:pooja.mp4")).toBeInTheDocument();
    expect(preview()).toHaveAttribute("src", "blob:preview");
    expect(screen.getByText("pooja.mp4 - 5.0 MB")).toBeInTheDocument();
  });

  it("refuses a wrong type or a too-large file, and chooses nothing", () => {
    render(<Form />);
    userEvent.upload(input(), file("IMG.MOV", "video/quicktime"));
    expect(screen.getByRole("alert")).toHaveTextContent(/not supported/);
    expect(screen.getByText("chosen:none")).toBeInTheDocument();

    userEvent.upload(input(), file("long.mp4", "video/mp4", 80 * 1024 * 1024));
    expect(screen.getByRole("alert")).toHaveTextContent(/50 MB or smaller/);
    expect(screen.getByText("chosen:none")).toBeInTheDocument();
    expect(preview()).not.toBeInTheDocument();
  });

  it("clears the earlier message once a good file is chosen", () => {
    render(<Form />);
    userEvent.upload(input(), file("IMG.MOV", "video/quicktime"));
    userEvent.upload(input(), file("good.mp4", "video/mp4"));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("can be removed again, releasing the preview, without submitting the form", () => {
    render(<Form />);
    userEvent.upload(input(), file("pooja.mp4", "video/mp4"));
    userEvent.click(screen.getByRole("button", { name: "Remove video" }));

    expect(screen.getByText("chosen:none")).toBeInTheDocument();
    expect(preview()).not.toBeInTheDocument();
    expect(window.URL.revokeObjectURL).toHaveBeenCalledWith("blob:preview");
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("empties when the form is reset after the product is added", () => {
    render(<Form />);
    userEvent.upload(input(), file("pooja.mp4", "video/mp4"));
    userEvent.click(screen.getByRole("button", { name: "reset form" }));
    expect(preview()).not.toBeInTheDocument();
    expect(input()).toHaveValue("");
  });

  it("warns when this browser cannot play the chosen file", () => {
    render(<Form />);
    userEvent.upload(input(), file("hevc.mp4", "video/mp4"));
    fireEvent.error(preview());
    expect(screen.getByRole("alert")).toHaveTextContent(/cannot play this video.*H\.264/);
  });
});
