import type { AuthenticatedRequest } from "@/lib/middlewares/authMiddleware";

export type AuthId = { userId: string } | { guestId: string };

// Registered users are keyed by userId, visitors by their guestId cookie.
export function getAuthContext(req: AuthenticatedRequest) {
  const { userId, guestId } = req.user;
  const authId = (userId ? { userId } : { guestId }) as AuthId;
  return { userId, guestId, authId };
}

export function isOwner(
  doc: { userId?: string | null; guestId?: string | null } | null | undefined,
  authId: AuthId,
): boolean {
  if (!doc) return false;
  return "userId" in authId ? doc.userId === authId.userId : doc.guestId === authId.guestId;
}
