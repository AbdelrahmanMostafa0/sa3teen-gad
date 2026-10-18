import authMiddleware from "@/lib/middlewares/authMiddleware";
import {
  deleteRoutineHandler,
  updateRoutineHandler,
} from "@/lib/handlers/routines/routines.handler";

export const PATCH = authMiddleware(updateRoutineHandler);
export const DELETE = authMiddleware(deleteRoutineHandler);
