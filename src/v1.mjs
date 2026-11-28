// KI /v1: one stable, versioned front door to KHOEM-AI. No dependencies, token required (same x-ki-token).
//  - Aliases to other modules go through the gateway, so its allowlist, loopback rule and credentials still apply.
//  - /v1/files, /v1/data and /v1/database are KI's own storage: the KI database in ~/.ki/ (src/db.mjs), never in git.
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync, readdirSync, unlinkSync, statSync, createReadStream, copyFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import { SCOPES, listKeys, createKey, revokeKey } from "./keys.mjs";
import { checkAll } from "./status.mjs";
import { makeStore, listNames, engine, location, sizeBytes, root } from "./db.mjs";
import {
  databaseHealth,
  databaseList,
  databaseFind,
  databaseGet,
  databaseInsert,
  databaseUpdate,
  databaseDelete
} from "./database.mjs";

const MB = 1024 * 1024;
const MAX_FILE = 20 * MB, MAX_FILES = 500;
const MAX_DOC = 64 * 1024, MAX_DOCS = 1000;

// v1 path -> gateway path (the method is passed through; the gateway decides what is allowed).
const EXACT = {
  "/models": "/gw/ai/api/models",
  "/chat": "/gw/ai/api/chat",
  "/search": "/gw/cidc/search",
  "/retrieve": "/gw/cidc/retrieve",
  "/translate": "/gw/lang/api/translate",
  "/languages": "/gw/lang/api/languages",
  "/math": "/gw/ei-t/v1/call",
  "/math/functions": "/gw/ei-t/v1/functions",
  "/ksv": "/gw/ksv/api", // read-only service list; master token only (no developer-key scope)
};
const PREFIX = {
  "/audio": "/gw/iqai/audio",
  "/videos": "/gw/iqai/videos",
  "/media": "/gw/iqai/media",
  "/projects": "/gw/iqai/projects",
};

const INDEX = {
  version: 1,
  routes: [
    "GET /v1", "GET /v1/models", "POST /v1/chat", "POST /v1/search", "POST /v1/retrieve",
    "POST /v1/translate", "GET /v1/languages", "POST /v1/math", "GET /v1/math/functions", "GET /v1/ksv",
    "/v1/audio/*", "/v1/videos/*", "/v1/media", "/v1/projects",
    "GET,POST /v1/files", "GET,DELETE /v1/files/<id>",
    "GET /v1/data", "GET /v1/data/<collection>", "GET,PUT,DELETE /v1/data/<collection>/<id>",
    "GET /v1/database", "GET /v1/database/health",
    "GET,POST /v1/database/<collection>", "GET,PUT,DELETE /v1/database/<collection>/<id>",
    "master token only: GET,POST /v1/keys", "DELETE /v1/keys/<id>", "GET /v1/usage", "GET /v1/system",
  ],
};

const home = () => process.env.HOME ?? ".";
const filesDir = () => `${root()}/files`; // uploaded bytes; their list (metadata) is in the database
const OLD_FILES = () => `${home()}/.ki-files`; // first version of /v1/files (before the database)
const COLLECTION = /^[a-z0-9][a-z0-9-]{0,31}$/;
const DOC_ID = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/;
const FILE_ID = /^[a-f0-9]{24}$/;

const writeAtomic = (f, data) => { writeFileSync(f + ".tmp", data); renameSync(f + ".tmp", f); };
const readJsonFile = (f, fallback) => { try { return existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : fallback; } catch { return fallback; } };

const readBody = (req, max) => new Promise((ok, no) => {
  let n = 0; const parts = [];
  req.on("data", (c) => { n += c.length; if (n > max) { no(new Error("too large")); req.destroy(); } else parts.push(c); });
  req.on("end", () => ok(Buffer.concat(parts)));
  req.on("error", no);
});
const tooBig = (req, max) => Number(req.headers["content-length"] ?? 0) > max;
const readDoc = async (req) => {
  const b = await readBody(req, MAX_DOC);
  try { return JSON.parse(b.toString("utf8") || "null"); } catch { throw new Error("bad json"); }
};

const safeName = (s) => {
  const base = String(s ?? "").split(/[\\/]/).pop().replace(/[^\w.\- ]/g, "_").replace(/^\.+/, "").slice(0, 100).trim();
  return base || "file";
};
const safeType = (s) => (/^[\w.+-]{1,60}\/[\w.+-]{1,60}$/.test(String(s ?? "")) ? String(s) : "application/octet-stream");

