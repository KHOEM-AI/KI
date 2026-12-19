// One-time patch: wires GET /api/geocode and GET /api/resolve into src/server.mjs. Safe to re-run.
import { readFileSync, writeFileSync } from "node:fs";
const f = new URL("../src/server.mjs", import.meta.url);
let s = readFileSync(f, "utf8");
if (s.includes("geo.mjs")) { console.log("already patched"); process.exit(0); }
const routesBlock = `// Geo helpers (src/geo.mjs): address -> coordinates, short Google Maps link -> coordinates.
const geoQuery = (req) => new URL(req.url ?? "/", "http://x").searchParams;
const geoRoute = (run) => async (req, res) => {
  if (!geo.allow("ki")) return send(res, 429, { error: "too many requests" });
  try { send(res, 200, await run(geoQuery(req))); }
  catch { send(res, 502, { error: "lookup failed" }); }
};
routes["GET /api/geocode"] = geoRoute((q) => { const k = String(q.get("q") || "").trim(); return geo.cached("g:" + k.toLowerCase(), () => geo.forward(k)); });
routes["GET /api/resolve"] = geoRoute((q) => { const k = String(q.get("u") || ""); return geo.cached("r:" + k, () => geo.resolveShort(k)); });

`;
const edits = [
  [`import { handleV1 } from "./v1.mjs";`, `import { handleV1 } from "./v1.mjs";\nimport * as geo from "./geo.mjs";`],
  [`// Read-only registry: serves only`, routesBlock + `// Read-only registry: serves only`],
];
for (const [a, b] of edits) {
  if (!s.includes(a)) { console.error("NOT FOUND, nothing written:", a); process.exit(1); }
  s = s.replace(a, () => b);
}
writeFileSync(f, s);
console.log("patched src/server.mjs");
