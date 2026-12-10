const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { hashRegularFileSync, CHUNK_BYTES } = require("./file-hash");

describe("bounded source-file hashing", () => {
  let directory;
  beforeEach(() => { directory = fs.mkdtempSync(path.join(os.tmpdir(), "pharmaspot-file-hash-")); });
  afterEach(() => { if (directory) fs.rmSync(directory, { recursive: true, force: true }); });

  test("matches SHA-256 for a file larger than one read chunk", () => {
    const file = path.join(directory, "invoice.pdf");
    const content = Buffer.alloc(CHUNK_BYTES + 123, 0x5a);
    fs.writeFileSync(file, content);
    expect(hashRegularFileSync(file)).toEqual({
      sha256: crypto.createHash("sha256").update(content).digest("hex"),
      size: content.length
    });
  });

  test("rejects empty files and files over the configured limit", () => {
    const empty = path.join(directory, "empty.pdf");
    const large = path.join(directory, "large.pdf");
    fs.writeFileSync(empty, Buffer.alloc(0));
    fs.writeFileSync(large, Buffer.alloc(10));
    expect(() => hashRegularFileSync(empty)).toThrow(/empty or exceeds/);
    expect(() => hashRegularFileSync(large, 9)).toThrow(/empty or exceeds/);
  });

  test("rejects directories rather than hashing their metadata", () => {
    expect(() => hashRegularFileSync(directory)).toThrow(/regular file/);
  });

  test("rejects invalid size limits", () => {
    expect(() => hashRegularFileSync("unused", 0)).toThrow(/size limit/);
  });
});
