import { useEffect, useRef, useState } from "react";
import { ROUTES } from "./routes.generated";
import { PREFIX } from "./services";
import KsvLogin from "./KsvLogin";

type Sec = { title: string; path: string; lazy?: boolean };
type Group = { name: string; items: Sec[] };
type Proj = { about: string; ui?: number; groups: Group[] };
type Res = { code: number | "ERR"; ms: number; data?: unknown; text: string };

const s = (title: string, path: string, lazy?: boolean): Sec => ({ title, path, lazy });
export const PROJECTS = ["KI", "AI", "IQ-AI", "KHOEM_AI", "KSV", "EI-T", "CIDC", "CAI", "MI-K", "VTH", "KEI"];
// MI-K creative server (:8788, started by hand) and VTH (no API of its own: it reads KI /v1/files)
const PFX: Record<string, string> = { ...PREFIX, "MI-K": "/p/mik", VTH: "" };

// Read-only GET pages only. Slow ones (tsc, full scans) are "lazy": they run when you press Run.
const CONFIG: Record<string, Proj> = {
  KI: {
    about: "KI API :5001 — ទិន្នន័យកណ្តាល និង gateway",
    groups: [
      { name: "Overview", items: [s("Health", "/api/healthz"), s("Colors", "/api/colors"), s("Scans", "/api/scans"), s("Registry", "/api/registry")] },
      { name: "Data v1", items: [s("Data", "/v1/data"), s("Database", "/v1/database"), s("Database health", "/v1/database/health"), s("Files", "/v1/files"), s("Keys", "/v1/keys"), s("System", "/v1/system"), s("Usage", "/v1/usage")] }
    ]
  },
  AI: {
    about: "AI backend :8787 — ខួរ khoem, Control, Code, Safety",
    ui: 5175,
    groups: [
      { name: "Overview", items: [s("Health", "/api/health"), s("Status", "/api/status"), s("System status", "/api/system/status"), s("Hub status", "/api/hub/status"), s("Models", "/api/models")] },
      { name: "Control", items: [s("Control center", "/api/control"), s("Approvals", "/api/approvals"), s("Audit log", "/api/audit"), s("Tasks", "/api/tasks")] },
      { name: "Code", items: [s("Code index", "/api/code/index"), s("Circular deps", "/api/code/circular"), s("Symbols", "/api/code/symbols"), s("Check", "/api/check"), s("Scan", "/api/scan"), s("Code health (tsc)", "/api/code/health", true), s("Findings (tsc)", "/api/code/findings", true), s("Integrity", "/api/integrity", true)] },
      { name: "Learning", items: [s("Learned", "/api/learned"), s("Lexicon domains", "/api/lexicon/domains"), s("Library groups", "/api/library/groups"), s("Registry", "/api/registry"), s("Tools", "/api/tools"), s("Last verify", "/api/verify/last"), s("Verify history", "/api/verify/history")] },
      { name: "Manage", items: [s("Goals", "/api/goals"), s("Ideas ranked", "/api/ideas/rank"), s("Plans", "/api/plans"), s("Experiments", "/api/experiments")] },
      { name: "Safety", items: [s("Security alerts", "/api/security/alerts"), s("Circuit breakers", "/api/circuit"), s("Budget", "/api/budget"), s("Metrics", "/api/metrics"), s("Rollback snapshots", "/api/rollback/snapshots"), s("Patch proposals", "/api/patch/proposals"), s("Model providers", "/api/model/providers"), s("Routing history", "/api/model/routing-history")] },
      { name: "Khoem", items: [s("Khoem health", "/api/khoem/health"), s("Languages", "/api/khoem/languages"), s("Locales", "/api/khoem/locales"), s("Knowledge", "/api/khoem/knowledge"), s("Khmer", "/api/khoem/khmer"), s("Coverage", "/api/khoem/coverage", true)] },
      { name: "Media", items: [s("Assets", "/api/assets"), s("Characters", "/api/characters"), s("Storyboards", "/api/storyboards"), s("Storyboard options", "/api/storyboards/options"), s("Color / light", "/api/colorlight")] }
    ]
  },
  "IQ-AI": {
    about: "IQ-AI media :8799 — សំឡេង វីដេអូ ការងារ",
    groups: [{ name: "Media", items: [s("Health", "/api/v1/health"), s("Audio health", "/api/v1/audio/health"), s("Jobs", "/api/v1/jobs"), s("Media", "/api/v1/media"), s("Sounds", "/api/v1/sounds"), s("Sound categories", "/api/v1/sounds/categories")] }]
  },
  KHOEM_AI: {
    about: "KHOEM_AI API :8790 — ភាសា និងចំណេះដឹង",
    groups: [{ name: "Language", items: [s("Health", "/health"), s("Languages", "/api/languages"), s("Locales", "/api/locales"), s("Coverage", "/api/coverage", true)] }]
  },
  KSV: {
    about: "KSV API :3000 — ឧបករណ៍ ស្ថាប័ន សុវត្ថិភាព (ត្រូវការ login)",
    ui: 5173,
    groups: [
      { name: "Public", items: [s("Health", "/api/health"), s("Version", "/api/version"), s("Countries", "/api/international/countries"), s("Languages", "/api/international/languages"), s("Vocabulary", "/api/vocabulary"), s("Certificates", "/api/certificates")] },
      { name: "Devices", items: [s("Devices", "/api/devices"), s("Gateways", "/api/gateways"), s("Device catalog", "/api/device-catalog"), s("Discovery", "/api/discovery/devices"), s("Pairing", "/api/pairing/devices"), s("Map", "/api/map/devices"), s("Recent commands", "/api/commands/recent"), s("Protocols", "/api/protocols"), s("Adapters", "/api/protocols/adapters")] },
      { name: "Account", items: [s("Account", "/api/identity/account"), s("Organizations", "/api/organizations"), s("Sessions", "/api/auth/sessions"), s("Notifications", "/api/notifications"), s("Settings", "/api/settings")] },
      { name: "Safety", items: [s("Dashboard stats", "/api/dashboard/stats"), s("Safety rules", "/api/safety/rules"), s("Safety events", "/api/safety/events"), s("Safety devices", "/api/safety/devices"), s("Emergency stop", "/api/safety/emergency-stop"), s("Incidents", "/api/security/incidents"), s("Threats", "/api/security/threats"), s("Security sessions", "/api/security/sessions")] },
      { name: "Automation", items: [s("Rules", "/api/automation/rules"), s("Scenes", "/api/automation/scenes"), s("Audit events", "/api/audit/events"), s("Audit logs", "/api/audit/logs"), s("AI models", "/api/ai/models"), s("AI usage", "/api/ai/usage"), s("Billing plans", "/api/billing/plans"), s("Subscriptions", "/api/billing/subscriptions"), s("Invoices", "/api/billing/invoices"), s("Usage", "/api/billing/usage")] }
    ]
  },
  "EI-T": { about: "EI-T API :3100", ui: 5178, groups: [{ name: "API", items: [s("Health", "/health"), s("Functions", "/v1/functions")] }] },
  CIDC: {
    about: "CIDC API :8800 — code intelligence",
    ui: 5190,
    groups: [{ name: "Code data", items: [s("Health", "/api/cidc/health"), s("Info", "/api/cidc"), s("File formats", "/api/cidc/file-formats"), s("Languages", "/api/cidc/languages"), s("Modules", "/api/cidc/modules")] }]
  },
  "MI-K": { about: "MI-K VISION 3D :5176 — ស្ទូឌីយោ 3D · creative server :8788 (បើកដោយដៃ៖ npm run creative:server)", ui: 5176, groups: [{ name: "Creative server", items: [s("Health", "/health")] }] },
  KEI: { about: "KEI web :5182 — Khmer Editor & Input (Expo web) គ្មាន API ផ្ទាល់ខ្លួន", ui: 5182, groups: [] },
  VTH: { about: "VTH vault :5177 — គ្មាន API ផ្ទាល់ខ្លួន ទិន្នន័យមកពី KI /v1/files", ui: 5177, groups: [{ name: "Files (KI)", items: [s("Files", "/v1/files"), s("Database health", "/v1/database/health")] }] },
  CAI: { about: "CAI share :5181", ui: 5180, groups: [{ name: "Service", items: [s("Health", "/health"), s("Config", "/config")] }] }
};

