import { readFile } from "node:fs/promises";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { compressImage } from "./compressImage";

const onRed = (image: Buffer) =>
  sharp(image).flatten({ background: "#e63e2b" }).raw().toBuffer();

describe("compressImage", () => {
  it("is much smaller than the PNG and looks the same", async () => {
    const png = await sharp(await readFile("src/assets/art/focus.webp")).png().toBuffer();
    const small = await compressImage(png);

    expect(small.length).toBeLessThan(png.length / 4);
    const { format, width, height, hasAlpha } = await sharp(small).metadata();
    expect({ format, width, height, hasAlpha }).toEqual({
      format: "webp",
      width: 1425,
      height: 924,
      hasAlpha: true,
    });

    const [before, after] = await Promise.all([onRed(png), onRed(small)]);
    let error = 0;
    before.forEach((value, index) => (error += (value - after[index]) ** 2));
    // Above 40 dB the difference can't be seen.
    expect(10 * Math.log10(255 ** 2 / (error / before.length))).toBeGreaterThan(40);
  }, 20_000);

  it("refuses files that only look like an image", async () => {
    await expect(compressImage(Buffer.from("RIFF0000WEBPnope"))).rejects.toThrow();
  });
});
