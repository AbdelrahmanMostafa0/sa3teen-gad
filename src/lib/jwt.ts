import jwt from "jsonwebtoken";
import { env } from "./env";

export interface JWTPayload {
  userId: string;
  email: string;
  fullName: string;
}

export function generateToken(payload: JWTPayload): string {
  return jwt.sign(payload, env().JWT_SECRET, {
    expiresIn: "30d",
  });
}

export function verifyToken(token: string): JWTPayload | null {
  try {
    const decoded = jwt.verify(token, env().JWT_SECRET);
    return decoded as JWTPayload;
  } catch (error) {
    console.error("JWT verification failed:", error);
    return null;
  }
}

export function decodeToken(token: string): JWTPayload | null {
  try {
    const decoded = jwt.decode(token);
    return decoded as JWTPayload;
  } catch (error) {
    console.error("JWT decode failed:", error);
    return null;
  }
}
