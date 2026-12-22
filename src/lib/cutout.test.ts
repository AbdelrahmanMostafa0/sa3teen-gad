import { describe, expect, it } from "vitest";
import { CutoutError, drawingBounds, Pixels, removeBackground } from "./cutout";

type Color = [number, number, number, number?];
const SIZE = 60;

const draw = (color: (x: number, y: number) => Color): Pixels => {
  const data = new Uint8ClampedArray(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const [r, g, b, a = 255] = color(x, y);
      data.set([r, g, b, a], (y * SIZE + x) * 4);
    }
  }
  return { data, width: SIZE, height: SIZE };
};
const at = ({ data }: Pixels, x: number, y: number) => [
  ...data.subarray((y * SIZE + x) * 4, (y * SIZE + x) * 4 + 4),
];

/** A black ring from 15 to 44 with `inside` in the middle. */
const ring =
  (outside: (x: number, y: number) => Color, inside: Color) =>
  (x: number, y: number): Color => {
    const depth = Math.min(x - 15, y - 15, 44 - x, 44 - y);
    if (depth < 0) return outside(x, y);
    return depth < 4 ? [0, 0, 0] : inside;
  };

describe("removeBackground", () => {
  it("removes green everywhere, also in closed gaps", () => {
    const image = draw(ring(() => [10, 240, 20], [10, 240, 20]));
    removeBackground(image);
    expect(at(image, 2, 2)[3]).toBe(0);
    expect(at(image, 30, 30)[3]).toBe(0);
    expect(at(image, 16, 30)).toEqual([0, 0, 0, 255]);
  });

  it("keeps the dark green of the art", () => {
    const image = draw(ring(() => [0, 255, 0], [28, 122, 87]));
    removeBackground(image);
    expect(at(image, 30, 30)).toEqual([28, 122, 87, 255]);
  });

  it("keeps white inside the outlines on a white background", () => {
    const image = draw(ring(() => [255, 255, 255], [255, 255, 255]));
    removeBackground(image);
    expect(at(image, 2, 2)[3]).toBe(0);
    expect(at(image, 30, 30)).toEqual([255, 255, 255, 255]);
  });

  it("removes a painted checkerboard", () => {
    const image = draw(
      ring(
        (x, y) => ((x >> 3) + (y >> 3)) % 2 ? [255, 255, 255] : [204, 204, 204],
        [245, 184, 46],
      ),
    );
    removeBackground(image);
    expect(at(image, 2, 2)[3]).toBe(0);
    expect(at(image, 10, 2)[3]).toBe(0);
    expect(at(image, 30, 30)[3]).toBe(255);
  });

  it("leaves a transparent image alone", () => {
    const image = draw(ring(() => [0, 0, 0, 0], [0, 255, 0]));
    const before = image.data.slice();
    removeBackground(image);
    expect(image.data).toEqual(before);
  });

  it("refuses a photo", () => {
    const image = draw((x, y) => [(x * 37) % 256, (y * 53) % 256, (x * y * 7) % 256]);
    expect(() => removeBackground(image)).toThrow(CutoutError);
  });
});

describe("drawingBounds", () => {
  it("finds the drawing and ignores specks", () => {
    const image = draw((x, y) =>
      (x === 1 && y === 1) || (x >= 20 && x < 40 && y >= 10 && y < 50)
        ? [0, 0, 0]
        : [0, 0, 0, 0],
    );
    expect(drawingBounds(image)).toEqual({ left: 20, top: 10, width: 20, height: 40 });
  });

  it("refuses an empty image", () => {
    expect(() => drawingBounds(draw(() => [0, 0, 0, 0]))).toThrow(CutoutError);
  });
});
