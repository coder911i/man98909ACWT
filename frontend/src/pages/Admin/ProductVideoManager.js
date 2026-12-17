import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import API from "../../config";
import { deleteProductVideo, getProductVideo, uploadProductVideo } from "../../api/productVideoApi";
import { describeError, ensureOk } from "../../utils/apiResult";
import { imageSrc as uploadedFileSrc } from "../../utils/productImages";
import { ALLOWED_VIDEO_TYPES, formatFileSize, validateVideoFile } from "../../utils/productVideo";
import "./ProductImagesManager.css";
import "./ProductVideo.css";
import Loader from "../../components/Loader/Loader";

/**
 * The one video of an existing product, inside the Edit Product dialog: watch it, add one,
 * replace it or delete it. Like the images, changes are saved straight away.
 *
 *  productId     the product being edited
 *  productName   used to label the player
 *  token         admin access token
 *  onBusyChange  told true while a video is uploading, so the dialog is not closed by accident.
 *                Closing it anyway (unmounting this) cancels the upload.
 */
export default function ProductVideoManager({ productId, productName, token, onBusyChange }) {
  const titleId = useId();
  const [video, setVideo] = useState(undefined); // undefined = loading, null = none
  const [loadError, setLoadError] = useState("");
  const [busy, setBusy] = useState(""); // "" | "uploading" | "deleting"
  const [progress, setProgress] = useState(0);
  const [notice, setNotice] = useState(null);
  const [broken, setBroken] = useState(false);
  const inputRef = useRef(null);
  const controllerRef = useRef(null);
  const mounted = useRef(true);
  const busyListener = useRef(onBusyChange);
  busyListener.current = onBusyChange;

  const reportUploading = (uploading) => {
    if (busyListener.current) busyListener.current(uploading);
  };

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (controllerRef.current) {
        controllerRef.current.abort();
        controllerRef.current = null;
        if (busyListener.current) busyListener.current(false);
      }
    };
  }, []);

  const fetchVideo = useCallback(async () => {
    const result = ensureOk(await getProductVideo(productId), "Could not load the video");
    if (mounted.current) {
      setVideo(result.data || null);
      setBroken(false);
    }
  }, [productId]);

  const loadVideo = useCallback(() => {
    setVideo(undefined);
    setLoadError("");
    fetchVideo().catch((error) => {
      if (mounted.current) setLoadError(describeError(error));
    });
  }, [fetchVideo]);

  useEffect(() => {
    loadVideo();
  }, [loadVideo]);

  const chooseFile = () => {
    if (inputRef.current) inputRef.current.click();
  };

  const handleChosen = async (event) => {
    const file = event.target.files && event.target.files[0];
    event.target.value = "";
    if (!file) return;

    const problem = validateVideoFile(file);
    if (problem) {
      setNotice({ type: "error", text: problem });
      return;
    }

    const replacing = Boolean(video);
    const controller = new AbortController();
    controllerRef.current = controller;
    setBusy("uploading");
    setProgress(0);
    setNotice(null);
    reportUploading(true);

    try {
      const result = ensureOk(
        await uploadProductVideo(productId, file, token, {
          signal: controller.signal,
          onProgress: (percent) => {
            if (mounted.current) setProgress(percent);
          },
        }),
        "Could not upload the video",
      );
      if (mounted.current) {
        setVideo(result.data);
        setBroken(false);
        setNotice({ type: "success", text: replacing ? "Video replaced." : "Video added." });
      }
    } catch (error) {
      if (!mounted.current) return;
      setNotice(
        error.name === "AbortError"
          ? { type: "warning", text: "Upload cancelled." }
          : { type: "error", text: describeError(error) },
      );
      // show what is really stored - a cancel can arrive after the server already saved the file
      await fetchVideo().catch(() => {});
    } finally {
      if (controllerRef.current === controller) {
        controllerRef.current = null;
        if (mounted.current) setBusy("");
        reportUploading(false);
      }
    }
  };

  const handleDelete = async () => {
    if (!window.confirm("Delete this product's video? This cannot be undone.")) return;

    setBusy("deleting");
    setNotice(null);
    try {
      ensureOk(await deleteProductVideo(productId, token), "Could not delete the video");
      if (mounted.current) {
        setVideo(null);
        setNotice({ type: "success", text: "Video deleted." });
      }
    } catch (error) {
      if (mounted.current) setNotice({ type: "error", text: describeError(error) });
    } finally {
      if (mounted.current) setBusy("");
    }
  };

  const uploading = busy === "uploading";

  let content;
  if (loadError) {
    content = (
      <div className="pim-notice pim-notice-error" role="alert">
        {loadError}{" "}
        <button type="button" className="pim-link" onClick={loadVideo}>
          Try again
        </button>
      </div>
    );
  } else if (video === undefined) {
    content = <Loader label="Loading video..." />;
  } else if (video === null) {
    content = !uploading && <p className="pim-empty">No video yet. You can add one - it is optional.</p>;
  } else {
    content = (
      <div className="pvm-current">
        {broken ? (
          <p className="pim-notice pim-notice-error" role="alert">
            The video file is missing or cannot be played. Replace it.
          </p>
        ) : (
          <video
            key={video.videoUrl}
            src={uploadedFileSrc(video.videoUrl, API)}
            controls
            playsInline
            preload="metadata"
            aria-label={`${productName || "Product"} video`}
            onError={() => setBroken(true)}
          />
        )}
        <div className="pvm-actions">
          {video.sizeBytes ? <span className="pvm-size">{formatFileSize(video.sizeBytes)}</span> : null}
          <button type="button" className="pim-btn" onClick={chooseFile} disabled={Boolean(busy)}>
            Replace video
          </button>
          <button type="button" className="pim-btn pim-btn-danger" onClick={handleDelete} disabled={Boolean(busy)}>
            {busy === "deleting" ? "Deleting..." : "Delete video"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <section className="pim" aria-labelledby={titleId} aria-busy={Boolean(busy)}>
      <div className="pim-header">
        <div>
          <h4 id={titleId} className="pim-title">
            Product Video
          </h4>
          <p className="pim-help">
            One video per product (MP4 or WebM, up to 50 MB). Changes are saved straight away.
          </p>
        </div>
        {video === null && !loadError && (
          <button type="button" className="pim-add" onClick={chooseFile} disabled={Boolean(busy)}>
            + Add video
          </button>
        )}
        <input
          ref={inputRef}
          className="pim-file-input"
          type="file"
          accept={ALLOWED_VIDEO_TYPES.join(",")}
          aria-label="Choose a video file"
          tabIndex={-1}
          onChange={handleChosen}
        />
      </div>

      {notice && (
        <p
          className={`pim-notice pim-notice-${notice.type}`}
          role={notice.type === "error" ? "alert" : "status"}
        >
          {notice.text}
        </p>
      )}

      {uploading && (
        <div className="pvm-progress">
          <progress max="100" value={progress} aria-label="Video upload progress" />
          <span>{progress < 100 ? `Uploading... ${progress}%` : "Saving..."}</span>
          <button
            type="button"
            className="pim-btn pim-btn-danger"
            onClick={() => controllerRef.current && controllerRef.current.abort()}
          >
            Cancel upload
          </button>
        </div>
      )}

      {content}
    </section>
  );
}
