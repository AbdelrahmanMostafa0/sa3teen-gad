import authMiddleware from "@/lib/middlewares/authMiddleware";
import { subscribeHandler, unsubscribeHandler } from "@/lib/handlers/push/push.handler";

export const POST = authMiddleware(subscribeHandler);
export const DELETE = authMiddleware(unsubscribeHandler);