// ---------- /v1/files ----------
const filesMeta = makeStore("files"); // { <id>: { id, name, size, type, created } }
let migrated = false;
// One-time copy of files uploaded with the first version (~/.ki-files/<id>.bin + .json). The old folder is left as it is.
function migrateOldFiles() {
  if (migrated) return;
  migrated = true;
  const old = OLD_FILES();
  if (!existsSync(old)) return;
  const meta = filesMeta.load({});
  let changed = false;
  for (const f of readdirSync(old)) {
    const id = /^([a-f0-9]{24})\.json$/.exec(f)?.[1];
    if (!id || meta[id] || !existsSync(`${old}/${id}.bin`)) continue;
    const m = readJsonFile(`${old}/${f}`, null);
    if (!m || m.id !== id) continue;
    mkdirSync(filesDir(), { recursive: true, mode: 0o700 });
    copyFileSync(`${old}/${id}.bin`, `${filesDir()}/${id}`);
    meta[id] = { id, name: safeName(m.name), size: Number(m.size) || 0, type: safeType(m.type), created: String(m.created ?? "") };
    changed = true;
  }
  if (changed) filesMeta.save(meta);
}

async function files(req, res, send, sub, query) {
  migrateOldFiles();
  const dir = filesDir();
  if (sub === "/files") {
    if (req.method === "GET") {
      const ownerId = req.kiKey?.id;
      const items = Object.values(filesMeta.load({}))
        .filter((f) => !ownerId || f.ownerId === ownerId);
      items.sort((a, b) => String(b.created).localeCompare(String(a.created)));
      return send(res, 200, { files: items.slice(0, MAX_FILES) });
    }
    if (req.method === "POST") {
      if (tooBig(req, MAX_FILE)) { res.once("finish", () => req.destroy()); return send(res, 413, { error: "file too large (max 20 MB)" }); }
      if (Object.keys(filesMeta.load({})).length >= MAX_FILES) return send(res, 409, { error: "file store is full" });
      const body = await readBody(req, MAX_FILE);
      mkdirSync(dir, { recursive: true, mode: 0o700 });
      const id = randomBytes(12).toString("hex");
      const meta = {
        id, name: safeName(new URLSearchParams(query).get("name")), size: body.length,
        type: safeType(req.headers["content-type"]), created: new Date().toISOString(),
        ...(req.kiKey ? { ownerId: req.kiKey.id } : {}),
      };
      writeAtomic(`${dir}/${id}`, body);
      const all = filesMeta.load({});
      all[id] = meta;
      filesMeta.save(all);
      return send(res, 200, { ok: true, file: meta });
    }
    return send(res, 405, { error: "method not allowed" });
  }
  const id = sub.slice("/files/".length);
  if (!FILE_ID.test(id)) return send(res, 400, { error: "bad file id" });
  const all = filesMeta.load({});
  const meta = Object.hasOwn(all, id) ? all[id] : null;
  if (!meta || (req.kiKey && meta.ownerId !== req.kiKey.id) || !existsSync(`${dir}/${id}`))
    return send(res, 404, { error: "file not found" });
  if (req.method === "GET") {
    res.writeHead(200, {
      "Content-Type": meta.type, "Content-Length": statSync(`${dir}/${id}`).size,
      "Content-Disposition": `attachment; filename="${meta.name}"`,
      "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "sandbox",
      "Access-Control-Allow-Origin": "*",
    });
    return createReadStream(`${dir}/${id}`).on("error", () => res.destroy()).pipe(res);
  }
  if (req.method === "DELETE") {
    delete all[id];
    filesMeta.save(all);
    try { unlinkSync(`${dir}/${id}`); } catch { /* already gone */ }
    return send(res, 200, { ok: true, deleted: id });
  }
  return send(res, 405, { error: "method not allowed" });
}

