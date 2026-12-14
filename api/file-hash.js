const fs = require("fs");
const crypto = require("crypto");

const DEFAULT_MAX_BYTES = 20 * 1024 * 1024;
const CHUNK_BYTES = 64 * 1024;

/**
 * Hash a regular file without loading the entire upload into memory.
 * The bounded buffer keeps import metadata generation predictable even when
 * many source documents are attached to one invoice.
 */
function hashRegularFileSync(filePath, maxBytes = DEFAULT_MAX_BYTES) {
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1) {
    throw new TypeError("A positive safe file-size limit is required.");
  }

  const noFollow = fs.constants.O_NOFOLLOW || 0;
  const fd = fs.openSync(filePath, fs.constants.O_RDONLY | noFollow);
  try {
    const before = fs.fstatSync(fd);
    if (!before.isFile()) throw new Error("Source document is not a regular file.");
    if (before.size <= 0 || before.size > maxBytes) {
      throw new Error("Source document is empty or exceeds the permitted size.");
    }

    const hash = crypto.createHash("sha256");
    const buffer = Buffer.allocUnsafe(Math.min(CHUNK_BYTES, before.size));
    let position = 0;
    while (position < before.size) {
      const requested = Math.min(buffer.length, before.size - position);
      const bytesRead = fs.readSync(fd, buffer, 0, requested, position);
      if (bytesRead <= 0) throw new Error("Source document changed or ended while hashing.");
      hash.update(buffer.subarray(0, bytesRead));
      position += bytesRead;
    }

    const after = fs.fstatSync(fd);
    // Size/mtime alone are insufficient: an in-place same-size rewrite can
    // preserve both. ctime detects content/metadata changes on supported
    // filesystems; device/inode checks ensure the opened identity is stable.
    if (after.size !== before.size || after.mtimeMs !== before.mtimeMs ||
        after.ctimeMs !== before.ctimeMs || after.dev !== before.dev || after.ino !== before.ino) {
      throw new Error("Source document changed while hashing.");
    }
    return { sha256: hash.digest("hex"), size: before.size };
  } finally {
    fs.closeSync(fd);
  }
}

module.exports = { hashRegularFileSync, DEFAULT_MAX_BYTES, CHUNK_BYTES };
