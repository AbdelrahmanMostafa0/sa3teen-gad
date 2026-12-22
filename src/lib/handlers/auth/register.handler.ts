import connect from "@/lib/db";
import { startSession } from "@/lib/session";
import User from "@/lib/models/user";
import { registerSchema } from "@/lib/validators/auth/credentials.validator";
import { defaultSettings } from "@/types/user";
import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";

export const registerHandler = async (req: NextRequest) => {
  try {
    const body = await req.json();

    const validationResult = registerSchema.safeParse(body);
    if (!validationResult.success) {
      return NextResponse.json(
        {
          status: 400,
          success: false,
          message: "البيانات المدخلة غير صحيحة",
          errors: validationResult.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const { fullName, email, password } = validationResult.data;

    await connect();

    // Check if user already exists
    const existingUser = await User.findOne({ email });

    if (existingUser) {
      return NextResponse.json(
        {
          status: 409,
          success: false,
          message: "البريد الإلكتروني مسجل بالفعل",
        },
        { status: 409 },
      );
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create new user
    const newUser = await User.create({
      fullName,
      email,
      password: hashedPassword,
      provider: "email",
      profilePicture: "",
      settings: defaultSettings,
      lastLoginAt: new Date(),
    });

    const userResponse = {
      id: newUser._id,
      fullName: newUser.fullName,
      email: newUser.email,
      profilePicture: newUser.profilePicture,
      provider: newUser.provider,
      settings: newUser.settings,
      lastLoginAt: newUser.lastLoginAt,
    };

    const response = NextResponse.json(
      {
        success: true,
        message: "مرحباً بعودتك!",
        user: userResponse,
      },
      { status: 200 },
    );

    return startSession(req, response, newUser);
  } catch (error) {
    console.error("Registration error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "حدث خطأ ما. يرجى المحاولة لاحقاً",
      },
      { status: 500 },
    );
  }
};
