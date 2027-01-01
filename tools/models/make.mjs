// Makes the 3D models with Blender: node tools/models/make.mjs [id ...]. With no ids, all of them.
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { availableParallelism, tmpdir } from "node:os";
import { join } from "node:path";
import { CATALOGUE } from "../../src/catalogue/index.ts";

const here = import.meta.dirname, out = join(here, "../../public/models"), dir = mkdtempSync(join(tmpdir(), "planium-models-")), sizes = join(dir, "sizes.json");
mkdirSync(out, { recursive: true });
writeFileSync(sizes, JSON.stringify(Object.fromEntries(CATALOGUE.map((d) => [d.id, [d.w, d.d, d.h]]))));
const ids = process.argv.slice(2), all = ids.length ? ids : CATALOGUE.map((d) => d.id), n = Math.min(all.length, Math.max(1, availableParallelism() - 4), 12);
const unknown = all.filter((i) => !CATALOGUE.some((d) => d.id === i));
if (unknown.length) { console.error(`Not in the library: ${unknown.join(", ")}`); process.exit(1); }
const run = (list) => new Promise((done) => execFile("blender", ["--background", "--factory-startup", "--python", join(here, "build.py"), "--", sizes, out, ...list], { maxBuffer: 1e8 }, (error, a, b) => { console.log((a + b).split("\n").filter((l) => !/^(Blender |$)/.test(l)).join("\n")); done(!error); }));
const ok = await Promise.all(Array.from({ length: n }, (_, k) => run(all.filter((_, i) => i % n === k))));
rmSync(dir, { recursive: true });
// What there is, with a fingerprint so a browser never keeps an old one.
const list = readdirSync(out).filter((f) => f.endsWith(".bin")).sort().filter((f) => { const known = CATALOGUE.some((d) => `${d.id}.bin` === f); if (!known) rmSync(join(out, f)); return known; });
writeFileSync(join(here, "../../src/catalogue/models.ts"), `/** Made by tools/models/make.mjs: which items have a model, and its fingerprint. */\nexport const MODELS: Record<string, string> = {\n${list.map((f) => `  "${f.slice(0, -4)}": "${createHash("sha256").update(readFileSync(join(out, f))).digest("hex").slice(0, 8)}",`).join("\n")}\n};\n`);
process.exit(ok.every(Boolean) ? 0 : 1);
