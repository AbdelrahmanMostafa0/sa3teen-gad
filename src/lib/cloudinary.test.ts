import { afterEach, describe, expect, it, vi } from "vitest";
import { removeImage, sign, storeImage } from "./cloudinary";

const ok = (body: object) =>
  vi.fn(async (...request: [string, { body: FormData }]) => {
    void request;
    return Response.json(body);
  });

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("cloudinary", () => {
  it("signs like the example in Cloudinary's documentation", () => {
    expect(
      sign(
        {
          timestamp: "1315060510",
          public_id: "sample_image",
          eager: "w_400,h_300,c_pad|w_260,h_200,c_crop",
        },
        "abcd",
      ),
    ).toBe("bfd09f95f331f558cbd1320e67aa8d488770583e");
  });

  it("uploads to one hidden name per drawing", async () => {
    vi.stubEnv("CLOUDINARY_URL", "cloudinary://key:secret@demo");
    const fetch = ok({ secure_url: "https://res.cloudinary.com/demo/a.webp" });
    vi.stubGlobal("fetch", fetch);
    const file = new Blob(["x"], { type: "image/webp" });

    expect(await storeImage("user1/focus", file)).toBe(
      "https://res.cloudinary.com/demo/a.webp",
    );
    await storeImage("user1/focus", file);
    await storeImage("user2/focus", file);

    expect(fetch.mock.calls[0][0]).toBe(
      "https://api.cloudinary.com/v1_1/demo/image/upload",
    );
    const ids = fetch.mock.calls.map(([, { body }]) => String(body.get("public_id")));
    expect(ids[0]).toBe(ids[1]);
    expect(ids[0]).not.toBe(ids[2]);
    expect(ids[0]).not.toContain("user1");
  });

  it("accepts a drawing that is already gone, but no other failure", async () => {
    vi.stubEnv("CLOUDINARY_URL", "cloudinary://key:secret@demo");
    vi.stubGlobal("fetch", ok({ result: "not found" }));
    await expect(removeImage("user1/focus")).resolves.toBeUndefined();
    vi.stubGlobal("fetch", ok({ result: "error" }));
    await expect(removeImage("user1/focus")).rejects.toThrow();
  });

  it("refuses in production without an account", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CLOUDINARY_URL", "");
    await expect(storeImage("a", new Blob(["x"]))).rejects.toThrow();
  });
});