// ---------- /v1/data ----------
// Every developer key has its own private data (stores "kdata-<key id>-<collection>"). The master token uses the
// shared "data-<collection>" and may open one key's data with ?ns=<key id>. A key can never choose a namespace.
function dataSpace(req, query) {
  const asked = new URLSearchParams(query).get("ns");
  if (req.kiKey) {
    if (asked !== null) throw Object.assign(new Error("a developer key cannot choose a namespace"), { status: 403 });
    return `kdata-${req.kiKey.id}-`;
  }
  if (asked === null) return "data-";
  if (!/^[a-f0-9]{8}$/.test(asked)) throw Object.assign(new Error("ns must be a key id (8 hex characters)"), { status: 400 });
  return `kdata-${asked}-`;
}

async function data(req, res, send, sub, query) {
  const space = dataSpace(req, query);
  if (sub === "/data") {
    if (req.method !== "GET") return send(res, 405, { error: "method not allowed" });
    const names = listNames(space).map((n) => n.slice(space.length)).filter((c) => COLLECTION.test(c));
    return send(res, 200, { collections: names.sort() });
  }
  const [, , c, id, extra] = sub.split("/");
  if (extra !== undefined || !COLLECTION.test(c ?? "")) return send(res, 400, { error: "bad collection name" });
  const st = makeStore(space + c);
  const load = () => { const o = st.load({}); return new Map(Object.entries(o && typeof o === "object" && !Array.isArray(o) ? o : {})); };
  const save = (m) => st.save(Object.fromEntries(m));
  if (id === undefined) {
    if (req.method !== "GET") return send(res, 405, { error: "method not allowed" });
    const items = [...load()].map(([k, v]) => ({ id: k, ...v }));
    return send(res, 200, { collection: c, count: items.length, items });
  }
  if (!DOC_ID.test(id)) return send(res, 400, { error: "bad document id" });
  const m = load();
  if (req.method === "GET") {
    if (!m.has(id)) return send(res, 404, { error: "not found" });
    return send(res, 200, { id, ...m.get(id) });
  }
  if (req.method === "PUT") {
    if (tooBig(req, MAX_DOC)) { res.once("finish", () => req.destroy()); return send(res, 413, { error: "document too large (max 64 KB)" }); }
    const doc = await readDoc(req);
    if (doc === null || typeof doc !== "object" || Array.isArray(doc)) return send(res, 400, { error: "document must be a JSON object" });
    if (!m.has(id) && m.size >= MAX_DOCS) return send(res, 409, { error: "collection is full" });
    m.set(id, { doc, updated: new Date().toISOString() });
    save(m);
    return send(res, 200, { ok: true, id });
  }
  if (req.method === "DELETE") {
    if (!m.delete(id)) return send(res, 404, { error: "not found" });
    save(m);
    return send(res, 200, { ok: true, deleted: id });
  }
  return send(res, 405, { error: "method not allowed" });
}


// ---------- /v1/database ----------
async function databaseRoute(req, res, send, sub) {
  try {
    if (sub === "/database/health") {
      if (req.method !== "GET") {
        return send(res, 405, { error: "method not allowed" });
      }
      return send(res, 200, await databaseHealth());
    }

    if (sub === "/database") {
      if (req.method !== "GET") {
        return send(res, 405, { error: "method not allowed" });
      }
      return send(res, 200, {
        service: "KI_DATABASE",
        collections: await databaseList()
      });
    }

    const parts = sub.split("/").filter(Boolean);
    if (parts.length < 2 || parts.length > 3 || parts[0] !== "database") {
      return send(res, 400, { error: "invalid database route" });
    }

    const collection = parts[1];
    const id = parts[2];

    if (!/^[a-z][a-z0-9_]{0,63}$/.test(collection)) {
      return send(res, 400, { error: "invalid collection" });
    }

    if (id === undefined) {
      if (req.method === "GET") {
        const items = await databaseFind(collection);
        return send(res, 200, {
          collection,
          count: items.length,
          items
        });
      }

      if (req.method === "POST") {
        if (tooBig(req, MAX_DOC)) {
          return send(res, 413, { error: "document too large (max 64 KB)" });
        }

        const doc = await readDoc(req);
        if (!doc || typeof doc !== "object" || Array.isArray(doc)) {
          return send(res, 400, { error: "document must be a JSON object" });
        }

        const created = await databaseInsert(collection, doc);
        return send(res, 201, { ok: true, document: created });
      }

      return send(res, 405, { error: "method not allowed" });
    }

    if (!/^[a-f0-9-]{36}$/i.test(id)) {
      return send(res, 400, { error: "invalid document id" });
    }

    if (req.method === "GET") {
      const doc = await databaseGet(collection, id);
      return doc
        ? send(res, 200, doc)
        : send(res, 404, { error: "document not found" });
    }

    if (req.method === "PUT") {
      if (tooBig(req, MAX_DOC)) {
        return send(res, 413, { error: "document too large (max 64 KB)" });
      }

      const doc = await readDoc(req);
      if (!doc || typeof doc !== "object" || Array.isArray(doc)) {
        return send(res, 400, { error: "document must be a JSON object" });
      }

      const updated = await databaseUpdate(collection, id, doc);
      return updated
        ? send(res, 200, { ok: true, document: updated })
        : send(res, 404, { error: "document not found" });
    }

    if (req.method === "DELETE") {
      const deleted = await databaseDelete(collection, id);
      return deleted
        ? send(res, 200, { ok: true, deleted: id })
        : send(res, 404, { error: "document not found" });
    }

    return send(res, 405, { error: "method not allowed" });
  } catch (error) {
    const code = error.message || "";
    const status = error.status ??
      (code === "INVALID_COLLECTION" || code === "INVALID_ID" ||
       code === "INVALID_DOCUMENT" || code === "PROTECTED_FIELD" ||
       code === "bad json" ? 400 :
       code === "DOCUMENT_TOO_LARGE" || code === "too large" ? 413 :
       code === "COLLECTION_LIMIT" ? 409 : 500);

    return send(res, status, {
      error: status === 500 ? "database error" : code
    });
  }
}

