import { NextResponse } from "next/server";
import { canStoreImages, removeImage, storeImage } from "@/lib/cloudinary";
import { compressImage } from "@/lib/compressImage";
import connect from "@/lib/db";
import { AuthenticatedRequest } from "@/lib/middlewares/authMiddleware";
import Settings from "@/lib/models/settings";
import {
  isImage,
  MAX_IMAGE_BYTES,
  poseSchema,
} from "@/lib/validators/settings/character.validator";
import { CharacterPose } from "@/types/user";

type Context = { params: Promise<{ pose: string }> };

const refuse = (message: string, status: number) =>
  NextResponse.json({ success: false, message }, { status });

const savePose = async (
  userId: string,
  pose: CharacterPose,
  url: string | null,
) => {
  await connect();
  await Settings.findOneAndUpdate(
    { userId },
    { $set: { [`character.${pose}`]: url } },
    { upsert: true, setDefaultsOnInsert: true },
  );
};

/** Who is asking and for which pose, or the answer that refuses them. */
const readRequest = async (req: AuthenticatedRequest, context?: Context) => {
  const { userId } = req.user;
  if (!userId) return refuse("سجّل دخولك الأول", 401);
  const pose = poseSchema.safeParse((await context?.params)?.pose);
  if (!pose.success) return refuse("الرسمة دي مش موجودة", 404);
  if (!canStoreImages()) return refuse("رفع الصور مش شغال دلوقتي", 503);
  return { userId, pose: pose.data, name: `${userId}/${pose.data}` };
};

export async function putCharacter(req: AuthenticatedRequest, context?: Context) {
  try {
    const request = await readRequest(req, context);
    if (request instanceof NextResponse) return request;

    if (Number(req.headers.get("content-length")) > MAX_IMAGE_BYTES) {
      return refuse("الصورة كبيرة أوي", 413);
    }
    const bytes = new Uint8Array(await req.arrayBuffer());
    if (bytes.length > MAX_IMAGE_BYTES) return refuse("الصورة كبيرة أوي", 413);
    const small = isImage(bytes) && (await compressImage(bytes).catch(() => null));
    if (!small) return refuse("الملف ده مش صورة", 400);

    const url = await storeImage(
      request.name,
      new Blob([new Uint8Array(small)], { type: "image/webp" }),
    );
    await savePose(request.userId, request.pose, url);
    return NextResponse.json({ success: true, url }, { status: 200 });
  } catch (error) {
    console.error("Upload character error:", error);
    return refuse("حدث خطأ ما", 500);
  }
}

export async function deleteCharacter(req: AuthenticatedRequest, context?: Context) {
  try {
    const request = await readRequest(req, context);
    if (request instanceof NextResponse) return request;

    // The file goes first: if that fails, the user still sees it and can retry.
    await removeImage(request.name);
    await savePose(request.userId, request.pose, null);
    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error("Delete character error:", error);
    return refuse("حدث خطأ ما", 500);
  }
}
