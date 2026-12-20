// KI API (:5001) - plain Node, no dependencies.
// Routes: GET /api/healthz | GET,POST /api/colors | GET,POST /api/scans | POST /api/scan (AI vision: needs ANTHROPIC_API_KEY)
// Versioned API: /v1/... (see src/v1.mjs)
// Registry (read-only): GET /api/registry | GET /api/registry/<file name from data/index.json, without .json>
import http from "node:http";
import { existsSync, readFileSync } from "node:fs";
import { timingSafeEqual } from "node:crypto";
import { makeAccessLog } from "./accesslog.mjs";
import { fileURLToPath } from "node:url";
import { handleGateway } from "./gateway.mjs";
import { handleV1 } from "./v1.mjs";
import * as geo from "./geo.mjs";
import { createLocationStore, createLocationHandler } from "./location.mjs";
import { authorizeKey } from "./keys.mjs";
import { makeStore } from "./db.mjs";
import { handleNotify } from "./notify.mjs";
import { handleStatus } from "./status.mjs";
import { startWatcher } from "./watch.mjs";
import { scanRoute } from "./vision.mjs";

// Optional token: KI_API_TOKEN in ~/KI/.env (override file with KI_ENV_FILE). If set, every route except GET /api/healthz needs header x-ki-token.
const ENV_FILE = process.env.KI_ENV_FILE ?? fileURLToPath(new URL("../.env", import.meta.url));
if (existsSync(ENV_FILE)) { try { process.loadEnvFile(ENV_FILE); } catch { /* unreadable .env: run without token */ } }
const TOKEN = process.env.KI_API_TOKEN ?? "";
const tokenOk = (req) => {
  const a = Buffer.from(String(req.headers["x-ki-token"] ?? ""));
  const b = Buffer.from(TOKEN);
  return a.length === b.length && timingSafeEqual(a, b);
};

const HOME = process.env.HOME ?? ".";
const accessLog = makeAccessLog(HOME);
const PORT = Number(process.env.PORT ?? 5001);
const MAX_BODY = 8 * 1024 * 1024;

const colors = makeStore("colors"); // all KI data lives in one place: see src/db.mjs
const scans = makeStore("scans");
const handleLocation = createLocationHandler({ store: createLocationStore(makeStore("locations")) });

const send = (res, code, obj) => {
  res.writeHead(code, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, x-ki-token, x-ki-key",
  });
  res.end(JSON.stringify(obj));
};

const readJson = (req) => new Promise((ok, no) => {
  let n = 0; const parts = [];
  req.on("data", (c) => { n += c.length; if (n > MAX_BODY) { no(new Error("too large")); req.destroy(); } else parts.push(c); });
  req.on("end", () => { try { ok(JSON.parse(Buffer.concat(parts).toString("utf8") || "null")); } catch { no(new Error("bad json")); } });
  req.on("error", no);
});

const upsert = (st, item, limit) => {
  const a = st.load().filter((x) => x.id !== item.id);
  a.push(item);
  st.save(a.slice(-limit));
  return a.length;
};

const routes = {
  "GET /api/healthz": async (_req, res) => send(res, 200, { ok: true, service: "ki" }),
  "GET /api/colors": async (_req, res) => send(res, 200, { palettes: colors.load() }),
  "POST /api/colors": async (req, res) => {
    const p = await readJson(req);
    if (!p || typeof p.id !== "string" || p.id.length > 64 || !Array.isArray(p.cols) || p.cols.length > 64)
      return send(res, 400, { error: "bad palette" });
    send(res, 200, { ok: true, count: upsert(colors, p, 200) });
  },
  "GET /api/scans": async (_req, res) => send(res, 200, { scans: scans.load() }),
  "POST /api/scans": async (req, res) => {
    const s = await readJson(req);
    if (!s || typeof s.id !== "string" || s.id.length > 64 ||
        typeof s.counts !== "object" || s.counts === null || Array.isArray(s.counts) ||
        Object.keys(s.counts).length > 200)
      return send(res, 400, { error: "bad scan" });
    const item = { id: s.id, time: s.time ?? null, name: s.name ?? null, gps: s.gps ?? null, counts: s.counts };
    send(res, 200, { ok: true, count: upsert(scans, item, 500) });
  },
  "POST /api/scan": (req, res) => scanRoute(req, res, send),
};

// Geo helpers (src/geo.mjs): address -> coordinates, short Google Maps link -> coordinates.
const geoQuery = (req) => new URL(req.url ?? "/", "http://x").searchParams;
const geoRoute = (run) => async (req, res) => {
  if (!geo.allow("ki")) return send(res, 429, { error: "too many requests" });
  try { send(res, 200, await run(geoQuery(req))); }
  catch { send(res, 502, { error: "lookup failed" }); }
};
routes["GET /api/geocode"] = geoRoute((q) => { const k = String(q.get("q") || "").trim(); return geo.cached("g:" + k.toLowerCase(), () => geo.forward(k)); });
routes["GET /api/resolve"] = geoRoute((q) => { const k = String(q.get("u") || ""); return geo.cached("r:" + k, () => geo.resolveShort(k)); });

// Read-only registry: serves only the files listed in data/index.json (fixed route names, never a path from the URL; local/ is never exposed).
const REGISTRY_DIR = new URL("../data/", import.meta.url);
const readRegistry = (file) => JSON.parse(readFileSync(new URL(file, REGISTRY_DIR), "utf8"));
routes["GET /api/registry"] = async (_req, res) => {
  try { return send(res, 200, readRegistry("index.json")); }
  catch { return send(res, 500, { error: "registry index unreadable" }); }
};
try {
  for (const file of readRegistry("index.json").files ?? []) {
    if (!/^[a-z0-9-]+\.json$/.test(file) || file === "index.json") continue;
    routes[`GET /api/registry/${file.slice(0, -5)}`] = async (_req, res) => {
      try { return send(res, 200, readRegistry(file)); }
      catch { return send(res, 500, { error: "registry file unreadable" }); }
    };
  }
} catch { /* no registry index: only GET /api/registry reports the error */ }

http.createServer(async (req, res) => {
  const path = (req.url ?? "/").split("?")[0].replace(/\/+$/, "") || "/";
  const t0 = Date.now();
  res.on("finish", () => accessLog(req.method, path, res.statusCode, Date.now() - t0, req.kiKey?.id));
  if (req.method === "OPTIONS") return send(res, 204, {});
  if (TOKEN && !(req.method === "GET" && path === "/api/healthz") && !tokenOk(req)) {
    // Not the master token: a developer key (x-ki-key) may still be allowed, on /v1 routes of its scopes only.
    const k = authorizeKey(req.headers["x-ki-key"], path);
    if (!k.rec) return send(res, k.code, { error: k.error });
    req.kiKey = k.rec;
  }
  if (handleGateway(req, res, send, { tokenSet: Boolean(TOKEN) })) return; // /gw/<service>/...
  if (handleLocation(req, res, send)) return; // /v1/location (before handleV1)
  if (handleV1(req, res, send, { tokenSet: Boolean(TOKEN), gateway: handleGateway })) return; // /v1/...
  if (handleNotify(req, res, send) || handleStatus(req, res, send)) return; // /api/notify, /api/notifications, /api/status
  const h = routes[`${req.method} ${path}`];
  if (!h) return send(res, 404, { error: "not found" });
  try { await h(req, res); } catch (e) { send(res, e.message === "too large" ? 413 : 400, { error: e.message }); }
}).listen(PORT, "127.0.0.1", () => console.log(`KI API listening on :${PORT}`));
startWatcher(); // opt-in: KI_WATCH_SECONDS=60 in .env
