import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { parseArgs, buildPayload, sendOnce, makePost, termuxLocation } from "../src/beacon.mjs";

test("parseArgs: defaults, options and rejects bad input", () => {
  const d = parseArgs([], {});
  assert.equal(d.everyMin, 5); assert.equal(d.id, "termux-phone"); assert.deepEqual(d.providers, ["gps", "network"]);
  const o = parseArgs(["--every", "10", "--id", "my-phone", "--once", "--provider", "network", "--url", "http://127.0.0.1:5001/"], {});
  assert.equal(o.everyMin, 10); assert.equal(o.id, "my-phone"); assert.equal(o.once, true);
  assert.deepEqual(o.providers, ["network"]); assert.equal(o.url, "http://127.0.0.1:5001");
  assert.throws(() => parseArgs(["--every", "0"], {}));
  assert.throws(() => parseArgs(["--id", "ខ្មែរ"], {}));
  assert.throws(() => parseArgs(["--provider", "wifi"], {}));
  assert.throws(() => parseArgs(["--nope"], {}));
  assert.throws(() => parseArgs(["--every"], {}));
});

test("buildPayload: maps termux fields, rejects invalid", () => {
  assert.deepEqual(buildPayload({ latitude: 11.5, longitude: 104.9, accuracy: 12.4 }, "p", 7), { deviceId: "p", lat: 11.5, lng: 104.9, ts: 7, accuracy: 12 });
  assert.equal(buildPayload({ latitude: 95, longitude: 0 }, "p"), null);
  assert.equal(buildPayload({}, "p"), null);
  assert.equal(buildPayload(null, "p"), null);
});

test("sendOnce: falls back to the next provider and posts with token header", async () => {
  let got = null;
  const server = http.createServer((req, res) => {
    let b = ""; req.on("data", (c) => (b += c)); req.on("end", () => {
      got = { path: req.url, token: req.headers["x-ki-token"], body: JSON.parse(b) };
      res.writeHead(201); res.end("{}");
    });
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const url = `http://127.0.0.1:${server.address().port}`;
  const tried = [];
  const r = await sendOnce({
    providers: ["gps", "network"], id: "p", now: () => 5,
    getLocation: async (p) => { tried.push(p); if (p === "gps") throw new Error("no fix"); return { latitude: 1, longitude: 2, accuracy: 30 }; },
    post: makePost(url, "secret"),
  });
  server.close();
  assert.deepEqual(tried, ["gps", "network"]);
  assert.equal(r.provider, "network");
  assert.equal(got.path, "/v1/location"); assert.equal(got.token, "secret");
  assert.deepEqual(got.body, { deviceId: "p", lat: 1, lng: 2, ts: 5, accuracy: 30 });
});

test("sendOnce: fails when KI refuses or no provider works", async () => {
  await assert.rejects(sendOnce({ providers: ["gps"], id: "p", getLocation: async () => ({ latitude: 1, longitude: 2 }), post: async () => 401 }), /401/);
  await assert.rejects(sendOnce({ providers: ["gps", "network"], id: "p", getLocation: async () => { throw new Error("no fix"); }, post: async () => 201 }), /no fix/);
});

test("termuxLocation: reports missing termux-api and bad output", async () => {
  const enoent = (c, a, o, cb) => cb(Object.assign(new Error("x"), { code: "ENOENT" }));
  await assert.rejects(termuxLocation("gps", enoent), /pkg install termux-api/);
  const empty = (c, a, o, cb) => cb(null, "");
  await assert.rejects(termuxLocation("gps", empty), /no location/);
  const ok = (c, a, o, cb) => cb(null, '{"latitude":1,"longitude":2}');
  assert.equal((await termuxLocation("gps", ok)).latitude, 1);
});