// ---------- master token only: /v1/keys, /v1/usage, /v1/system ----------
async function keysRoute(req, res, send, sub) {
  if (sub === "/keys") {
    if (req.method === "GET") return send(res, 200, { scopes: SCOPES, keys: listKeys() });
    if (req.method === "POST") {
      const doc = await readDoc(req);
      const r = createKey(doc?.name, doc?.scopes);
      return send(res, 200, { ok: true, ...r, note: "save this key now; it is not shown again" });
    }
    return send(res, 405, { error: "method not allowed" });
  }
  const id = sub.slice("/keys/".length);
  if (!/^[a-f0-9]{8}$/.test(id)) return send(res, 400, { error: "bad key id" });
  if (req.method !== "DELETE") return send(res, 405, { error: "method not allowed" });
  return revokeKey(id) ? send(res, 200, { ok: true, revoked: id }) : send(res, 404, { error: "key not found" });
}

// Groups paths so the statistics stay short: ids become :id, gateway paths become /gw/<service>/*.
const routeName = (p) => {
  if (/^\/v1\/files\/[a-f0-9]{24}$/.test(p)) return "/v1/files/:id";
  if (/^\/v1\/data\/[^/]+\/[^/]+$/.test(p)) return "/v1/data/:collection/:id";
  if (/^\/v1\/data\/[^/]+$/.test(p)) return "/v1/data/:collection";
  if (/^\/v1\/database\/[^/]+\/[^/]+$/.test(p)) return "/v1/database/:collection/:id";
  if (/^\/v1\/database\/[^/]+$/.test(p) && p !== "/v1/database/health") return "/v1/database/:collection";
  if (/^\/v1\/keys\/[^/]+$/.test(p)) return "/v1/keys/:id";
  const g = /^\/gw\/([a-z0-9-]+)\//.exec(p);
  return g ? `/gw/${g[1]}/*` : p;
};

function usage(res, send, query) {
  const days = Math.min(30, Math.max(1, Number(new URLSearchParams(query).get("days")) || 1));
  const since = Date.now() - days * 86_400_000;
  const base = `${home()}/.ki-access.jsonl`;
  const rows = [];
  for (const f of [base + ".1", base]) {
    if (!existsSync(f)) continue;
    for (const line of readFileSync(f, "utf8").split("\n")) {
      if (!line) continue;
      try { const r = JSON.parse(line); if (Date.parse(r.t) >= since) rows.push(r); } catch { /* skip a broken line */ }
    }
  }
  const count = (map, k) => map.set(k, (map.get(k) ?? 0) + 1);
  const status = new Map(), routes = new Map(), byKey = new Map(), perDay = new Map();
  let ms = 0;
  for (const r of rows) {
    count(status, `${Math.floor(Number(r.s) / 100)}xx`);
    count(routes, `${r.m} ${routeName(String(r.p))}`);
    if (r.k) count(byKey, r.k);
    count(perDay, String(r.t).slice(0, 10));
    ms += Number(r.ms) || 0;
  }
  const names = new Map(listKeys().map((k) => [k.id, k.name]));
  const top = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n);
  send(res, 200, {
    days, since: new Date(since).toISOString(), total: rows.length, avg_ms: rows.length ? Math.round(ms / rows.length) : 0,
    status: Object.fromEntries(status),
    routes: top(routes, 20).map(([route, n]) => ({ route, count: n })),
    keys: top(byKey, 20).map(([id, n]) => ({ id, name: names.get(id) ?? null, count: n })),
    per_day: [...perDay].sort().map(([day, n]) => ({ day, count: n })),
  });
}

