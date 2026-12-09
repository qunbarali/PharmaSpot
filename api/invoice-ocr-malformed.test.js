const fs = require("fs");
const os = require("os");
const path = require("path");
const { extractInvoice } = require("./invoice-ocr");

describe("invoice OCR malformed image guards", () => {
  let directory;

  beforeEach(() => {
    directory = fs.mkdtempSync(path.join(os.tmpdir(), "pharmaspot-ocr-malformed-"));
  });

  afterEach(() => {
    if (directory) fs.rmSync(directory, { recursive: true, force: true });
  });

  test("rejects a PNG with a valid signature but zero dimensions before starting OCR", async () => {
    const file = path.join(directory, "zero-dimensions.png");
    const png = Buffer.alloc(24);
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).copy(png, 0);
    png.writeUInt32BE(0, 16);
    png.writeUInt32BE(0, 20);
    fs.writeFileSync(file, png);

    await expect(extractInvoice(file)).rejects.toThrow(/safe OCR rendering size/);
  });

  test("rejects a JPEG with a valid marker but no readable frame dimensions", async () => {
    const file = path.join(directory, "truncated.jpeg");
    fs.writeFileSync(file, Buffer.from([0xff, 0xd8, 0xff]));

    await expect(extractInvoice(file)).rejects.toThrow(/invalid or unreadable dimensions/);
  });
});

  test("rejects a PNG declaring more than the safe OCR pixel budget before decoding", async () => {
    const file = path.join(directory, "oversized.png");
    const png = Buffer.alloc(24);
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).copy(png, 0);
    png.writeUInt32BE(12000, 16);
    png.writeUInt32BE(12000, 20);
    fs.writeFileSync(file, png);

    await expect(extractInvoice(file)).rejects.toThrow(/safe OCR rendering size/);
  });
});
