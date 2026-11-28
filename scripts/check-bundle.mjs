import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";
function leaked(text) {
  return [
    "COY_PRIVATE_SEED_POOL",
    "scripts/seed-data",
    "likedViewer",
    "INSERT INTO swipes",
  ].find((token) => text.includes(token));
}
assert.equal(leaked("public profile fields"), undefined);
assert.equal(
  leaked('throw Error("COY_PRIVATE_SEED_POOL")'),
  "COY_PRIVATE_SEED_POOL",
);
function scan(dir) {
  let files = 0;
  for (const item of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, item.name);
    if (item.isDirectory()) {
      files += scan(path);
      continue;
    }
    if (!/\.(js|json|map)$/.test(path)) continue;
    const marker = leaked(readFileSync(path, "utf8"));
    if (marker) throw new Error("Server-only seed or write logic in " + path);
    files++;
  }
  return files;
}
const count = scan(".next/static");
assert.ok(count > 0, "Build the production app first.");
console.log(
  "Scanned " +
    count +
    " browser assets. Private seed and write markers absent.",
);
