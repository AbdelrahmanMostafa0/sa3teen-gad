import z from "zod";

export const poseSchema = z.enum(["focus", "shortBreak", "longBreak"]);

/** Vercel refuses request bodies over 4.5 MB. */
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

/** Reads the type from the file itself; the browser's label can say anything. */
export const isImage = (bytes: Uint8Array) => {
  const text = (from: number, to: number) =>
    String.fromCharCode(...bytes.subarray(from, to));
  return (
    (text(0, 4) === "RIFF" && text(8, 12) === "WEBP") ||
    text(0, 8) === "\x89PNG\r\n\x1a\n"
  );
};
