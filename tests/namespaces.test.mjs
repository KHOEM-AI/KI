import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const KI = 5961;
const TOKEN = "ki-namespaces-master";
const home = mkdtempSync(join(tmpdir(), "ki-ns-"));
let proc;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

before(async () => {
  const apis = join(home, "apis.json");
  writeFileSync(apis, JSON.stringify({ apis: [] }));
  proc = spawn("node", ["src/server.mjs"], {
    env: { ...process.env, HOME: home, PORT: String(KI), KI_ENV_FILE: "/nonexistent", KI_APIS_FILE: apis, KI_API_TOKEN: TOKEN },
    stdio: "ignore",
  });
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(`http://127.0.0.1:${KI}/api/healthz`)).ok) return; } catch { /* not up yet */ }
    await wait(100);
  }
  throw new Error("KI did not start");
});
after(() => { proc?.kill(); rmSync(home, { recursive: true, force: true }); });

const call = (headers, method, path, body, raw = false) => fetch(`http://127.0.0.1:${KI}${path}`, {
  method,
  headers: { ...(body === undefined || raw ? {} : { "Content-Type": "application/json" }), ...headers },
  body: body === undefined ? undefined : raw ? body : JSON.stringify(body),
});
const master = (m, p, b, raw) => call({ "x-ki-token": TOKEN }, m, p, b, raw);
const as = (key) => (m, p, b, raw) => call({ "x-ki-key": key }, m, p, b, raw);
const make = async (name) => (await master("POST", "/v1/keys", { name, scopes: ["data", "files"] })).json();

let A, B, a, b;
test("two keys with data and files scopes", async () => {
  A = await make("app-a"); B = await make("app-b");
  a = as(A.key); b = as(B.key);
  assert.match(A.record.id, /^[a-f0-9]{8}$/);
  assert.notEqual(A.record.id, B.record.id);
});

test("data: each key has its own private collections", async () => {
  assert.equal((await a("PUT", "/v1/data/notes/n1", { t: "A" })).status, 200);
  assert.equal((await b("GET", "/v1/data/notes/n1")).status, 404);
  assert.equal((await (await b("GET", "/v1/data/notes")).json()).count, 0);
  assert.deepEqual((await (await b("GET", "/v1/data")).json()).collections, []);
  assert.deepEqual((await (await a("GET", "/v1/data")).json()).collections, ["notes"]);
  assert.equal((await b("PUT", "/v1/data/notes/n1", { t: "B" })).status, 200); // same names, no clash
  assert.equal((await (await a("GET", "/v1/data/notes/n1")).json()).doc.t, "A");
  assert.equal((await (await b("GET", "/v1/data/notes/n1")).json()).doc.t, "B");
  assert.equal((await b("DELETE", "/v1/data/notes/n1")).status, 200);
  assert.equal((await (await a("GET", "/v1/data/notes/n1")).json()).doc.t, "A"); // B's delete did not touch A
});

test("data: the master token has its own shared space and can open a key's with ?ns=", async () => {
  assert.equal((await master("PUT", "/v1/data/notes/n1", { t: "M" })).status, 200);
  assert.equal((await (await master("GET", "/v1/data/notes/n1")).json()).doc.t, "M");
  assert.equal((await (await a("GET", "/v1/data/notes/n1")).json()).doc.t, "A");
  assert.deepEqual((await (await master("GET", "/v1/data")).json()).collections, ["notes"]);
  const viaNs = await (await master("GET", `/v1/data/notes/n1?ns=${A.record.id}`)).json();
  assert.equal(viaNs.doc.t, "A");
  assert.equal((await (await master("GET", `/v1/data/notes?ns=${B.record.id}`)).json()).count, 0); // B deleted its only document
  assert.equal((await (await master("GET", `/v1/data/notes?ns=${A.record.id}`)).json()).count, 1);
});

test("data: a key cannot choose a namespace; a bad ns is 400", async () => {
  assert.equal((await a("GET", `/v1/data?ns=${B.record.id}`)).status, 403);
  assert.equal((await a("GET", `/v1/data/notes/n1?ns=${A.record.id}`)).status, 403);
  assert.equal((await master("GET", "/v1/data?ns=zz")).status, 400);
  assert.equal((await master("GET", "/v1/data?ns=ABCDEF12")).status, 400);
  assert.equal((await master("GET", "/v1/data?ns=../../x")).status, 400);
});

test("files: a key sees, downloads and deletes only its own files", async () => {
  let r = await a("POST", "/v1/files?name=a.txt", "A-bytes", true);
  assert.equal(r.status, 200);
  const fa = (await r.json()).file;
  assert.equal((await (await b("GET", "/v1/files")).json()).files.length, 0);
  assert.equal((await b("GET", "/v1/files/" + fa.id)).status, 404);
  assert.equal((await b("DELETE", "/v1/files/" + fa.id)).status, 404);
  assert.equal(await (await a("GET", "/v1/files/" + fa.id)).text(), "A-bytes");
  assert.equal((await (await a("GET", "/v1/files")).json()).files.length, 1);
  // the master token sees every file, but a key does not see the master's
  const mf = (await (await master("POST", "/v1/files?name=m.txt", "M-bytes", true)).json()).file;
  assert.equal((await a("GET", "/v1/files/" + mf.id)).status, 404);
  assert.equal((await (await master("GET", "/v1/files")).json()).files.length, 2);
  assert.equal(await (await master("GET", "/v1/files/" + fa.id)).text(), "A-bytes");
  assert.equal((await a("DELETE", "/v1/files/" + fa.id)).status, 200);
});

test("revoking a key keeps its data for the master; a revoked key is refused", async () => {
  assert.equal((await master("DELETE", "/v1/keys/" + A.record.id)).status, 200);
  assert.equal((await a("GET", "/v1/data")).status, 401);
  assert.equal((await (await master("GET", `/v1/data/notes/n1?ns=${A.record.id}`)).json()).doc.t, "A");
});

test("system status counts every collection (shared and per key)", async () => {
  const s = await (await master("GET", "/v1/system")).json();
  assert.ok(s.storage.collections >= 3, JSON.stringify(s.storage));
});
