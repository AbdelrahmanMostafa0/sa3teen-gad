import authMiddleware from "@/lib/middlewares/authMiddleware";
import {
  createRoutineHandler,
  listRoutinesHandler,
} from "@/lib/handlers/routines/routines.handler";

export const GET = authMiddleware(listRoutinesHandler);
export const POST = authMiddleware(createRoutineHandler);
