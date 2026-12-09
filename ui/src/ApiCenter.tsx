import { useMemo, useRef, useState } from "react";
import KsvLogin from "./KsvLogin";
import { ROUTES, SOURCE_ONLY_ROUTES } from "./routes.generated";
import { PREFIX, SERVICES } from "./services";

type St = { code: number | "ERR"; ms: number; note?: string; off?: boolean; exists?: boolean };
type Row = { method: string; path: string; file: string; project: string; sourceOnly?: boolean };

const METHOD_COLOR: Record<string, string> = {
  GET: "#22c55e", POST: "#38bdf8", PUT: "#f59e0b",
  DELETE: "#ef4444", PATCH: "#a78bfa", ANY: "#94a3b8"
};

const PUBLIC_ONLY: Record<string, string[]> = { CAI: ["/health", "/config"], CIDC: ["/api/cidc/health", "/api/cidc/file-formats", "/api/cidc/languages", "/api/cidc/modules", "/api/cidc/version", "/api/cidc/statistics", "/api/cidc/templates", "/api/cidc/template-sources"] }; // other CAI routes need a login session
const key = (r: Row) => (r.sourceOnly ? "SOURCE " : "ACTIVE ") + r.project + " " + r.method + " " + r.path;

type ServiceSt = { code: number | "ERR"; ms: number };

async function probeService(service: (typeof SERVICES)[number]): Promise<ServiceSt> {
  const started = performance.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);

  try {
    // All checks use the same-origin KI proxy so the real HTTP status is readable.
    const response = await fetch(service.url, {
      method: "GET",
      signal: controller.signal,
      cache: "no-store"
    });
    return {
      code: response.status,
      ms: Math.round(performance.now() - started)
    };
  } catch {
    return {
      code: "ERR",
      ms: Math.round(performance.now() - started)
    };
  } finally {
    clearTimeout(timer);
  }
}