// A project with no hand-written page lists its GET routes; each one runs when you press Run.
const fallback = (p: string): Proj => ({
  about: p,
  groups: [{
    name: "GET routes",
    items: (ROUTES[p] ?? []).filter((r) => r.method === "GET" && !/[:*]/.test(r.path)).slice(0, 60).map((r) => s(r.path, r.path, true))
  }]
});

const prim = (v: unknown) => v === null || ["string", "number", "boolean"].includes(typeof v);
const fmt = (v: unknown) => { const t = String(v); return t.length > 90 ? t.slice(0, 90) + "…" : t; };
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const color = (c: number | "ERR") => (c === "ERR" || c >= 500 ? "#ef4444" : c === 401 || c === 403 ? "#38bdf8" : c >= 400 ? "#f59e0b" : "#22c55e");

function Table({ rows, total }: { rows: Record<string, unknown>[]; total: number }) {
  const cols = Object.keys(rows[0] ?? {}).filter((k) => rows.some((r) => prim(r[k]))).slice(0, 5);
  return (
    <div className="pp-scroll">
      <table className="pp-table">
        <thead><tr>{cols.map((c) => <th key={c}>{c}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i}>{cols.map((c) => <td key={c}>{prim(r[c]) ? fmt(r[c]) : "…"}</td>)}</tr>)}</tbody>
      </table>
      {total > rows.length && <div className="pp-more">+{total - rows.length} more</div>}
    </div>
  );
}

