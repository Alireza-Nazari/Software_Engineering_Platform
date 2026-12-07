// PLACEHOLDER. The lab has no login, so this stub always returns a user.
// A real app reads the session here (a cookie or token, for example through
// cookies() from "next/headers") and returns null when nobody is signed in.
export type SessionUser = { id: number; name: string };

export async function getSessionUser(): Promise<SessionUser | null> {
  return { id: 1, name: "Lab user" };
}

// Every action calls this first: no user, no work.
export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new Error("Unauthorized");
  return user;
}
