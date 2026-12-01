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

export type Service = { name: string; port: number; url: string; direct?: boolean };

// direct = a UI page on its own port. The browser asks it straight (no-cors): it answers = ONLINE, a closed port = OFFLINE.
export const SERVICES: Service[] = [
  { name: "KI API", port: 5001, url: "/api/healthz" },
  { name: "AI backend", port: 8787, url: "/p/ai/" },
  { name: "KHOEM_AI API", port: 8790, url: "/p/khoem/" },
  { name: "IQ-AI media", port: 8799, url: "/p/iqai/" },
  { name: "CIDC API", port: 8800, url: "/p/cidc/" },
  { name: "EI-T API", port: 3100, url: "/p/eit/" },
  { name: "KSV API", port: 3000, url: "/p/ksv/" },
  { name: "CAI share", port: 5181, url: "/p/cai/health" },
  { name: "KSV gateway", port: 4000, url: "/p/gw/" },
  { name: "KSV UI", port: 5173, url: "/", direct: true },
  { name: "AI UI", port: 5175, url: "/", direct: true },
  { name: "MI-K 3D UI", port: 5176, url: "/", direct: true },
  { name: "VTH vault UI", port: 5177, url: "/VTH/", direct: true },
  { name: "EI-T web", port: 5178, url: "/index.html", direct: true },
  { name: "CAI scan UI", port: 5180, url: "/cai-scan.html", direct: true },
  { name: "KEI web", port: 5182, url: "/", direct: true },
  { name: "CIDC UI", port: 5190, url: "/", direct: true }
];