async function system(res, send, query) {
  const pkg = readJsonFile(fileURLToPath(new URL("../package.json", import.meta.url)), {});
  const k = listKeys();
  const out = {
    service: "ki", version: pkg.version ?? null, node: process.version,
    uptime_s: Math.round(process.uptime()), port: Number(process.env.PORT ?? 5001),
    keys: { active: k.filter((x) => !x.revoked).length, revoked: k.filter((x) => x.revoked).length },
    storage: {
      engine: engine(), location: location(), bytes: sizeBytes(),
      files: Object.keys(filesMeta.load({})).length,
      collections: listNames("data-").length + listNames("kdata-").length,
    },
  };
  if (new URLSearchParams(query).get("services") === "1") {
    const list = await checkAll();
    out.services = { summary: list.reduce((a, s) => ({ ...a, [s.state]: (a[s.state] ?? 0) + 1 }), {}), list: list.map((s) => ({ id: s.id, state: s.state })) };
  }
  send(res, 200, out);
}

// Returns true when the request belongs to /v1 (it then answers it). `gateway` is handleGateway.
export function handleV1(req, res, send, { tokenSet, gateway }) {
  const url = req.url ?? "/";
  const q = url.indexOf("?");
  const path = (q < 0 ? url : url.slice(0, q)).replace(/\/+$/, "") || "/";
  const query = q < 0 ? "" : url.slice(q);
  if (path !== "/v1" && !path.startsWith("/v1/")) return false;
  if (!tokenSet) { send(res, 503, { error: "/v1 needs KI_API_TOKEN in ~/KI/.env" }); return true; }
  const sub = path.slice(3) || "/";

  if (sub === "/") {
    send(res, req.method === "GET" ? 200 : 405, req.method === "GET" ? INDEX : { error: "method not allowed" });
    return true;
  }
  if (Object.hasOwn(EXACT, sub)) { req.url = EXACT[sub] + query; return gateway(req, res, send, { tokenSet }); }
  for (const [p, target] of Object.entries(PREFIX)) {
    if (sub === p || sub.startsWith(p + "/")) { req.url = target + sub.slice(p.length) + query; return gateway(req, res, send, { tokenSet }); }
  }

  const adminRoute = sub === "/keys" || sub.startsWith("/keys/") || sub === "/usage" || sub === "/system" || sub === "/database" || sub.startsWith("/database/");
  if (adminRoute && req.kiKey) { send(res, 403, { error: "master token required" }); return true; }
  const own = sub === "/keys" || sub.startsWith("/keys/") ? () => keysRoute(req, res, send, sub)
    : sub === "/usage" ? async () => (req.method === "GET" ? usage(res, send, query) : send(res, 405, { error: "method not allowed" }))
    : sub === "/system" ? async () => (req.method === "GET" ? system(res, send, query) : send(res, 405, { error: "method not allowed" }))
    : sub === "/database" || sub.startsWith("/database/") ? () => databaseRoute(req, res, send, sub)
    : sub === "/files" || sub.startsWith("/files/") ? () => files(req, res, send, sub, query)
    : sub === "/data" || sub.startsWith("/data/") ? () => data(req, res, send, sub, query)
    : null;
  if (!own) { send(res, 404, { error: "unknown /v1 route" }); return true; }
  own().catch((e) => {
    if (res.headersSent) return res.destroy();
    const known = e.status || e.message === "too large" || e.message === "bad json";
    send(res, e.status ?? (e.message === "too large" ? 413 : e.message === "bad json" ? 400 : 500), { error: known ? e.message : "storage error" });
  });
  return true;
}
