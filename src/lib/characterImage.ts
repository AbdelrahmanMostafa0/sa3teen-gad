import { POSES } from "@/data/characterPoses";
import { drawingBounds, removeBackground } from "@/lib/cutout";
import { CharacterPose } from "@/types/user";

const MAX_SIDE = 2048;

const makeCanvas = (width: number, height: number) => {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Canvas is not available");
  context.imageSmoothingQuality = "high";
  return { canvas, context };
};

const toBlob = (canvas: HTMLCanvasElement, type: string) =>
  new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Export failed"))),
      type,
      0.9,
    ),
  );

/**
 * Cuts the drawing out and puts it on a canvas the size of the original, so it
 * lands in the same place on the poster whatever shape the AI gave it.
 * Safari can't write WebP and gives a PNG instead.
 */
export const prepareCharacter = async (pose: CharacterPose, file: Blob) => {
  const bitmap = await createImageBitmap(file);
  const shrink = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const source = makeCanvas(
    Math.max(1, Math.round(bitmap.width * shrink)),
    Math.max(1, Math.round(bitmap.height * shrink)),
  );
  source.context.drawImage(bitmap, 0, 0, source.canvas.width, source.canvas.height);
  bitmap.close();

  const pixels = source.context.getImageData(
    0,
    0,
    source.canvas.width,
    source.canvas.height,
  );
  removeBackground(pixels);
  const box = drawingBounds(pixels);
  source.context.putImageData(pixels, 0, 0);

  const { art, align } = POSES[pose];
  const { canvas, context } = makeCanvas(art.width, art.height);
  const scale = Math.min(art.width / box.width, art.height / box.height);
  const width = box.width * scale;
  const height = box.height * scale;
  context.drawImage(
    source.canvas,
    box.left,
    box.top,
    box.width,
    box.height,
    align === "right" ? art.width - width : (art.width - width) / 2,
    art.height - height,
    width,
    height,
  );
  return toBlob(canvas, "image/webp");
};

/** The original as a PNG on the green the prompt asks for, as an example to copy. */
export const downloadPose = async (pose: CharacterPose) => {
  const { art } = POSES[pose];
  const image = new Image();
  image.src = art.src;
  await image.decode();
  const margin = 60;
  const { canvas, context } = makeCanvas(
    art.width + margin * 2,
    art.height + margin * 2,
  );
  context.fillStyle = "#00ff00";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, margin, margin, art.width, art.height);

  const url = URL.createObjectURL(await toBlob(canvas, "image/png"));
  const link = document.createElement("a");
  link.href = url;
  link.download = `sa3teen-gad-${pose}.png`;
  link.click();
  // Some browsers start reading the file only after the click.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
};
