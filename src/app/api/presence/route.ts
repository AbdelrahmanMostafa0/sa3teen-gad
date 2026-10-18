import authMiddleware from "@/lib/middlewares/authMiddleware";
import { presenceHandler } from "@/lib/handlers/push/push.handler";

export const POST = authMiddleware(presenceHandler);
