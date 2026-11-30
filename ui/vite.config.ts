import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Read KI_API_TOKEN from ~/KI/.env on the server side only.
// The token is never bundled into the browser and never committed.
function readToken(): string {
  try {
    const envPath = fileURLToPath(new URL("../.env", import.meta.url));
    const line = readFileSync(envPath, "utf8")
      .split("\n")
      .find((l) => l.startsWith("KI_API_TOKEN="));
    return line ? line.slice("KI_API_TOKEN=".length).trim().replace(/^["']|["']$/g, "") : "";
  } catch {
    return "";
  }
}

const token = readToken();

export default defineConfig({
  plugins: [react()],
  server: {
    host: "0.0.0.0",
    port: 5179,
    strictPort: true,
    proxy: {
      "/api": {
        target: "http://127.0.0.1:5001",
        changeOrigin: true,
        headers: token ? { "x-ki-token": token } : {}
      }
    }
  }
});
