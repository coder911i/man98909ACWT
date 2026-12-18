import React, { useEffect, useRef, useState } from "react";
import { ALLOWED_VIDEO_TYPES, formatFileSize, validateVideoFile } from "../../utils/productVideo";
import "./ProductImagesManager.css";
import "./ProductVideo.css";

/**
 * The optional video on the Add Product form: pick one file, see it before the product is
 * created. Nothing is uploaded here - the form sends the file after creating the product.
 *
 *  id        id for the file input
 *  file      the chosen File, or null
 *  onSelect  called with the new File, or null when cleared
 *  disabled  true while the product is being created
 */
export default function ProductVideoPicker({ id, file, onSelect, disabled }) {
  const [previewUrl, setPreviewUrl] = useState("");
  const [problem, setProblem] = useState("");
  const [unplayable, setUnplayable] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    setUnplayable(false);
    if (!file) {
      setPreviewUrl("");
      if (inputRef.current) inputRef.current.value = ""; // the form was reset
      return undefined;
    }
    setProblem("");
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const handleChange = (event) => {
    const chosen = (event.target.files && event.target.files[0]) || null;
    const reason = validateVideoFile(chosen);
    setProblem(reason);
    if (reason) {
      event.target.value = "";
      onSelect(null);
      return;
    }
    onSelect(chosen);
  };

  return (
    <div className="pvp">
      <label htmlFor={id}>Product Video (optional, 1 file)</label>
      <input
        ref={inputRef}
        id={id}
        type="file"
        accept={ALLOWED_VIDEO_TYPES.join(",")}
        onChange={handleChange}
        disabled={disabled}
      />
      <span className="file-hint">
        MP4 or WebM, up to 50 MB. It is shown on the product page together with the photos.
      </span>

      {problem && (
        <p className="pim-notice pim-notice-error" role="alert">
          {problem}
        </p>
      )}

      {file && previewUrl && (
        <div className="pvp-preview">
          <video
            src={previewUrl}
            controls
            muted
            playsInline
            preload="metadata"
            aria-label="Preview of the chosen video"
            onError={() => setUnplayable(true)}
          />
          <div className="pvp-meta">
            <span>
              {file.name} - {formatFileSize(file.size)}
            </span>
            <button type="button" className="pim-btn pim-btn-danger" onClick={() => onSelect(null)} disabled={disabled}>
              Remove video
            </button>
          </div>
          {unplayable && (
            <p className="pim-notice pim-notice-warning" role="alert">
              This browser cannot play this video, so some customers may not be able to either. An MP4
              saved with the H.264 codec plays everywhere.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
