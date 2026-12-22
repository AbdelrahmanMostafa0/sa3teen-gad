import { createHash, createHmac } from "node:crypto";

/** From `cloudinary://<api_key>:<api_secret>@<cloud_name>`, or null if not set. */
const account = () => {
  const { CLOUDINARY_URL } = process.env;
  if (!CLOUDINARY_URL) return null;
  const { username, password, hostname } = new URL(CLOUDINARY_URL);
  return { key: username, secret: password, cloud: hostname };
};

export const canStoreImages = () =>
  process.env.NODE_ENV !== "production" || !!account();

/** https://cloudinary.com/documentation/authentication_signatures */
export const sign = (params: Record<string, string>, secret: string) =>
  createHash("sha1")
    .update(
      Object.keys(params)
        .sort()
        .map((name) => `${name}=${params[name]}`)
        .join("&") + secret,
    )
    .digest("hex");

const call = async (
  action: "upload" | "destroy",
  name: string,
  file?: Blob,
): Promise<{ secure_url?: string; result?: string }> => {
  const settings = account();
  if (!settings) throw new Error("Cloudinary is not set up");
  const { key, secret, cloud } = settings;
  const params = {
    invalidate: "true",
    // Always the same for one name, so a new upload replaces the old one, but
    // nobody can work out the address of someone else's drawing.
    public_id: `sa3teen-gad/${createHmac("sha256", secret).update(name).digest("hex")}`,
    timestamp: String(Math.floor(Date.now() / 1000)),
  };
  const form = new FormData();
  for (const [field, value] of Object.entries(params)) form.set(field, value);
  form.set("api_key", key);
  form.set("signature", sign(params, secret));
  if (file) form.set("file", file);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${cloud}/image/${action}`,
    { method: "POST", body: form },
  );
  if (!response.ok) {
    throw new Error(`Cloudinary answered ${response.status}: ${await response.text()}`);
  }
  return response.json();
};

/** Returns the image's address. Without an account, development gets a data URL. */
export const storeImage = async (name: string, file: Blob) => {
  if (!account() && process.env.NODE_ENV !== "production") {
    const bytes = Buffer.from(await file.arrayBuffer());
    return `data:${file.type};base64,${bytes.toString("base64")}`;
  }
  const { secure_url } = await call("upload", name, file);
  if (!secure_url) throw new Error("Cloudinary sent no address");
  return secure_url;
};

export const removeImage = async (name: string) => {
  if (!account() && process.env.NODE_ENV !== "production") return;
  const { result } = await call("destroy", name);
  if (result !== "ok" && result !== "not found") {
    throw new Error(`Cloudinary could not delete the image: ${result}`);
  }
};
