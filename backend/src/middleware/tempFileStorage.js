const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { pipeline } = require('stream');

/**
 * A multer storage engine that streams an upload into a temporary file in `directory`.
 *
 * multer's own diskStorage uses pipe(), which does not close the file when the sender cancels
 * part-way: every cancelled upload would keep a half-written file open until the server
 * restarts. pipeline() closes both ends on any failure, and the partial file is then removed.
 */
const tempFileStorage = (directory) => ({
  _handleFile(_req, file, cb) {
    fs.mkdir(directory, { recursive: true }, (mkdirError) => {
      if (mkdirError) return cb(mkdirError);

      const target = path.join(directory, `${crypto.randomUUID()}.upload`);
      const output = fs.createWriteStream(target);
      file.path = target; // tells multer there is something to remove if it gives up

      return pipeline(file.stream, output, (error) => {
        if (error) return fs.unlink(target, () => cb(error));
        return cb(null, { path: target, size: output.bytesWritten });
      });
    });
  },

  _removeFile(_req, file, cb) {
    const target = file.path;
    delete file.path;
    if (!target) return cb(null);
    return fs.unlink(target, (error) => cb(error && error.code !== 'ENOENT' ? error : null));
  }
});

module.exports = tempFileStorage;
