import { readFileSync, writeFileSync } from "node:fs";
const f = new URL("../src/server.mjs", import.meta.url);
let s = readFileSync(f, "utf8");
if (s.includes("scanRoute")) { console.error("already applied"); process.exit(1); }
const E = [
  ['import { startWatcher } from "./watch.mjs";', 'import { startWatcher } from "./watch.mjs";\nimport { scanRoute } from "./vision.mjs";'],
  ['"POST /api/scan": async (_req, res) => send(res, 501, { error: "AI vision not configured in KI yet" }),', '"POST /api/scan": (req, res) => scanRoute(req, res, send),'],
  ["POST /api/scan (AI vision: not configured)", "POST /api/scan (AI vision: needs ANTHROPIC_API_KEY)"],
];
for (const [a] of E) if (s.split(a).length !== 2) { console.error("FAIL: anchor not found exactly once; nothing written: " + a.slice(0, 45)); process.exit(1); }
for (const [a, b] of E) s = s.replace(a, () => b);
writeFileSync(f, s);
console.log("ok");
