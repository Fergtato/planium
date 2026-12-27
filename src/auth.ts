import { adminClient, twoFactorClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

/** Same address, cookie sessions. A sign-in that needs a code answers `{ twoFactorRedirect: true }`. */
export const authClient = createAuthClient({ plugins: [adminClient(), twoFactorClient()] });
export const MIN_PASSWORD = 10;

export interface Me { id: string; name: string; email: string; admin: boolean; twoFactor: boolean }
export function useMe(): Me | null {
  const u = authClient.useSession().data?.user as { id: string; name: string; email: string; role?: string | null; twoFactorEnabled?: boolean | null } | undefined;
  return u ? { id: u.id, name: u.name, email: u.email, admin: u.role === "admin", twoFactor: !!u.twoFactorEnabled } : null;
}
