import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import API from "../../config";
import {
  deleteProductImage,
  listProductImages,
  reorderProductImages,
  setMainProductImage,
  uploadProductImages,
} from "../../api/productImageApi";
import {
  ALLOWED_IMAGE_TYPES,
  buildDeleteImageMessage,
  imageSrc,
  orderAfterReplace,
  planMove,
  validateImageFiles,
} from "../../utils/productImages";
import { describeError, ensureOk } from "../../utils/apiResult";
import "./ProductImagesManager.css";
import Loader from "../../components/Loader/Loader";

function ImageCard({
  image,
  index,
  total,
  label,
  busy,
  canMoveEarlier,
  canMoveLater,
  onSetMain,
  onReplace,
  onDelete,
  onMove,
}) {
  // A file can be missing on the server (for example after a bad deploy) while its
  // database row remains - show that plainly so the admin knows to replace it.
  const [broken, setBroken] = useState(false);
  const src = imageSrc(image.thumbUrl || image.imageUrl, API);
  const position = index + 1;

  return (
    <li className={`pim-card${image.isPrimary ? " is-main" : ""}`}>
      <div className="pim-thumb">
        {broken ? (
          <div className="pim-missing">Image file is missing. Replace it.</div>
        ) : (
          <img
            src={src}
            alt={`${label}, ${position} of ${total}`}
            loading="lazy"
            onError={() => setBroken(true)}
          />
        )}
        {image.isPrimary && <span className="pim-badge">Main</span>}
      </div>

      <div className="pim-actions">
        {!image.isPrimary && (
          <button
            type="button"
            className="pim-btn pim-btn-wide"
            onClick={() => onSetMain(image)}
            disabled={busy}
          >
            Set as main
          </button>
        )}
        <button
          type="button"
          className="pim-btn"
          onClick={() => onReplace(image)}
          disabled={busy}
          aria-label={`Replace image ${position}`}
        >
          Replace
        </button>
        <button
          type="button"
          className="pim-btn pim-btn-danger"
          onClick={() => onDelete(image)}
          disabled={busy}
          aria-label={`Delete image ${position}`}
        >
          Delete
        </button>
        <span className="pim-move">
          <button
            type="button"
            className="pim-btn"
            onClick={() => onMove(image, -1)}
            disabled={busy || !canMoveEarlier}
            aria-label={`Move image ${position} earlier`}
          >
            &larr;
          </button>
          <button
            type="button"
            className="pim-btn"
            onClick={() => onMove(image, 1)}
            disabled={busy || !canMoveLater}
            aria-label={`Move image ${position} later`}
          >
            &rarr;
          </button>
        </span>
      </div>
    </li>
  );
}

/**
 * Lets an admin manage the pictures of an existing product from the Edit Product dialog:
 * add images, replace one, choose the main image, reorder, delete.
 *
 * Every action is sent to the server straight away (it does not wait for the form's
 * "Save Changes"), so the screen always shows what is really stored.
 *
 *  productId   the product being edited
 *  productName used in the images' alt text
 *  token       admin access token
 *  onChanged   called after the stored images changed (e.g. to refresh the product list)
 */
