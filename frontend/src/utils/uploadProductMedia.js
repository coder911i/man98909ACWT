import { uploadProductImages } from "../api/productImageApi";
import { uploadProductVideo } from "../api/productVideoApi";

/**
 * The second half of "Add Product": the product already exists, now send its photos and video.
 * Each is tried on its own, so one failing does not stop the other. Never throws - returns a
 * list of what could not be uploaded (empty when everything worked).
 *
 *   onStage(text)  what is being uploaded right now, for the submit button
 */
export const uploadNewProductMedia = async (productId, { images = [], video = null }, token, onStage) => {
  const report = onStage || (() => {});
  const failures = [];

  const attempt = async (label, send) => {
    try {
      const result = await send();
      if (!result.ok) failures.push(`${label} (${result.message || "upload failed"})`);
    } catch (error) {
      failures.push(`${label} (network error)`);
    }
  };

  if (images.length > 0) {
    report("Uploading images...");
    await attempt("images", () => uploadProductImages(productId, images, token));
  }

  if (video) {
    report("Uploading video...");
    await attempt("video", () =>
      uploadProductVideo(productId, video, token, {
        onProgress: (percent) => report(percent < 100 ? `Uploading video... ${percent}%` : "Saving video..."),
      }),
    );
  }

  return failures;
};