// sample query values for routes that refuse a bare GET
const SAMPLE: Record<string, string> = {
  "/api/find": "?q=useChat", "/api/funcs": "?file=src/App.tsx", "/api/read": "?file=src/App.tsx",
  "/api/code/symbol": "?name=App", "/api/code/dependencies": "?file=src/App.tsx",
  "/api/code/dependents": "?file=src/App.tsx", "/api/tools/find": "?q=read"
};
// some routes listed under KSV are served by its gateway (:4000), not by the KSV API
const urlOf = (r: Row) => {
  if (r.project === "KSV" && r.file === "gateway/server.js")
    return "/p/gw" + r.path + (r.path === "/api/qr" ? "?data=KHOEM-AI" : "");
  if (r.project === "KSV" && r.file === "gateway/devices/router.js") return "/p/gw/api/ksv" + r.path;
  return PREFIX[r.project] + r.path + (r.project === "AI" ? SAMPLE[r.path] ?? "" : "");
};
// a 404 from these files means the running server never mounts them
const unmounted = (r: Row) => r.project === "KSV" &&
  (/\/archive\/|\/src\/modules\/|\/API\/|\/src\/lib\//.test(r.file) || r.path === "/local");
// these run tsc or a full scan: check them one at a time, last, with a long wait
const SLOW = new Set(["/api/code/health", "/api/code/findings", "/api/integrity"]);
const isSlow = (r: Row) => r.project === "AI" && SLOW.has(r.path);
const bad = (v: St) => !v.off && !v.exists && (v.code === "ERR" || (v.code >= 400 && v.code !== 401 && v.code !== 403));
// Some servers list every route as ANY (they match paths by hand), so the method is unknown.
// Only paths named here are checked with GET (read-only lists). Any other ANY route is never fetched.
const ANY_GET: Record<string, string[]> = {
  "IQ-AI": ["/api/v1/health", "/api/v1/audio/health", "/api/v1/audio/voices", "/api/v1/audio/sfx",
    "/api/v1/jobs", "/api/v1/media", "/api/v1/projects", "/api/v1/sounds", "/api/v1/sounds/categories", "/api/v1/videos/effects"],
  // KI: read-only GET lists only. Success shows status and time, never the body.
  KI: ["/api/healthz", "/gw", "/v1", "/v1/data", "/v1/database", "/v1/database/health", "/v1/files", "/v1/keys", "/v1/system", "/v1/usage"],
  "EI-T": ["/health", "/v1/functions"],
  CIDC: PUBLIC_ONLY.CIDC // the same public read-only routes the CIDC filter below allows
};
const anySafe = (r: Row) => (ANY_GET[r.project] ?? []).includes(r.path);
const canCheck = (r: Row) =>
  !r.sourceOnly &&
  (r.method === "GET" || (r.method === "ANY" && anySafe(r))) &&
  PREFIX[r.project] !== undefined && !/[:*]/.test(r.path) &&
  (!PUBLIC_ONLY[r.project] || PUBLIC_ONLY[r.project].includes(r.path));
// GET routes with :param -> only by pressing the row button; asks for each value, one read-only GET
const hasParam = (r: Row) => /:[A-Za-z]/.test(r.path);
const canAsk = (r: Row) =>
  !r.sourceOnly && r.method === "GET" && hasParam(r) && !r.path.includes("*") &&
  PREFIX[r.project] !== undefined && !PUBLIC_ONLY[r.project];
const fillParams = (path: string): string | null => {
  let bad = false;
  const out = path.replace(/:([A-Za-z_][A-Za-z0-9_]*)/g, (_m, name) => {
    if (bad) return "";
    const v = window.prompt("ដាក់តម្លៃ " + name + " (សម្រាប់ " + path + ")");
    if (v === null || v.trim() === "" || v.includes("..")) { bad = true; return ""; }
    return encodeURIComponent(v.trim());
  });
  return bad ? null : out;
};
// auto sample values for :param routes (read-only GET, nothing is changed)
const fillAuto = (path: string) => path.replace(/:([A-Za-z_][A-Za-z0-9_]*)/g, (_m, n) => (/id$/i.test(n) ? "1" : "test"));
const badge = (c: number | "ERR") =>
  c === "ERR" || c >= 500 ? "#ef4444" : c === 401 || c === 403 ? "#38bdf8" : c >= 400 ? "#f59e0b" : "#22c55e";

// every row always shows a status label (never blank)
const tag = (r: Row, s?: St): { text: string; color: string } => {
  if (r.sourceOnly) return { text: "📄 Source-only · មិនទាន់បញ្ជាក់ថា Mounted", color: "#f59e0b" };
  if (!s) {
    return canCheck(r)
      ? { text: "⚪ មិនទាន់ពិនិត្យ (ចុច ▶)", color: "#94a3b8" }
      : canAsk(r)
      ? { text: "⚪ ចុច ▶ ហើយដាក់តម្លៃ", color: "#94a3b8" }
      : { text: (r.method === "GET" || r.method === "ANY" ? "⚪ មិនតេស្តស្វ័យប្រវត្តិ" : "🛡 មិនរត់ដោយចេតនា (" + r.method + " ប្តូរទិន្នន័យ)"), color: "#64748b" };
  }
  const c = s.code;
  if (s.exists) return { text: `✅ route មាន · ${c} (គ្មានទិន្នន័យគំរូ) · ${s.ms}ms`, color: "#22c55e" };
  if (s.off) return { text: `⏸ មិនទាន់ភ្ជាប់ · ${c}`, color: "#f59e0b" };
  if (c === "ERR") return { text: "🔴 មិនទាន់ភ្ជាប់ (គ្មានចម្លើយ)", color: "#ef4444" };
  if (c === 502) return { text: `⚫ សេវាមិនរត់ (offline) · ${s.ms}ms`, color: "#ef4444" };
  if (c >= 500) return { text: `❌ បរាជ័យ · ${c} · ${s.ms}ms`, color: "#ef4444" };
  if (c === 401 || c === 403) return { text: `🔒 ត្រូវការ login · ${c}`, color: "#38bdf8" };
  if (c >= 400) return { text: `⚠️ ${c} · ${s.ms}ms`, color: "#f59e0b" };
  return { text: `✅ ភ្ជាប់ · ${c} · ${s.ms}ms`, color: "#22c55e" };
};

export default function ApiCenter() {
  const projects = [...new Set([...Object.keys(ROUTES), ...Object.keys(SOURCE_ONLY_ROUTES)])].sort();
  const [routeScope, setRouteScope] = useState("ACTIVE");
  const [project, setProject] = useState("ALL");
  const [method, setMethod] = useState("ALL");
  const [q, setQ] = useState("");
  const [copied, setCopied] = useState("");
  const [st, setSt] = useState<Record<string, St>>({});

  const [serviceSt, setServiceSt] = useState<Record<string, ServiceSt>>({});
  const [serviceBusy, setServiceBusy] = useState<string[]>([]);

  const checkService = async (service: (typeof SERVICES)[number]) => {
    setServiceBusy((old) => old.includes(service.name) ? old : [...old, service.name]);
    const result = await probeService(service);
    setServiceSt((old) => ({ ...old, [service.name]: result }));
    setServiceBusy((old) => old.filter((name) => name !== service.name));
  };

  const checkAllServices = async () => {
    await Promise.all(SERVICES.map(checkService));
  };

  const [busy, setBusy] = useState(false);
  const [onlyBad, setOnlyBad] = useState(false);
  const ksvToken = useRef(""); // memory only: never stored

  const activeTotal = Object.values(ROUTES).reduce((n, list) => n + list.length, 0);
  const sourceTotal = Object.values(SOURCE_ONLY_ROUTES).reduce((n, list) => n + list.length, 0);
  const total = routeScope === "ACTIVE" ? activeTotal :
    routeScope === "SOURCE_ONLY" ? sourceTotal : activeTotal + sourceTotal;

  const rows: Row[] = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const active = Object.entries(ROUTES).flatMap(([p, list]) =>
      list.map((r) => ({ ...r, project: p, sourceOnly: false }))
    );
    const sourceOnly = Object.entries(SOURCE_ONLY_ROUTES).flatMap(([p, list]) =>
      list.map((r) => ({ ...r, project: p, sourceOnly: true }))
    );
    const selected = routeScope === "ACTIVE" ? active :
      routeScope === "SOURCE_ONLY" ? sourceOnly : [...active, ...sourceOnly];

    return selected.filter((r) =>
      (project === "ALL" || r.project === project) &&
      (method === "ALL" || r.method === method) &&
      (!needle || r.path.toLowerCase().includes(needle)));
  }, [routeScope, project, method, q]);

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
      setTimeout(() => setCopied(""), 1200);
    } catch { /* ignore */ }
  };

  const check = async (r0: Row, auto = false) => {
    let r = r0;
    if (hasParam(r0)) {
      const p = auto ? fillAuto(r0.path) : fillParams(r0.path);
      if (p === null) return;
      r = { ...r0, path: p };
    }
    const t0 = performance.now();
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), isSlow(r) ? 240000 : 90000); // code/health runs tsc: slow on a phone
    let v: St;
    try {
      let url = urlOf(r);
      if (r.project === "AI" && r.path === "/api/colorlight/data") {
        const list = await (await fetch("/p/ai/api/colorlight", { signal: ctl.signal })).json();
        url += "?path=" + encodeURIComponent(list.datasets?.[0]?.path ?? "");
      }
      const headers: Record<string, string> = {};
      if (
        (url.startsWith("/p/ksv/") || url.startsWith("/p/gw/api/ksv/")) &&
        ksvToken.current
      ) headers.Authorization = "Bearer " + ksvToken.current;
      const res = await fetch(url, { headers, signal: ctl.signal });
      v = { code: res.status, ms: Math.round(performance.now() - t0) };
      if (res.status >= 400) v.note = (await res.text()).slice(0, 120);
      v.off = res.status === 404 && unmounted(r);
      if (hasParam(r0) && !v.off && [400, 404, 422].includes(res.status) && !/Cannot (GET|POST)/i.test(v.note ?? "")) v.exists = true;
    } catch (e) {
      v = { code: "ERR", ms: Math.round(performance.now() - t0), note: String(e).slice(0, 120) };
    }
    clearTimeout(timer);
    setSt((s) => ({ ...s, [key(r0)]: v }));
  };

  const checkAll = async () => {
    const todo = rows.filter((r) => canCheck(r) || canAsk(r)).slice(0, 600);
    let i = 0;
    setBusy(true);
    const fast = todo.filter((r) => !isSlow(r));
    const worker = async () => { while (i < fast.length) await check(fast[i++], true); };
    await Promise.all([worker(), worker(), worker(), worker()]);
    for (const r of todo.filter(isSlow)) await check(r, true);
    setBusy(false);
  };

  const vals = Object.values(st);
  const okN = vals.filter((v) => v.exists || (v.code !== "ERR" && v.code < 400)).length;
  const lockN = vals.filter((v) => v.code === 401 || v.code === 403).length;
  const offN = vals.filter((v) => v.off).length;
  const warnN = vals.filter((v) => !v.off && !v.exists && v.code !== "ERR" && v.code >= 400 && v.code < 500).length - lockN;
  const badN = vals.filter((v) => v.code === "ERR" || v.code >= 500).length;

  const shown = onlyBad ? rows.filter((r) => st[key(r)] && bad(st[key(r)])) : rows;
  const report = () => rows.filter((r) => st[key(r)] && bad(st[key(r)]))
    .map((r) => `${st[key(r)].code} ${r.project} ${r.path} ${st[key(r)].note ?? ""}`).join("\n");

  return (
    <div className="apic">
      <a className="apic-back" href="#/">← KI Dashboard</a>
      <h1>API Center</h1>
      <p className="apic-sub">route {rows.length} / {total}</p>

      <section className="pp-card" style={{ marginBottom: 16 }}>
        <div className="pp-head">
          <strong>Service Connection · API / UI</strong>
          <button
            className="apic-go"
            disabled={serviceBusy.length > 0}
            onClick={checkAllServices}
          >
            {serviceBusy.length > 0 ? "កំពុងពិនិត្យ..." : "▶ ពិនិត្យទាំងអស់"}
          </button>
        </div>
        <p className="apic-sub" style={{ marginTop: 8 }}>
          ចុច ▶ នៅសេវាកម្មនីមួយៗ ដើម្បីពិនិត្យការឆ្លើយតប
        </p>
        <ul className="apic-list">
          {SERVICES.map((service) => {
            const result = serviceSt[service.name];
            const busy = serviceBusy.includes(service.name);

            let label = "⚪ មិនទាន់ពិនិត្យ";
            let color = "#94a3b8";

            if (busy) {
              label = "🟡 កំពុងពិនិត្យ...";
              color = "#f59e0b";
            } else if (result) {
              if (result.code === "ERR") {
                label = "🔴 មិនអាចភ្ជាប់បាន";
                color = "#ef4444";
              } else if (result.code === 502) {
                label = "⚫ សេវាមិនរត់ (offline) · 502";
                color = "#ef4444";
              } else if (result.code >= 500) {
                label = `🔴 SERVER ERROR · ${result.code}`;
                color = "#ef4444";
              } else if (result.code === 401 || result.code === 403) {
                label = `🔒 ឆ្លើយតប · ត្រូវការ Login (${result.code})`;
                color = "#f59e0b";
              } else if (result.code >= 300 && result.code < 400) {
                label = `🟡 REDIRECT · HTTP ${result.code}`;
                color = "#f59e0b";
              } else if (result.code >= 400) {
                label = `🟡 SERVER ឆ្លើយតប · HTTP ${result.code}`;
                color = "#f59e0b";
              } else {
                label = `🟢 ភ្ជាប់បាន · HTTP ${result.code}`;
                color = "#22c55e";
              }
            }

            return (
              <li key={service.name}>
                <span className="apic-p">
                  {service.name} :{service.port}
                  {/(?: UI| web)$/.test(service.name) ? " · UI" : " · API"}
                </span>
                <span className="apic-s" style={{ color }}>
                  {label}
                  {result ? ` · ${result.ms}ms` : ""}
                </span>
                <button
                  className="apic-go"
                  disabled={busy}
                  title={`ពិនិត្យ ${service.name}`}
                  onClick={() => checkService(service)}
                >
                  ▶
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <div className="apic-tools">
        <select value={routeScope} onChange={(e) => setRouteScope(e.target.value)}>
          <option value="ACTIVE">Active Routes ({activeTotal})</option>
          <option value="SOURCE_ONLY">Source-only ({sourceTotal})</option>
          <option value="ALL">All Routes ({activeTotal + sourceTotal})</option>
        </select>
        <select value={project} onChange={(e) => setProject(e.target.value)}>
          <option value="ALL">គ្រប់ project</option>
          {projects.map((p) => {
            const count = (ROUTES[p]?.length ?? 0) + (SOURCE_ONLY_ROUTES[p]?.length ?? 0);
            return <option key={p} value={p}>{p} ({count})</option>;
          })}
        </select>
        <select value={method} onChange={(e) => setMethod(e.target.value)}>
          {["ALL", "GET", "POST", "PUT", "PATCH", "DELETE", "ANY"].map((m) => <option key={m}>{m}</option>)}
        </select>
        <input placeholder="ស្វែងរក /api/..." value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="apic-btn" disabled={busy} onClick={checkAll}>
          {busy ? "កំពុងពិនិត្យ..." : "ពិនិត្យ GET ទាំងអស់"}
        </button>
      </div>

      <KsvLogin onToken={(t) => { ksvToken.current = t; }} />

      {vals.length > 0 && (
        <p className="apic-sub">✅ {okN} · 🔒 {lockN} · ⚠️ {warnN} · ❌ {badN} · ⏸ មិនបាន mount {offN} (ពិនិត្យរួច {vals.length})
          {" "}<button className="apic-btn" onClick={() => setOnlyBad(!onlyBad)}>{onlyBad ? "បង្ហាញទាំងអស់" : "តែចំណុចមានបញ្ហា"}</button>
          {" "}<button className="apic-btn" onClick={() => copy(report())}>ចម្លងរបាយការណ៍</button></p>
      )}

      <ul className="apic-list">
        {shown.map((r, i) => {
          const s = st[key(r)];
          return (
            <li key={key(r) + i} title={s?.note} onClick={() => copy(r.path)}>
              <span className="apic-m" style={{ color: METHOD_COLOR[r.method] ?? "#94a3b8" }}>{r.method}</span>
              <span className="apic-p">{r.path}</span>
              <span className="apic-s" style={{ color: tag(r, s).color }}>{tag(r, s).text}</span>
              <span className="apic-t">{copied && copied === r.path ? "copied" : r.project}</span>
              {(canCheck(r) || canAsk(r)) && (
                <button className="apic-go" onClick={(e) => { e.stopPropagation(); check(r); }}>▶</button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
