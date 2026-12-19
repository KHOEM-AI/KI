import test from "node:test";
import assert from "node:assert/strict";
import { forward, resolveShort, ipCity } from "../src/geo.mjs";

test("forward rejects an empty query without a network call", async () => {
  assert.equal((await forward("   ")).error, "empty query");
});

test("resolveShort only follows https Google Maps hosts", async () => {
  assert.equal((await resolveShort("https://evil.example/x")).error, "host not allowed");
  assert.equal((await resolveShort("http://maps.app.goo.gl/x")).error, "host not allowed");
  assert.equal((await resolveShort("not a url")).error, "bad url");
});

test("resolveShort reads coordinates already present in a Google Maps URL", async () => {
  const r = await resolveShort("https://www.google.com/maps/place/X/@11.5696,104.9211,17z");
  assert.deepEqual([r.lat, r.lon], [11.5696, 104.9211]);
});

test("ipCity refuses private addresses", async () => {
  assert.equal((await ipCity("192.168.1.5")).error, "private or local IP");
  assert.equal((await ipCity("127.0.0.1")).error, "private or local IP");
});
