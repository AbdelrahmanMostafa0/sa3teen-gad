import {
  deleteCharacter,
  putCharacter,
} from "@/lib/handlers/character/character.handler";
import authMiddleware from "@/lib/middlewares/authMiddleware";

export const PUT = authMiddleware(putCharacter);

export const DELETE = authMiddleware(deleteCharacter);
