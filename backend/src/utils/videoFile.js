// What counts as an acceptable product video. There is no transcoding on the server, so only
// formats that browsers play as they are get in: MP4 and WebM. The file's own first bytes are
// checked - a file name or the browser-supplied MIME type can say anything.

const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
const ALLOWED_VIDEO_MIME_TYPES = ['video/mp4', 'video/webm'];
const HEADER_BYTES = 64;

const WEBM_MAGIC = Buffer.from([0x1a, 0x45, 0xdf, 0xa3]);
// MP4 shares its "ftyp" container with other things. These brands are not web video:
// QuickTime (.mov), HEIC/AVIF pictures, and audio-only files.
const NON_VIDEO_BRANDS = ['qt  ', 'heic', 'heix', 'mif1', 'msf1', 'avif', 'avis', 'M4A ', 'M4B '];

/** Returns { ext, mimeType } for an MP4 or WebM file header, or null for anything else. */
const detectVideoType = (header) => {
  if (!Buffer.isBuffer(header) || header.length < 12) return null;

  if (header.subarray(0, 4).equals(WEBM_MAGIC)) {
    // Matroska (.mkv) starts the same way; its document type is not "webm"
    return header.subarray(0, HEADER_BYTES).includes('webm') ? { ext: 'webm', mimeType: 'video/webm' } : null;
  }

  if (header.toString('latin1', 4, 8) === 'ftyp') {
    const brand = header.toString('latin1', 8, 12);
    return NON_VIDEO_BRANDS.includes(brand) ? null : { ext: 'mp4', mimeType: 'video/mp4' };
  }

  return null;
};

module.exports = { MAX_VIDEO_BYTES, ALLOWED_VIDEO_MIME_TYPES, HEADER_BYTES, detectVideoType };
