import authMiddleware from "@/lib/middlewares/authMiddleware";
import { respondEventHandler } from "@/lib/handlers/routines/routines.handler";

export const PATCH = authMiddleware(respondEventHandler);