function List({ arr }: { arr: unknown[] }) {
  if (!arr.length) return <span className="pp-v">[ ] empty</span>;
  if (arr.every(prim)) return <div className="pp-chips">{arr.slice(0, 30).map((x, i) => <span key={i} className="pp-chip">{fmt(x)}</span>)}{arr.length > 30 && <span className="pp-more">+{arr.length - 30}</span>}</div>;
  if (arr.every(isObj)) return <Table rows={(arr as Record<string, unknown>[]).slice(0, 15)} total={arr.length} />;
  return <pre className="pp-pre">{JSON.stringify(arr, null, 1).slice(0, 1500)}</pre>;
}

function Entries({ obj }: { obj: Record<string, unknown> }) {
  return (
    <div className="pp-kv">
      {Object.entries(obj).map(([k, v]) => (
        <div className="pp-row" key={k}>
          <span className="pp-k">{k}</span>
          {prim(v) ? <span className="pp-v">{fmt(v)}</span> : Array.isArray(v) ? <List arr={v} /> : isObj(v) ? (
            Object.values(v).every(prim) ? <span className="pp-v">{Object.entries(v).map(([a, b]) => a + ": " + fmt(b)).join("  ·  ")}</span>
              : <details><summary className="pp-v">{Object.keys(v).length} fields</summary><pre className="pp-pre">{JSON.stringify(v, null, 1).slice(0, 1500)}</pre></details>
          ) : null}
        </div>
      ))}
    </div>
  );
}

function View({ data }: { data: unknown }) {
  let d = data;
  if (isObj(d) && "ok" in d && "data" in d) d = d.data;
  if (Array.isArray(d)) return <List arr={d} />;
  if (isObj(d)) return <Entries obj={d} />;
  return <span className="pp-v">{fmt(d)}</span>;
}

