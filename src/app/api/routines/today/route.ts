import authMiddleware from "@/lib/middlewares/authMiddleware";
import { todayHandler } from "@/lib/handlers/routines/routines.handler";

export const GET = authMiddleware(todayHandler);
