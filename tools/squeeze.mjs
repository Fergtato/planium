// Puts a gzipped copy beside every model, script and stylesheet, so the server sends half as much without working for it.
// Not brotli: browsers only accept that over https, and Planium is often opened at a home address.
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { promisify } from "node:util";
import { gzip } from "node:zlib";
const squeeze = promisify(gzip), files = readdirSync("dist", { recursive: true }).map((f) => `dist/${f}`).filter((f) => /\.(bin|js|css|svg)$/.test(f) && statSync(f).size > 1000);
let before = 0, after = 0;
await Promise.all(files.map(async (f) => { const raw = readFileSync(f), z = await squeeze(raw, { level: 9 }); before += raw.length; after += z.length; writeFileSync(`${f}.gz`, z); }));
console.log(`Squeezed ${files.length} files, ${(before / 1e6).toFixed(1)} MB to ${(after / 1e6).toFixed(1)} MB`);
