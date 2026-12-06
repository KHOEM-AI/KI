import test from "node:test";
import assert from "node:assert/strict";
import { SERVICES } from "../src/gateway.mjs";

test("mikc: only the local routes of MI-K creative are forwarded", () => {
  const s = SERVICES.mikc;
  assert.ok(s, "mikc must be in the gateway");
  const routes = s.allow.map(([m, p]) => `${m} ${p}`).sort();
  assert.deepEqual(routes, ["GET /creative-out/*", "GET /health", "POST /api/creative/world"]);
});

test("mikc: 2d and glb (they call Hugging Face) are never forwarded", () => {
  const paths = SERVICES.mikc.allow.map(([, p]) => p);
  assert.ok(!paths.some((p) => /\/creative\/(2d|glb)/.test(p)));
});
