import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export interface Config {
  /** Where the database and secret live. */
  dir: string;
  /** Signs sessions and encrypts the AI key. */
  secret: string;
  /** The https address people use, when Planium is on the internet. */
  publicUrl?: string;
  /** The header a trusted proxy puts the visitor's address in (cf-connecting-ip behind Cloudflare). */
  ipHeader?: string;
  /** The built app. */
  web?: string;
}

/** The secret comes from PLANIUM_SECRET, or is made once and kept beside the database. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const dir = env.DATA_DIR || ".data";
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const file = join(dir, "secret");
  let secret = env.PLANIUM_SECRET;
  if (!secret) {
    if (!existsSync(file)) writeFileSync(file, randomBytes(32).toString("hex"), { mode: 0o600 });
    secret = readFileSync(file, "utf8").trim();
  }
  if (secret.length < 32) throw new Error("PLANIUM_SECRET must be at least 32 characters.");
  return { dir, secret, publicUrl: env.PLANIUM_URL?.replace(/\/+$/, "") || undefined, ipHeader: env.TRUSTED_IP_HEADER?.toLowerCase() || undefined, web: env.WEB_DIST || undefined };
}