function Card({ project, sec, token, tick }: { project: string; sec: Sec; token: string; tick: number }) {
  const [res, setRes] = useState<Res | null>(null);
  const [busy, setBusy] = useState(false);
  const ran = useRef(false);

  const run = async () => {
    ran.current = true;
    setBusy(true);
    const t0 = performance.now();
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), sec.lazy ? 240000 : 60000);
    try {
      const headers: Record<string, string> = { Accept: "application/json" };
      if (project === "KSV" && token) headers.Authorization = "Bearer " + token;
      const r = await fetch(PFX[project] + sec.path, { headers, signal: ctl.signal });
      const text = await r.text();
      let data: unknown;
      try { data = JSON.parse(text); } catch { data = undefined; }
      setRes({ code: r.status, ms: Math.round(performance.now() - t0), data, text: text.slice(0, 300) });
    } catch (e) {
      setRes({ code: "ERR", ms: Math.round(performance.now() - t0), text: String(e).slice(0, 200) });
    }
    clearTimeout(timer);
    setBusy(false);
  };

  useEffect(() => { if (!sec.lazy || ran.current) void run(); }, [tick, token]);

  return (
    <section className="pp-card">
      <header className="pp-head">
        <strong>{sec.title}</strong>
        <code className="pp-path">{sec.path}</code>
        {res && <span className="pp-badge" style={{ color: color(res.code) }}>{res.code === 401 || res.code === 403 ? "🔒 " : res.code === 200 ? "✅ " : ""}{res.code} · {res.ms}ms</span>}
        <button className="pp-go" disabled={busy} onClick={() => void run()}>{busy ? "…" : sec.lazy && !res ? "Run ▶" : "↻"}</button>
      </header>
      {res && (res.code === 401 || res.code === 403) && <p className="pp-v">{project === "KSV" ? "ត្រូវការ login KSV (ប្រអប់ខាងលើ)" : "ត្រូវការ login"}</p>}
      {res && res.code !== 401 && res.code !== 403 && res.code !== 200 && <p className="pp-v" style={{ color: color(res.code) }}>{res.text}</p>}
      {res && res.code === 200 && (res.data !== undefined ? <View data={res.data} /> : <pre className="pp-pre">{res.text}</pre>)}
      {res && res.data !== undefined && <details className="pp-raw"><summary>Raw JSON</summary><pre className="pp-pre">{JSON.stringify(res.data, null, 1).slice(0, 6000)}</pre></details>}
    </section>
  );
}

export default function ProjectPage({ project }: { project: string }) {
  const cfg = CONFIG[project] ?? fallback(project);
  const [gi, setGi] = useState(0);
  const [tick, setTick] = useState(0);
  const [token, setToken] = useState("");
  useEffect(() => { setGi(0); }, [project]);
  const g = cfg.groups[Math.min(gi, cfg.groups.length - 1)];

  return (
    <div className="apic">
      <a className="apic-back" href="#/">← KI Dashboard</a>
      <h1>{project}</h1>
      <p className="apic-sub">{cfg.about}</p>
      <nav className="pp-nav">
        {PROJECTS.map((p) => <a key={p} href={"#/project/" + p} className={"pp-pill" + (p === project ? " on" : "")}>{p}</a>)}
      </nav>
      {cfg.ui && <p className="apic-sub"><a className="apic-back" href={location.protocol + "//" + location.hostname + ":" + cfg.ui + "/"} target="_blank" rel="noreferrer">បើក UI ពេញលេញ :{cfg.ui} ↗</a></p>}
      {project === "KSV" && <KsvLogin onToken={(t) => setToken(t)} />}
      <nav className="pp-nav">
        {cfg.groups.map((x, i) => <button key={x.name} className={"pp-pill" + (i === gi ? " on" : "")} onClick={() => setGi(i)}>{x.name} ({x.items.length})</button>)}
        <button className="pp-pill" onClick={() => setTick((t) => t + 1)}>↻ Refresh all</button>
      </nav>
      {g ? g.items.map((sec) => <Card key={project + g.name + sec.path} project={project} sec={sec} token={token} tick={tick} />) : <p className="apic-sub">គ្មាន API សម្រាប់ពិនិត្យ មានតែ UI (ចុចតំណខាងលើ)</p>}
    </div>
  );
}
