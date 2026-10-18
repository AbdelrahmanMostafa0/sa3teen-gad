import authMiddleware from "@/lib/middlewares/authMiddleware";
import { createEventHandler } from "@/lib/handlers/routines/routines.handler";

export const POST = authMiddleware(createEventHandler);
