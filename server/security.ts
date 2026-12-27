import type { MiddlewareHandler } from "hono";
import type { Config } from "./config.ts";

/** The page may only load from, and talk to, its own address. */
const CSP = [
  "default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "font-src 'self' data:",
  "connect-src 'self' blob: data:", "worker-src 'self' blob:", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'",
].join("; ");

export const headers = (): MiddlewareHandler => async (c, next) => {
  await next();
  const h = c.res.headers;
  h.set("x-content-type-options", "nosniff");
  h.set("referrer-policy", "same-origin");
  h.set("x-frame-options", "DENY");
  h.set("cross-origin-opener-policy", "same-origin");
  h.set("permissions-policy", "camera=(), microphone=(), geolocation=(), payment=(), usb=()");
  h.set("x-robots-tag", "noindex, nofollow");
  if (c.req.path.startsWith("/api/")) h.set("cache-control", "no-store");
  if ((h.get("content-type") ?? "").startsWith("text/html")) h.set("content-security-policy", CSP);
};

/** On the public address plain http is never served, so a password can't be typed into a page that came over it. */
export function httpsOnly(config: Config): MiddlewareHandler {
  const pub = config.publicUrl ? new URL(config.publicUrl) : null;
  if (pub?.protocol !== "https:") return async (_c, next) => next();
  return async (c, next) => {
    if ((c.req.header("host") ?? "").toLowerCase() !== pub.host) return next();
    if ((c.req.header("x-forwarded-proto") ?? "").toLowerCase() === "http") {
      const u = new URL(c.req.url);
      return c.req.method === "GET" ? c.redirect(pub.origin + u.pathname + u.search, 301) : c.json({ error: "Use https." }, 403);
    }
    await next();
    c.res.headers.set("strict-transport-security", "max-age=31536000");
  };
}

/** A write must come from Planium's own page. */
export function originCheck(config: Config): MiddlewareHandler {
  return async (c, next) => {
    if (["GET", "HEAD", "OPTIONS"].includes(c.req.method)) return next();
    const site = c.req.header("sec-fetch-site");
    if (site && site !== "same-origin" && site !== "none") return c.json({ error: "Cross-site request refused." }, 403);
    const origin = c.req.header("origin");
    if (!origin) return next();
    const host = c.req.header("host");
    const ok = origin === config.publicUrl || (host && (origin === `http://${host}` || origin === `https://${host}`));
    return ok ? next() : c.json({ error: "Cross-site request refused." }, 403);
  };
}
