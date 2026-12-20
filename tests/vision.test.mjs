import test, { after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { parseItems, scanRoute } from "../src/vision.mjs";
const send = (res, s, o) => { res.writeHead(s, { "Content-Type": "application/json" }); res.end(JSON.stringify(o)); };
let env = { ANTHROPIC_API_KEY: "sk-test-SECRET" }, up = null, seen = null;
const fakeFetch = async (url, o) => { seen = { url, o }; return up(); };
const srv = http.createServer((q, s) => scanRoute(q, s, send, { get env() { return env; }, fetchFn: fakeFetch }));
await new Promise((r) => srv.listen(0, "127.0.0.1", r));
after(() => { srv.close(); srv.closeAllConnections?.(); });
const post = async (body) => {
  const r = await fetch(`http://127.0.0.1:${srv.address().port}/`, { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) });
  return { s: r.status, text: await r.text() };
};
const IMG = Buffer.from("fake-image-bytes").toString("base64");
const reply = (text) => () => ({ ok: true, status: 200, json: async () => ({ content: [{ type: "text", text }] }) });
const GOOD = reply('Here: {"items":[{"label":"Bottle","km":"ដប","count":2},{"label":"cup","km":"ពែង","count":3}],"note":"ជាប់គ្នា"}');

test("parseItems keeps clean items, merges duplicates, ignores prose and bad entries", () => {
  const p = parseItems('ok {"items":[{"label":"Bottle","km":"ដប","count":2},{"label":"bottle","count":1},{"label":"<script>","km":"x","count":3},{"label":"cup","km":"ពែង","count":0},{"label":"mango","km":"ស្វាយ","count":4.4}],"note":"ជាប់គ្នា"} bye');
  assert.deepEqual(p.items, [{ label: "bottle", km: "ដប", count: 3 }, { label: "mango", km: "ស្វាយ", count: 4 }]);
  assert.equal(p.note, "ជាប់គ្នា");
  assert.equal(parseItems("no json here"), null);
});
test("no API key: clear 503 and nothing is sent upstream", async () => {
  env = {}; seen = null;
  assert.equal((await post({ image: IMG, media_type: "image/jpeg" })).s, 503);
  assert.equal(seen, null);
  env = { ANTHROPIC_API_KEY: "sk-test-SECRET" };
});
test("bad input is refused", async () => {
  assert.equal((await post("not json")).s, 400);
  assert.equal((await post({ image: IMG, media_type: "image/gif" })).s, 400);
  assert.equal((await post({ image: "!!!", media_type: "image/jpeg" })).s, 400);
  assert.equal((await post({ media_type: "image/jpeg" })).s, 400);
});
test("good reply: items returned, key sent upstream only, never echoed back", async () => {
  up = GOOD;
  const r = await post({ image: IMG, media_type: "image/jpeg" });
  assert.equal(r.s, 200);
  const j = JSON.parse(r.text);
  assert.deepEqual(j.items, [{ label: "bottle", km: "ដប", count: 2 }, { label: "cup", km: "ពែង", count: 3 }]);
  assert.equal(j.approx, true);
  assert.ok(seen.url.includes("api.anthropic.com"));
  assert.equal(seen.o.headers["x-api-key"], "sk-test-SECRET");
  assert.ok(!r.text.includes("SECRET"));
});
test("upstream failures give 502 with a short message and no key", async () => {
  up = () => ({ ok: false, status: 500, json: async () => ({}) });
  let r = await post({ image: IMG, media_type: "image/jpeg" });
  assert.equal(r.s, 502); assert.ok(!r.text.includes("SECRET"));
  up = () => ({ ok: false, status: 401, json: async () => ({}) });
  r = await post({ image: IMG, media_type: "image/jpeg" });
  assert.equal(r.s, 502); assert.ok(r.text.includes("key"));
  up = reply("sorry, I cannot do that");
  assert.equal((await post({ image: IMG, media_type: "image/jpeg" })).s, 502);
});
test("rate limit: at most 10 calls a minute reach the AI", async () => {
  up = GOOD;
  const codes = [];
  for (let i = 0; i < 15; i++) codes.push((await post({ image: IMG, media_type: "image/jpeg" })).s);
  assert.ok(codes.includes(429));
});
