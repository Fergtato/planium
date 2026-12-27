import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

const files = (readdirSync("src", { recursive: true }) as string[]).filter((f) => /\.(tsx?|css)$/.test(f)).map((f) => ({ f, text: readFileSync(`src/${f}`, "utf8") }));

test("menu items use onClick: onSelect type-checks but never fires", () => {
  for (const { f, text } of files) for (const m of text.matchAll(/<MenuItem\b[^\n]*/g)) assert.ok(!/<MenuItem\b(?:(?!<MenuItem\b).)*?\bonSelect=/.test(m[0]), f);
});
test("styles use Hexium's colours, never their own", () => {
  for (const { f, text } of files) if (f.endsWith(".css")) assert.deepEqual(text.replace(/url\(#[^)]*\)/g, "").match(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/gi), null, f);
});
test("no browser dialogs, and nothing that needs https", () => {
  for (const { f, text } of files) assert.ok(!/\b(window\.)?(alert|confirm|prompt)\(["'`]|randomUUID|type="date"/.test(text.replace(/dialog\.(confirm|prompt)/g, "")), f);
});
test("controls shown on hover are also shown on touch screens", () => {
  const css = files.find((x) => x.f === "app.css")!.text.replace(/@media \(hover: hover\) \{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, "");
  assert.ok(!/:hover/.test(css), css.match(/.*:hover.*/)?.[0]);
});
