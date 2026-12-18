// Location beacon: reads GPS via Termux:API and POSTs it to KI /v1/location.
// Only runs while you start it yourself (scripts/location-beacon.mjs). Plain Node, no dependencies.
import { execFile } from "node:child_process";

const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

export function parseArgs(argv, env = {}) {
  const o = {
    url: env.KI_URL || "http://127.0.0.1:5001",
    id: env.KI_DEVICE_ID || "termux-phone",
    everyMin: 5,
    once: false,
    providers: ["gps", "network"],
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const val = () => { if (i + 1 >= argv.length) throw new Error(`missing value for ${a}`); return argv[++i]; };
    if (a === "--once") o.once = true;
    else if (a === "--every") o.everyMin = Number(val());
    else if (a === "--id") o.id = val();
    else if (a === "--url") o.url = val();
    else if (a === "--provider") { const p = val(); if (!["gps", "network", "passive"].includes(p)) throw new Error("provider must be gps, network or passive"); o.providers = [p]; }
    else throw new Error(`unknown option ${a}`);
  }
  if (!(o.everyMin >= 1 && o.everyMin <= 1440)) throw new Error("--every must be 1..1440 minutes");
  if (!ID_RE.test(o.id)) throw new Error("--id may only use letters, digits, _ and - (max 64)");
  if (!/^https?:\/\/[^\s/]+$/.test(o.url.replace(/\/+$/, ""))) throw new Error("--url must look like http://127.0.0.1:5001");
  o.url = o.url.replace(/\/+$/, "");
  return o;
}

export function buildPayload(loc, id, now = Date.now()) {
  const lat = Number(loc?.latitude), lng = Number(loc?.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  const p = { deviceId: id, lat, lng, ts: now };
  if (Number.isFinite(Number(loc.accuracy)) && Number(loc.accuracy) >= 0) p.accuracy = Math.round(Number(loc.accuracy));
  return p;
}

export function termuxLocation(provider, run = execFile) {
  return new Promise((ok, no) => {
    run("termux-location", ["-p", provider, "-r", "once"], { timeout: 25000 }, (err, stdout) => {
      if (err) return no(new Error(`termux-location ${provider}: ${err.code === "ENOENT" ? "not installed (pkg install termux-api)" : err.message}`));
      try { ok(JSON.parse(stdout)); } catch { no(new Error(`termux-location ${provider}: no location (is GPS on and permission granted?)`)); }
    });
  });
}

// One cycle: try each provider until one gives a valid point, then POST it.
export async function sendOnce({ providers, getLocation, post, id, now = Date.now }) {
  let lastErr = null;
  for (const p of providers) {
    try {
      const payload = buildPayload(await getLocation(p), id, now());
      if (!payload) { lastErr = new Error(`${p}: invalid location`); continue; }
      const status = await post(payload);
      if (status !== 201) throw new Error(`KI answered ${status}`);
      return { provider: p, payload };
    } catch (e) { lastErr = e; }
  }
  throw lastErr ?? new Error("no provider");
}

export const makePost = (url, token, f = fetch) => async (payload) => {
  const r = await f(url + "/v1/location", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(token ? { "x-ki-token": token } : {}) },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(10000),
  });
  return r.status;
};
