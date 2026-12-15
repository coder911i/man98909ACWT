// Rules for the one video a product may have. They mirror the backend
// (src/utils/videoFile.js): MP4 or WebM, 50 MB at most. The server does not convert videos.

export const ALLOWED_VIDEO_TYPES = ["video/mp4", "video/webm"];
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024;

export const formatFileSize = (bytes) => {
  const size = Number(bytes) || 0;
  if (size >= 1024 * 1024) return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(size / 1024))} KB`;
};

/** Why this file cannot be uploaded, in plain words - or "" when it can. */
export const validateVideoFile = (file) => {
  if (!file) return "";
  if (!ALLOWED_VIDEO_TYPES.includes(file.type)) {
    return `"${file.name}" is not supported. Choose an MP4 or WebM video (an iPhone .MOV file has to be converted to MP4 first).`;
  }
  if (file.size > MAX_VIDEO_BYTES) {
    return `"${file.name}" is ${formatFileSize(file.size)}. The video must be 50 MB or smaller.`;
  }
  return "";
};
