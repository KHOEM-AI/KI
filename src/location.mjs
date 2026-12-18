// KI API: /v1/location  (plain Node, no dependencies)
// Auth is done by server.mjs (x-ki-token / x-ki-key) BEFORE this handler runs.
// POST   /v1/location                          {deviceId, lat, lng, accuracy?, ts?}
// GET    /v1/location/:deviceId                latest point
// GET    /v1/location/:deviceId/history?limit= newest first
// DELETE /v1/location/:deviceId                remove all points of a device

const MAX_BODY = 4096;
const MAX_HISTORY = 500;
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

// backing = anything with load() -> array and save(array)  (e.g. makeStore("locations"))
export function createLocationStore(backing, { maxPerDevice = MAX_HISTORY, maxTotal = 5000 } = {}) {
  const all = () => { const a = backing.load(); return Array.isArray(a) ? a : []; };
  return {
    add(deviceId, point) {
      const a = all();
      a.push({ deviceId, ...point });
      const mine = a.filter((x) => x.deviceId === deviceId);
      let out = a;
      if (mine.length > maxPerDevice) {
        const drop = new Set(mine.slice(0, mine.length - maxPerDevice));
        out = a.filter((x) => !drop.has(x));
      }
      backing.save(out.slice(-maxTotal));
    },
    history: (id, limit) => all().filter((x) => x.deviceId === id).slice(-limit).reverse().map(({ deviceId, ...p }) => p),
    latest(id) { return this.history(id, 1)[0] ?? null; },
    remove(id) {
      const a = all(); const keep = a.filter((x) => x.deviceId !== id);
      backing.save(keep);
      return keep.length !== a.length;
    },
  };
}

export function validatePoint(b) {
  if (!b || typeof b !== "object" || Array.isArray(b)) return "body must be a JSON object";
  if (typeof b.deviceId !== "string" || !ID_RE.test(b.deviceId)) return "deviceId invalid";
  if (typeof b.lat !== "number" || !(b.lat >= -90 && b.lat <= 90)) return "lat invalid";
  if (typeof b.lng !== "number" || !(b.lng >= -180 && b.lng <= 180)) return "lng invalid";
  if (b.accuracy !== undefined && b.accuracy !== null && !(typeof b.accuracy === "number" && b.accuracy >= 0)) return "accuracy invalid";
  if (b.ts !== undefined && b.ts !== null && !Number.isFinite(b.ts)) return "ts invalid";
  return null;
}

const readBody = (req) => new Promise((ok, no) => {
  let n = 0; const parts = [];
  req.on("data", (c) => { n += c.length; if (n > MAX_BODY) no(new Error("too large")); else parts.push(c); }); // keep draining so the 413 can be sent
  req.on("end", () => ok(Buffer.concat(parts).toString("utf8")));
  req.on("error", no);
});

// Same shape as the other handlers: sync, returns true when the path is ours.
export function createLocationHandler({ store, now = () => Date.now() }) {
  return function handleLocation(req, res, send) {
    const url = new URL(req.url ?? "/", "http://x");
    const m = url.pathname.replace(/\/+$/, "").match(/^\/v1\/location(?:\/([^/]+)(\/history)?)?$/);
    if (!m) return false;
    const [, id, hist] = m;

    (async () => {
      if (req.method === "POST" && !id) {
        let body;
        try { body = JSON.parse(await readBody(req)); } catch (e) {
          return send(res, e.message === "too large" ? 413 : 400, { error: e.message === "too large" ? "too large" : "bad json" });
        }
        const err = validatePoint(body);
        if (err) return send(res, 400, { error: err });
        const point = { lat: body.lat, lng: body.lng, accuracy: body.accuracy ?? null, ts: body.ts ?? now(), receivedAt: now() };
        store.add(body.deviceId, point);
        return send(res, 201, { ok: true, point });
      }
      if (id && !ID_RE.test(id)) return send(res, 400, { error: "deviceId invalid" });
      if (req.method === "GET" && id) {
        if (hist) {
          const limit = Math.min(Math.max(parseInt(url.searchParams.get("limit") ?? "50", 10) || 50, 1), MAX_HISTORY);
          return send(res, 200, { deviceId: id, points: store.history(id, limit) });
        }
        const p = store.latest(id);
        return p ? send(res, 200, { deviceId: id, point: p }) : send(res, 404, { error: "not found" });
      }
      if (req.method === "DELETE" && id && !hist) return send(res, 200, { ok: store.remove(id) });
      return send(res, 405, { error: "method not allowed" });
    })().catch((e) => send(res, 500, { error: e.message }));
    return true;
  };
}
