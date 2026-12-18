import React, { useEffect, useRef, useState } from "react";
import API from "../../config";
import { imageSrc } from "../../utils/productImages";
import { validateBlogImage } from "../../utils/blogImage";
import "./ProductImagesManager.css"; // pim-notice message styles
import "./BlogImagePicker.css";

// The blog form's cover image. It only collects the choice; the form saves it.
//   file         - a newly chosen file, or null
//   savedImage   - the image the blog already has, when editing
//   removed      - the admin asked to remove the saved image
export default function BlogImagePicker({ id, file, savedImage, removed, onSelect, onRemovedChange, disabled }) {
  const inputRef = useRef(null);
  const [problem, setProblem] = useState("");
  const [preview, setPreview] = useState("");

  useEffect(() => {
    if (!file) {
      setPreview("");
      // so the box reads "No file chosen" again, and the same file can be picked again
      if (inputRef.current) inputRef.current.value = "";
      return undefined;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  // A message about the last blog's file must not follow the admin to another one.
  useEffect(() => setProblem(""), [savedImage]);

  const choose = (event) => {
    const chosen = event.target.files[0] || null;
    const invalid = chosen ? validateBlogImage(chosen) : "";
    setProblem(invalid);
    if (invalid) {
      event.target.value = "";
      onSelect(null);
      return;
    }
    onSelect(chosen);
    if (chosen) onRemovedChange(false);
  };

  const shown = preview || (!removed && savedImage ? imageSrc(savedImage, API) : "");

  return (
    <div className="blog-image-picker">
      <label htmlFor={id}>Cover Image (Optional)</label>
      <input
        ref={inputRef}
        id={id}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={choose}
        disabled={disabled}
      />
      <small className="blog-image-hint">JPEG, PNG or WebP, up to 5 MB.</small>

      {problem && (
        <div className="pim-notice pim-notice-error" role="alert">
          {problem}
        </div>
      )}

      {shown && <img className="blog-image-preview" src={shown} alt="Cover preview" />}

      {file && (
        <button
          type="button"
          className="pim-link"
          disabled={disabled}
          onClick={() => {
            setProblem("");
            onSelect(null);
          }}
        >
          {savedImage ? "Discard new image" : "Remove image"}
        </button>
      )}
      {!file && savedImage && !removed && (
        <button type="button" className="pim-link" disabled={disabled} onClick={() => onRemovedChange(true)}>
          Remove image
        </button>
      )}
      {!file && savedImage && removed && (
        <div className="pim-notice pim-notice-warning">
          The image will be removed when you save.{" "}
          <button type="button" className="pim-link" disabled={disabled} onClick={() => onRemovedChange(false)}>
            Keep image
          </button>
        </div>
      )}
    </div>
  );
}