export default function ProductImagesManager({ productId, productName, token, onChanged }) {
  const titleId = useId();
  const [images, setImages] = useState(null); // null while loading
  const [loadError, setLoadError] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null); // { type: "success" | "warning" | "error", text }
  const addInputRef = useRef(null);
  const replaceInputRef = useRef(null);
  const replaceTarget = useRef(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const fetchImages = useCallback(async () => {
    const result = ensureOk(await listProductImages(productId), "Could not load the images");
    if (mounted.current) setImages(result.data || []);
  }, [productId]);

  const loadImages = useCallback(() => {
    setImages(null);
    setLoadError("");
    fetchImages().catch((error) => {
      if (mounted.current) setLoadError(describeError(error));
    });
  }, [fetchImages]);

  useEffect(() => {
    loadImages();
  }, [loadImages]);

  // Runs one admin action with the buttons locked, and reports any failure inline.
  const run = async (action) => {
    setBusy(true);
    setNotice(null);
    try {
      await action();
    } catch (error) {
      if (mounted.current) setNotice({ type: "error", text: describeError(error) });
    } finally {
      if (mounted.current) setBusy(false);
    }
  };

  const changed = () => {
    if (onChanged) onChanged();
  };

  const handleAdd = (event) => {
    const chosen = Array.from(event.target.files || []);
    event.target.value = ""; // so choosing the same file again still fires a change
    if (chosen.length === 0) return undefined;

    const { valid, problems } = validateImageFiles(chosen);
    if (valid.length === 0) {
      setNotice({ type: "error", text: problems.join(" ") });
      return undefined;
    }

    return run(async () => {
      ensureOk(await uploadProductImages(productId, valid, token), "Could not upload the images");
      changed();
      await fetchImages();
      const added = valid.length === 1 ? "1 image added." : `${valid.length} images added.`;
      setNotice({ type: problems.length ? "warning" : "success", text: [added, ...problems].join(" ") });
    });
  };

  const handleSetMain = (image) =>
    run(async () => {
      ensureOk(await setMainProductImage(productId, image.id, token), "Could not change the main image");
      changed();
      await fetchImages();
      setNotice({ type: "success", text: "Main image changed." });
    });

  const handleDelete = (image) => {
    if (!window.confirm(buildDeleteImageMessage(image, images.length))) return undefined;

    return run(async () => {
      ensureOk(await deleteProductImage(productId, image.id, token), "Could not delete the image");
      changed();
      await fetchImages();
      setNotice({ type: "success", text: "Image deleted." });
    });
  };

  const handleMove = (image, delta) => {
    const order = planMove(images, image.id, delta);
    if (!order) return undefined;

    return run(async () => {
      ensureOk(await reorderProductImages(productId, order, token), "Could not change the order");
      changed();
      await fetchImages();
    });
  };

  const startReplace = (image) => {
    replaceTarget.current = image;
    if (replaceInputRef.current) replaceInputRef.current.click();
  };

  // Replacing = add the new file, give it the old one's place (and main status), then remove the old one.
  // The new file is uploaded first, so if anything goes wrong nothing is lost.
  const handleReplace = (event) => {
    const file = event.target.files && event.target.files[0];
    event.target.value = "";
    const target = replaceTarget.current;
    replaceTarget.current = null;
    if (!file || !target) return undefined;

    const { valid, problems } = validateImageFiles([file]);
    if (valid.length === 0) {
      setNotice({ type: "error", text: problems.join(" ") });
      return undefined;
    }

    return run(async () => {
      const uploaded = ensureOk(
        await uploadProductImages(productId, valid, token),
        "Could not upload the new image",
      );
      const added = uploaded.data && uploaded.data[0];
      if (!added) throw new Error("Could not upload the new image");

      try {
        if (target.isPrimary) {
          ensureOk(
            await setMainProductImage(productId, added.id, token),
            "Could not make the new image the main image",
          );
        }
        ensureOk(
          await reorderProductImages(productId, orderAfterReplace(images, target.id, added.id), token),
          "Could not put the new image in place",
        );
        ensureOk(await deleteProductImage(productId, target.id, token), "Could not remove the old image");
      } catch (error) {
        changed();
        await fetchImages().catch(() => {});
        throw new Error(`The new image was added, but the old one is still there. ${describeError(error)}`);
      }

      changed();
      await fetchImages();
      setNotice({ type: "success", text: "Image replaced." });
    });
  };

  const label = productName || "Product";

  return (
    <section className="pim" aria-labelledby={titleId} aria-busy={busy}>
      <div className="pim-header">
        <div>
          <h4 id={titleId} className="pim-title">
            Product Images
          </h4>
          <p className="pim-help">
            Image changes are saved straight away - no need to press Save Changes. The main image
            is the one shown on product cards.
          </p>
        </div>
        <div className="pim-header-actions">
          {busy && <span className="pim-busy">Saving...</span>}
          <button
            type="button"
            className="pim-add"
            onClick={() => addInputRef.current && addInputRef.current.click()}
            disabled={busy || images === null}
          >
            + Add images
          </button>
        </div>
        <input
          ref={addInputRef}
          className="pim-file-input"
          type="file"
          multiple
          accept={ALLOWED_IMAGE_TYPES.join(",")}
          aria-label="Choose images to add"
          tabIndex={-1}
          onChange={handleAdd}
        />
        <input
          ref={replaceInputRef}
          className="pim-file-input"
          type="file"
          accept={ALLOWED_IMAGE_TYPES.join(",")}
          aria-label="Choose the replacement image"
          tabIndex={-1}
          onChange={handleReplace}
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

      {loadError ? (
        <div className="pim-notice pim-notice-error" role="alert">
          {loadError}{" "}
          <button type="button" className="pim-link" onClick={loadImages}>
            Try again
          </button>
        </div>
      ) : images === null ? (
        <Loader label="Loading images..." />
      ) : images.length === 0 ? (
        <p className="pim-empty">
          No images yet. Add at least one - a product without a picture looks unfinished in the shop.
        </p>
      ) : (
        <ul className="pim-grid">
          {images.map((image, index) => (
            <ImageCard
              key={image.id}
              image={image}
              index={index}
              total={images.length}
              label={label}
              busy={busy}
              canMoveEarlier={planMove(images, image.id, -1) !== null}
              canMoveLater={planMove(images, image.id, 1) !== null}
              onSetMain={handleSetMain}
              onReplace={startReplace}
              onDelete={handleDelete}
              onMove={handleMove}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
