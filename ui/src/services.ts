// Dev-proxy prefixes (see vite.config.ts). Empty string = KI API itself.
export const PREFIX: Record<string, string> = {
  KI: "",
  AI: "/p/ai",
  "IQ-AI": "/p/iqai",
  KHOEM_AI: "/p/khoem",
  "EI-T": "/p/eit",
  CIDC: "/p/cidc",
  KSV: "/p/ksv",
  CAI: "/p/cai"
};

export type Service = { name: string; port: number; url: string; kind?: "ui" };

export const SERVICES: Service[] = [
  { name: "KI API", port: 5001, url: "/api/healthz" },
  { name: "AI backend", port: 8787, url: "/p/ai/api/status" },
  { name: "KHOEM_AI API", port: 8790, url: "/p/khoem/api/languages" },
  { name: "IQ-AI media", port: 8799, url: "/p/iqai/api/v1/health" },
  { name: "CIDC API", port: 8800, url: "/p/cidc/api/cidc/health" },
  { name: "EI-T API", port: 3100, url: "/p/eit/health" },
  { name: "KSV API", port: 3000, url: "/p/ksv/api/health" },
  { name: "CAI share", port: 5181, url: "/p/cai/health" },
  { name: "KSV gateway", port: 4000, url: "/p/gw/api" },
  { name: "MI-K creative", port: 8788, url: "/p/mik/health" },
  { name: "KI UI", port: 5179, url: "/" },
  { name: "FerretDB", port: 8088, url: "/p/db/debug/readyz" },
  { name: "KSV UI", port: 5173, url: "/p/ui-ksv/", kind: "ui" },
  { name: "AI UI", port: 5175, url: "/p/ui-ai/", kind: "ui" },
  { name: "MI-K 3D UI", port: 5176, url: "/p/ui-3d/", kind: "ui" },
  { name: "VTH vault UI", port: 5177, url: "/p/ui-vth/VTH/", kind: "ui" },
  { name: "EI-T web", port: 5178, url: "/p/ui-eit/index.html", kind: "ui" },
  { name: "CAI scan UI", port: 5180, url: "/p/ui-cai/cai-scan.html", kind: "ui" },
  { name: "KEI web", port: 5182, url: "/p/ui-kei/", kind: "ui" },
  { name: "CIDC UI", port: 5190, url: "/p/ui-cidc/", kind: "ui" }
];
