// One-time patch: wires /v1/location into src/server.mjs. Safe to re-run.
import { readFileSync, writeFileSync } from "node:fs";
const f = new URL("../src/server.mjs", import.meta.url);
let s = readFileSync(f, "utf8");
if (s.includes("handleLocation")) { console.log("already patched"); process.exit(0); }
const edits = [
  [`import { handleV1 } from "./v1.mjs";`,
   `import { handleV1 } from "./v1.mjs";\nimport { createLocationStore, createLocationHandler } from "./location.mjs";`],
  [`const scans = makeStore("scans");`,
   `const scans = makeStore("scans");\nconst handleLocation = createLocationHandler({ store: createLocationStore(makeStore("locations")) });`],
  [`  if (handleV1(req, res, send,`,
   `  if (handleLocation(req, res, send)) return; // /v1/location (before handleV1)\n  if (handleV1(req, res, send,`],
];
for (const [a, b] of edits) {
  if (!s.includes(a)) { console.error("NOT FOUND, nothing written:", a); process.exit(1); }
  s = s.replace(a, b);
}
writeFileSync(f, s);
console.log("patched src/server.mjs");
