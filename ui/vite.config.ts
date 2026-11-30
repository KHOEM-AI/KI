import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// KI_API_TOKEN is read server-side only: never bundled, never committed.
function readToken(): string {
  try {
    const envPath = fileURLToPath(new URL("../.env", import.meta.url));
    const line = readFileSync(envPath, "utf8").split("\n").find((l) => l.startsWith("KI_API_TOKEN="));
    return line ? line.slice("KI_API_TOKEN=".length).trim().replace(/^["']|["']$/g, "") : "";
  } catch {
    return "";
  }
}

const token = readToken();
const KI = "http://127.0.0.1:5001";
const headers = token ? { "x-ki-token": token } : {};

// /p/<name>/... -> http://127.0.0.1:<port>/...
const OTHERS: Record<string, number> = {
  ai: 8787, iqai: 8799, khoem: 8790, cidc: 8800, eit: 3100, ksv: 3000, gw: 4000, cai: 5181
};

const proxy: Record<string, any> = {
  "/api": { target: KI, changeOrigin: true, headers },
  "/v1": { target: KI, changeOrigin: true, headers },
  "/gw": { target: KI, changeOrigin: true, headers }
};
for (const [k, port] of Object.entries(OTHERS)) {
  proxy[`/p/${k}`] = {
    target: `http://127.0.0.1:${port}`,
    changeOrigin: true,
    rewrite: (p: string) => p.replace(new RegExp(`^/p/${k}`), "") || "/"
  };
}

export default defineConfig({
  plugins: [react()],
  server: { host: "127.0.0.1", port: 5179, strictPort: true, proxy }
});
