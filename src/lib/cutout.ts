/** The part of ImageData used here, so it also runs outside a browser. */
export interface Pixels {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

type Color = [number, number, number];

export class CutoutError extends Error {}

const greenness = (r: number, g: number, b: number) => g - Math.max(r, b);

const distance = (data: Uint8ClampedArray, at: number, [r, g, b]: Color) =>
  Math.max(
    Math.abs(data[at] - r),
    Math.abs(data[at + 1] - g),
    Math.abs(data[at + 2] - b),
  );

const edgePixels = (width: number, height: number) => {
  const edge: number[] = [];
  for (let x = 0; x < width; x++) edge.push(x, (height - 1) * width + x);
  for (let y = 1; y < height - 1; y++) edge.push(y * width, y * width + width - 1);
  return edge;
};

const SAME_COLOR = 28;

/**
 * The colours that fill the edges: one for a plain background, two for the
 * fake checkerboard some tools paint instead of transparency.
 */
const backgroundColors = ({ data }: Pixels, edge: number[]): Color[] => {
  let left = edge;
  const colors: Color[] = [];
  while (colors.length < 2) {
    const buckets = new Map<number, number[]>();
    for (const pixel of left) {
      const at = pixel * 4;
      const key =
        ((data[at] >> 4) << 8) | ((data[at + 1] >> 4) << 4) | (data[at + 2] >> 4);
      const bucket = buckets.get(key);
      if (bucket) bucket.push(pixel);
      else buckets.set(key, [pixel]);
    }
    const biggest = [...buckets.values()].sort((a, b) => b.length - a.length)[0];
    if (!biggest) break;
    const mean = [0, 1, 2].map(
      (channel) =>
        biggest.reduce((sum, pixel) => sum + data[pixel * 4 + channel], 0) /
        biggest.length,
    ) as Color;
    const rest = left.filter((pixel) => distance(data, pixel * 4, mean) > SAME_COLOR);
    if (left.length - rest.length < edge.length * 0.2) break;
    colors.push(mean);
    left = rest;
  }
  if (left.length > edge.length * 0.4) {
    throw new CutoutError("The background is not plain");
  }
  return colors;
};

const nearClear = (
  cleared: Uint8Array,
  width: number,
  height: number,
  pixel: number,
) => {
  const x = pixel % width;
  const y = (pixel - x) / width;
  for (let ny = Math.max(0, y - 2); ny <= Math.min(height - 1, y + 2); ny++) {
    for (let nx = Math.max(0, x - 2); nx <= Math.min(width - 1, x + 2); nx++) {
      if (cleared[ny * width + nx]) return true;
    }
  }
  return false;
};

/** Green is used nowhere in the art, so it goes everywhere, gaps included. */
const removeGreen = ({ data, width, height }: Pixels, green: Color) => {
  const full = greenness(...green);
  const cleared = new Uint8Array(width * height);
  for (let pixel = 0; pixel < cleared.length; pixel++) {
    const at = pixel * 4;
    const share = greenness(data[at], data[at + 1], data[at + 2]) / full;
    if (share <= 0.45) continue;
    data[at + 3] *= Math.max(0, Math.min(1, (0.85 - share) / 0.4));
    if (data[at + 3] === 0) cleared[pixel] = 1;
  }
  // Outlines keep a green tint where they were blended with the background.
  for (let pixel = 0; pixel < cleared.length; pixel++) {
    const at = pixel * 4;
    if (greenness(data[at], data[at + 1], data[at + 2]) <= 0) continue;
    if (data[at + 3] < 255 || nearClear(cleared, width, height, pixel)) {
      data[at + 1] = Math.max(data[at], data[at + 2]);
    }
  }
};

/** Any other colour may be in the drawing too, so only what touches the edges goes. */
const removeFromEdges = (
  { data, width, height }: Pixels,
  colors: Color[],
  edge: number[],
) => {
  const cleared = new Uint8Array(width * height);
  const gap = (pixel: number) =>
    Math.min(...colors.map((color) => distance(data, pixel * 4, color)));
  const queue: number[] = [];
  const visit = (pixel: number) => {
    if (cleared[pixel] || gap(pixel) > SAME_COLOR) return;
    cleared[pixel] = 1;
    queue.push(pixel);
  };
  edge.forEach(visit);
  while (queue.length) {
    const pixel = queue.pop()!;
    const x = pixel % width;
    if (x > 0) visit(pixel - 1);
    if (x < width - 1) visit(pixel + 1);
    if (pixel >= width) visit(pixel - width);
    if (pixel < width * (height - 1)) visit(pixel + width);
  }
  for (let pixel = 0; pixel < cleared.length; pixel++) {
    const at = pixel * 4;
    if (cleared[pixel]) {
      data[at + 3] = 0;
    } else if (nearClear(cleared, width, height, pixel)) {
      // Half background, half ink: take the background back out of the colour.
      const alpha = Math.min(1, gap(pixel) / 160);
      const color = colors.reduce((best, next) =>
        distance(data, at, next) < distance(data, at, best) ? next : best,
      );
      for (let channel = 0; channel < 3; channel++) {
        data[at + channel] =
          (data[at + channel] - (1 - alpha) * color[channel]) / alpha;
      }
      data[at + 3] = alpha * 255;
    }
  }
};

/** Makes the background transparent, in place, unless it already is. */
export const removeBackground = (pixels: Pixels) => {
  const { data, width, height } = pixels;
  const edge = edgePixels(width, height);
  const clear = edge.filter((pixel) => data[pixel * 4 + 3] < 16).length;
  if (clear > edge.length * 0.4) return;

  const colors = backgroundColors(pixels, edge);
  const green = colors.find((color) => greenness(...color) > 80);
  if (green) removeGreen(pixels, green);
  else removeFromEdges(pixels, colors, edge);
};

/** The box around the drawing, ignoring stray specks. */
export const drawingBounds = ({ data, width, height }: Pixels) => {
  const rows = new Uint32Array(height);
  const columns = new Uint32Array(width);
  let total = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] < 128) continue;
      rows[y]++;
      columns[x]++;
      total++;
    }
  }
  if (total < width * height * 0.03) throw new CutoutError("Nothing is left");
  const used = (count: number) => count >= 3;
  const left = columns.findIndex(used);
  const top = rows.findIndex(used);
  return {
    left,
    top,
    width: columns.findLastIndex(used) - left + 1,
    height: rows.findLastIndex(used) - top + 1,
  };
};
