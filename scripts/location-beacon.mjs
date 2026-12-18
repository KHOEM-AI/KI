// Usage: node scripts/location-beacon.mjs [--every 5] [--id termux-phone] [--once] [--provider gps|network|passive] [--url http://127.0.0.1:5001]
// Needs: pkg install termux-api  +  the Termux:API app  +  location permission.  Stop with Ctrl-C.
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseArgs, sendOnce, termuxLocation, makePost } from "../src/beacon.mjs";

const ENV_FILE = process.env.KI_ENV_FILE ?? fileURLToPath(new URL("../.env", import.meta.url));
if (existsSync(ENV_FILE)) { try { process.loadEnvFile(ENV_FILE); } catch { /* run without token */ } }

let o;
try { o = parseArgs(process.argv.slice(2), process.env); } catch (e) { console.error("error: " + e.message); process.exit(2); }

const post = makePost(o.url, process.env.KI_API_TOKEN ?? "");
const stamp = () => new Date().toLocaleTimeString();
let stop = false, timer = null, fails = 0;
process.on("SIGINT", () => { stop = true; clearTimeout(timer); console.log("\nstopped"); process.exit(0); });
process.on("SIGTERM", () => process.emit("SIGINT"));

async function cycle() {
  try {
    const r = await sendOnce({ providers: o.providers, getLocation: termuxLocation, post, id: o.id });
    fails = 0;
    console.log(`${stamp()} sent via ${r.provider}` + (r.payload.accuracy != null ? ` (±${r.payload.accuracy} m)` : ""));
  } catch (e) { fails++; console.error(`${stamp()} failed (${fails}): ${e.message}`); }
  if (o.once) process.exit(fails ? 1 : 0);
  if (!stop) timer = setTimeout(cycle, o.everyMin * 60_000);
}
console.log(`beacon: id=${o.id} every ${o.everyMin} min -> ${o.url}  (Ctrl-C to stop)`);
cycle();
