import sharp from "sharp";

/** A little over what the settings page sends, so nothing huge gets decoded. */
const MAX_PIXELS = 2048 * 2048;

/**
 * Makes the stored file small without a visible change: same size in pixels,
 * and full colour detail along the ink lines. Also drops any metadata.
 */
export const compressImage = (bytes: Uint8Array) =>
  sharp(bytes, { limitInputPixels: MAX_PIXELS })
    .webp({ quality: 80, smartSubsample: true })
    .toBuffer();
