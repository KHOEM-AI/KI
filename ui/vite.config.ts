import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { homedir } from "node:os";
import { join } from "node:path";

// Values from ../.env are read server-side only: never bundled, never committed.
function readEnv(name: string): string {
  try {
    const envPath = fileURLToPath(new URL("../.env", import.meta.url));
    const line = readFileSync(envPath, "utf8").split("\n").find((l) => l.startsWith(name + "="));
    return line ? line.slice(name.length + 1).trim().replace(/^["']|["']$/g, "") : "";
  } catch {
    return "";
  }
}

const token = readEnv("KI_API_TOKEN");
const KI = "http://127.0.0.1:5001";

// CIDC keeps its token outside git in ~/.cidc_env (export CIDC_TOKEN=...). Read here, server-side only.
function readCidcToken(): string {
  try {
    const line = readFileSync(join(homedir(), ".cidc_env"), "utf8")
      .split("\n").map((l) => l.trim().replace(/^export\s+/, ""))
      .find((l) => l.startsWith("CIDC_TOKEN="));
    return line ? line.slice("CIDC_TOKEN=".length).trim().replace(/^["']|["']$/g, "") : "";
  } catch {
    return "";
  }
}

// /p/<name>/... -> http://127.0.0.1:<port>/...
const OTHERS: Record<string, number> = {
  ai: 8787, mik: 8788, iqai: 8799, khoem: 8790, cidc: 8800, eit: 3100, ksv: 3000, gw: 4000, cai: 5181, db: 8088,
  "ui-ksv": 5173, "ui-ai": 5175, "ui-3d": 5176, "ui-vth": 5177,
  "ui-eit": 5178, "ui-cai": 5180, "ui-kei": 5182, "ui-cidc": 5190
};

// Credentials the services ask for (see data/apis.json: auth, auth_header, env_key). Added here, on the server,
// so the API Center can check the protected GET routes. They are added only to a same-origin GET from this UI:
// other web pages and every POST/PUT/DELETE get nothing. KSV (/p/ksv) is not listed: it needs the user's own login.
const bearer = (v: string) => (v ? "Bearer " + v : "");
const CREDS: Record<string, [string, string]> = {
  ai: ["x-api-key", readEnv("KHOEM_API_KEY")],
  iqai: ["authorization", bearer(readEnv("IQAI_TOKEN"))],
  gw: ["x-gateway-token", readEnv("KSV_GATEWAY_TOKEN")],
  cidc: ["authorization", bearer(readCidcToken())]
};
const OWN = ["http://localhost:5179", "http://127.0.0.1:5179"];
const ownGet = (req: { method?: string; headers: Record<string, string | string[] | undefined> }) => {
  const site = req.headers["sec-fetch-site"]; // browsers always send it; curl on this phone does not
  const origin = req.headers.origin;
  return req.method === "GET" && (site === undefined || site === "same-origin" || site === "none") &&
    (origin === undefined || OWN.includes(String(origin)));
};

// The KI token is added only to a GET that comes from this page itself.
// Another web page, and every POST/PUT/DELETE, gets no token and KI answers 401.
const withKiToken = (px: any) =>
  px.on("proxyReq", (pr: any, req: any) => { if (token && ownGet(req)) pr.setHeader("x-ki-token", token); });

const proxy: Record<string, any> = {
  "/api": { target: KI, changeOrigin: true, configure: withKiToken },
  "/v1": { target: KI, changeOrigin: true, configure: withKiToken },
  "/gw": { target: KI, changeOrigin: true, configure: withKiToken }
};
for (const [k, port] of Object.entries(OTHERS)) {
  const cred = CREDS[k];
  proxy[`/p/${k}`] = {
    target: `http://127.0.0.1:${port}`,
    changeOrigin: true,
    rewrite: (p: string) => p.replace(new RegExp(`^/p/${k}`), "") || "/",
    ...(cred && cred[1]
      ? { configure: (px: any) => px.on("proxyReq", (pr: any, req: any) => { if (ownGet(req)) pr.setHeader(cred[0], cred[1]); }) }
      : {})
  };
}

// A service that is not running: answer 502 {offline:true} instead of a bare 500
for (const k of Object.keys(OTHERS)) {
  const p = proxy[`/p/${k}`];
  const prev = p.configure;
  p.configure = (px: any, o: any) => {
    if (prev) prev(px, o);
    px.on("error", (_e: any, _q: any, res: any) => {
      try { res.writeHead(502, { "content-type": "application/json" }); res.end('{"offline":true}'); } catch { /* ignore */ }
    });
  };
}

export default defineConfig({
  plugins: [react()],
  server: { host: "127.0.0.1", port: 5179, strictPort: true, proxy }
});
