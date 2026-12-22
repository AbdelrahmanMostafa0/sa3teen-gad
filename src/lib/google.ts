export interface GoogleProfile {
  sub: string;
  email: string;
  name?: string;
  picture?: string;
}

/**
 * Returns the Google account behind an access token, or null if the token is
 * not good enough to sign someone in here.
 *
 * A valid token is not proof on its own: any site with a Google button gets
 * valid tokens for its visitors. Only one issued to our own client ID counts.
 */
export const verifyGoogleToken = async (
  token: string,
  clientId: string,
): Promise<GoogleProfile | null> => {
  const info = await fetch("https://oauth2.googleapis.com/tokeninfo", {
    method: "POST",
    body: new URLSearchParams({ access_token: token }),
  });
  if (!info.ok) return null;
  const { aud, sub } = await info.json();
  if (!clientId || aud !== clientId) return null;

  const response = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) return null;
  const profile = await response.json();
  // Accounts are matched by email, so it has to really belong to this person.
  if (!sub || profile.sub !== sub) return null;
  if (!profile.email || profile.email_verified !== true) return null;
  return profile;
};
