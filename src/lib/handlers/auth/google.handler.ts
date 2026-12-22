import connect from "@/lib/db";
import { verifyGoogleToken } from "@/lib/google";
import { startSession } from "@/lib/session";
import User from "@/lib/models/user";
import { defaultSettings } from "@/types/user";
import { NextRequest, NextResponse } from "next/server";

// google auth handler
export const googleHandler = async (req: NextRequest) => {
  try {
    const { access_token } = await req.json();

    if (typeof access_token !== "string" || !access_token) {
      return NextResponse.json(
        {
          success: false,
          message: "رمز الوصول مطلوب",
        },
        { status: 400 },
      );
    }

    const googleUser = await verifyGoogleToken(
      access_token,
      process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "",
    );

    if (!googleUser) {
      return NextResponse.json(
        {
          success: false,
          message: "فشل التحقق من بيانات جوجل",
        },
        { status: 401 },
      );
    }

    const { sub: googleId, email, name, picture } = googleUser;

    await connect();

    let user = await User.findOne({ email });

    if (user) {
      if (!user.googleId) {
        user.googleId = googleId;
        user.provider = "google";
      }

      user.lastLoginAt = new Date();
      await user.save();
    } else {
      user = await User.create({
        fullName: name || "مستخدم جوجل",
        email,
        googleId,
        provider: "google",
        profilePicture: picture || null,
        password: null,
        settings: defaultSettings,
        createdAt: new Date(),
        updatedAt: new Date(),
        lastLoginAt: new Date(),
      });
    }


    const userResponse = {
      id: user._id,
      fullName: user.fullName,
      email: user.email,
      profilePicture: user.profilePicture,
      provider: user.provider,
      settings: user.settings,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      lastLoginAt: user.lastLoginAt,
    };

    const response = NextResponse.json(
      {
        success: true,
        message: "مرحباً بعودتك!",
        user: userResponse,
      },
      { status: 200 },
    );

    return startSession(req, response, user);
  } catch (error) {
    console.error("Google auth error:", error);
    return NextResponse.json(
      {
        success: false,
        message: "حدث خطأ ما. يرجى المحاولة لاحقاً",
      },
      { status: 500 },
    );
  }
};
