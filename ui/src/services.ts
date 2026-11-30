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

export const SERVICES = [
  { name: "KI API", port: 5001, url: "/api/healthz" },
  { name: "AI backend", port: 8787, url: "/p/ai/" },
  { name: "KHOEM_AI API", port: 8790, url: "/p/khoem/" },
  { name: "IQ-AI media", port: 8799, url: "/p/iqai/" },
  { name: "CIDC API", port: 8800, url: "/p/cidc/" },
  { name: "EI-T API", port: 3100, url: "/p/eit/" },
  { name: "KSV API", port: 3000, url: "/p/ksv/" },
  { name: "CAI share", port: 5181, url: "/p/cai/health" },
  { name: "KSV gateway", port: 4000, url: "/p/gw/" }
];
