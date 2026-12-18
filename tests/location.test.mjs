import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { createLocationStore, createLocationHandler, validatePoint } from "../src/location.mjs";

const send = (res, code, obj) => { res.writeHead(code, { "Content-Type": "application/json" }); res.end(JSON.stringify(obj)); };
const memory = () => { let d = []; return { load: () => d, save: (a) => { d = a; } }; };

async function start(opts) {
  const store = createLocationStore(memory(), opts);
  const handle = createLocationHandler({ store });
  const server = http.createServer((req, res) => { if (!handle(req, res, send)) send(res, 404, {}); });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = (path, { method = "GET", body } = {}) => fetch(base + path, {
    method, headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
  return { call, close: () => server.close() };
}

test("non-location paths are not handled", async () => {
  const s = await start();
  assert.equal((await s.call("/v1/other")).status, 404);
  s.close();
});

test("post then get latest", async () => {
  const s = await start();
  const r = await s.call("/v1/location", { method: "POST", body: { deviceId: "phone1", lat: 11.55, lng: 104.92, accuracy: 12 } });
  assert.equal(r.status, 201);
  const g = await (await s.call("/v1/location/phone1")).json();
  assert.equal(g.point.lat, 11.55);
  assert.equal(g.point.deviceId, undefined);
  s.close();
});

test("history newest first, limited, per-device cap", async () => {
  const s = await start({ maxPerDevice: 4 });
  for (let i = 0; i < 6; i++) await s.call("/v1/location", { method: "POST", body: { deviceId: "d", lat: i, lng: 0, ts: i } });
  await s.call("/v1/location", { method: "POST", body: { deviceId: "e", lat: 50, lng: 0 } });
  const h = await (await s.call("/v1/location/d/history?limit=3")).json();
  assert.deepEqual(h.points.map((p) => p.lat), [5, 4, 3]);
  const all = await (await s.call("/v1/location/d/history?limit=100")).json();
  assert.equal(all.points.length, 4);
  assert.equal((await (await s.call("/v1/location/e")).json()).point.lat, 50);
  s.close();
});

test("validation errors", async () => {
  assert.ok(validatePoint({ deviceId: "a", lat: 91, lng: 0 }));
  assert.ok(validatePoint({ deviceId: "bad id!", lat: 0, lng: 0 }));
  assert.equal(validatePoint({ deviceId: "a", lat: 0, lng: 0 }), null);
  const s = await start();
  assert.equal((await s.call("/v1/location", { method: "POST", body: "{oops" })).status, 400);
  assert.equal((await s.call("/v1/location", { method: "POST", body: { deviceId: "a", lat: 200, lng: 0 } })).status, 400);
  assert.equal((await s.call("/v1/location", { method: "POST", body: "x".repeat(5000) })).status, 413);
  s.close();
});

test("unknown device 404, delete removes only that device", async () => {
  const s = await start();
  assert.equal((await s.call("/v1/location/none")).status, 404);
  await s.call("/v1/location", { method: "POST", body: { deviceId: "x", lat: 1, lng: 1 } });
  await s.call("/v1/location", { method: "POST", body: { deviceId: "y", lat: 2, lng: 2 } });
  assert.equal((await (await s.call("/v1/location/x", { method: "DELETE" })).json()).ok, true);
  assert.equal((await s.call("/v1/location/x")).status, 404);
  assert.equal((await s.call("/v1/location/y")).status, 200);
  s.close();
});
