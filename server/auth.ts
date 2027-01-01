import type { DatabaseSync } from "node:sqlite";
import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { getMigrations } from "better-auth/db/migration";
import { admin, twoFactor } from "better-auth/plugins";
import type { Config } from "./config.ts";

/** Tighter limits where passwords and codes are guessed. Per visitor, per minute. */
const strict = (max: number) => ({ window: 60, max });

export const countUsers = (db: DatabaseSync) => (db.prepare('SELECT count(*) AS n FROM "user"').get() as { n: number }).n;

/** Whether a request came through a tunnel or proxy, and so perhaps from the internet. */
export const throughProxy = (h: Headers, config: Config) =>
  ["cf-connecting-ip", "cf-ray", "x-forwarded-for", "forwarded", config.ipHeader].some((name) => !!name && !!h.get(name));

/**
 * Accounts and sessions, set up as in Cortex: the first account is the admin,
 * then sign-up closes and the admin adds people.
 */
export function createAuth(db: DatabaseSync, config: Config) {
  return betterAuth({
    database: db,
    secret: config.secret,
    baseURL: config.publicUrl,
    basePath: "/api/auth",
    telemetry: { enabled: false },
    // With no public address set (home network), accept the address the request came to.
    trustedOrigins: (request) => [...(config.publicUrl ? [config.publicUrl] : []), ...(request ? [new URL(request.url).origin] : [])],
    emailAndPassword: { enabled: true, minPasswordLength: 10, maxPasswordLength: 128 },
    rateLimit: {
      enabled: true, storage: "memory", window: 60, max: 120,
      customRules: {
        "/sign-in/email": strict(5), "/sign-up/email": strict(3), "/change-password": strict(5),
        "/two-factor/verify-totp": strict(5), "/two-factor/verify-backup-code": strict(5), "/two-factor/enable": strict(5), "/two-factor/disable": strict(5),
      },
    },
    advanced: {
      database: { validateSchema: false },
      // Browsers drop Secure cookies on plain http, so they're only used with an https address.
      useSecureCookies: config.publicUrl?.startsWith("https://") ?? false,
      // The server puts the visitor's real address here itself (app.ts), so it can't be faked from outside.
      ipAddress: { ipAddressHeaders: ["x-planium-ip"] },
    },
    plugins: [admin({ bannedUserMessage: "This account is turned off. Ask the admin." }), twoFactor({ issuer: "Planium" })],
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path !== "/sign-up/email") return;
        if (countUsers(db) > 0) throw new APIError("FORBIDDEN", { message: "Sign-up is closed. Ask the admin for an account." });
        // The first account is the admin, so it can't be made through a public tunnel or proxy.
        if (ctx.headers && throughProxy(ctx.headers, config))
          throw new APIError("FORBIDDEN", { message: "Create the admin account from your home network, at Planium's own address and port." });
      }),
    },
    databaseHooks: {
      user: {
        create: { before: async (user) => ({ data: countUsers(db) === 0 ? { ...user, role: "admin" } : user }) },
        delete: {
          after: async (user) => {
            db.prepare("DELETE FROM plans WHERE user_id = ?").run(user.id);
            db.prepare("DELETE FROM items WHERE user_id = ?").run(user.id);
            db.prepare("DELETE FROM agent_keys WHERE user_id = ?").run(user.id);
          },
        },
      },
    },
  });
}

export type Auth = ReturnType<typeof createAuth>;

export async function migrateAuth(auth: Auth): Promise<void> {
  const { runMigrations, toBeCreated, toBeAdded } = await getMigrations(auth.options);
  if (toBeCreated.length || toBeAdded.length) await runMigrations();
}
