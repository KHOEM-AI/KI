import { useMemo, useRef, useState } from "react";
import KsvLogin from "./KsvLogin";
import { ROUTES } from "./routes.generated";
import { PREFIX } from "./services";

type St = { code: number | "ERR"; ms: number; note?: string; off?: boolean };
type Row = { method: string; path: string; file: string; project: string };

const METHOD_COLOR: Record<string, string> = {
  GET: "#22c55e", POST: "#38bdf8", PUT: "#f59e0b",
  DELETE: "#ef4444", PATCH: "#a78bfa", ANY: "#94a3b8"
};

const PUBLIC_ONLY: Record<string, string[]> = { CAI: ["/health", "/config"], CIDC: ["/api/cidc/health", "/api/cidc", "/api/cidc/file-formats", "/api/cidc/languages", "/api/cidc/modules"] }; // other CAI routes need a login session
const key = (r: Row) => r.project + " " + r.method + " " + r.path;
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
const bad = (v: St) => !v.off && (v.code === "ERR" || (v.code >= 400 && v.code !== 401 && v.code !== 403));
// IQ-AI lists every route as ANY (it matches paths by hand). These are read-only lists, so they are checked with GET.
const ANY_GET: Record<string, string[]> = {
  "IQ-AI": ["/api/v1/health", "/api/v1/audio/health", "/api/v1/jobs", "/api/v1/media", "/api/v1/projects", "/api/v1/sounds", "/api/v1/sounds/categories"]
};
// ANY routes are checked with GET unless the path name suggests it creates, changes or deletes data.
const UNSAFE = /(generate|upload|edit|delete|remove|create|write|kill|resume|restore|clear|reset|import|forget|update|apply|login|logout|process|effects|tts|sfx|run|execute|approve|reject|merge|seed|propose|rename|replace|append|bulk|backup)/i;
const anySafe = (r: Row) =>
  r.project === "IQ-AI"
    ? (ANY_GET["IQ-AI"] ?? []).includes(r.path)
    : !UNSAFE.test(r.path) && !/[:*]/.test(r.path);
const canCheck = (r: Row) =>
  (r.method === "GET" || (r.method === "ANY" && anySafe(r))) &&
  PREFIX[r.project] !== undefined && !/[:*]/.test(r.path) &&
  (!PUBLIC_ONLY[r.project] || PUBLIC_ONLY[r.project].includes(r.path));
const badge = (c: number | "ERR") =>
  c === "ERR" || c >= 500 ? "#ef4444" : c === 401 || c === 403 ? "#38bdf8" : c >= 400 ? "#f59e0b" : "#22c55e";

// every row always shows a status label (never blank)
const tag = (r: Row, s?: St): { text: string; color: string } => {
  if (!s) {
    return canCheck(r)
      ? { text: "⚪ មិនទាន់ពិនិត្យ (ចុច ▶)", color: "#94a3b8" }
      : { text: "⚪ មិនតេស្តស្វ័យប្រវត្តិ", color: "#64748b" };
  }
  const c = s.code;
  if (s.off) return { text: `⏸ មិនទាន់ភ្ជាប់ · ${c}`, color: "#f59e0b" };
  if (c === "ERR") return { text: "🔴 មិនទាន់ភ្ជាប់ (គ្មានចម្លើយ)", color: "#ef4444" };
  if (c >= 500) return { text: `❌ បរាជ័យ · ${c} · ${s.ms}ms`, color: "#ef4444" };
  if (c === 401 || c === 403) return { text: `🔒 ត្រូវការ login · ${c}`, color: "#38bdf8" };
  if (c >= 400) return { text: `⚠️ ${c} · ${s.ms}ms`, color: "#f59e0b" };
  return { text: `✅ ភ្ជាប់ · ${c} · ${s.ms}ms`, color: "#22c55e" };
};

export default function ApiCenter() {
  const projects = Object.keys(ROUTES);
  const [project, setProject] = useState("ALL");
  const [method, setMethod] = useState("ALL");
  const [q, setQ] = useState("");
  const [copied, setCopied] = useState("");
  const [st, setSt] = useState<Record<string, St>>({});
  const [busy, setBusy] = useState(false);
  const [onlyBad, setOnlyBad] = useState(false);
  const ksvToken = useRef(""); // memory only: never stored

  const total = projects.reduce((n, p) => n + ROUTES[p].length, 0);

  const rows: Row[] = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return projects
      .flatMap((p) => ROUTES[p].map((r) => ({ ...r, project: p })))
      .filter((r) =>
        (project === "ALL" || r.project === project) &&
        (method === "ALL" || r.method === method) &&
        (!needle || r.path.toLowerCase().includes(needle)));
  }, [project, method, q]);

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
      setTimeout(() => setCopied(""), 1200);
    } catch { /* ignore */ }
  };

  const check = async (r: Row) => {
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
      if (url.startsWith("/p/ksv/") && ksvToken.current) headers.Authorization = "Bearer " + ksvToken.current;
      const res = await fetch(url, { headers, signal: ctl.signal });
      v = { code: res.status, ms: Math.round(performance.now() - t0) };
      if (res.status >= 400) v.note = (await res.text()).slice(0, 120);
      v.off = res.status === 404 && unmounted(r);
    } catch (e) {
      v = { code: "ERR", ms: Math.round(performance.now() - t0), note: String(e).slice(0, 120) };
    }
    clearTimeout(timer);
    setSt((s) => ({ ...s, [key(r)]: v }));
  };

  const checkAll = async () => {
    const todo = rows.filter(canCheck).slice(0, 600);
    let i = 0;
    setBusy(true);
    const fast = todo.filter((r) => !isSlow(r));
    const worker = async () => { while (i < fast.length) await check(fast[i++]); };
    await Promise.all([worker(), worker(), worker(), worker()]);
    for (const r of todo.filter(isSlow)) await check(r);
    setBusy(false);
  };

  const vals = Object.values(st);
  const okN = vals.filter((v) => v.code !== "ERR" && v.code < 400).length;
  const lockN = vals.filter((v) => v.code === 401 || v.code === 403).length;
  const offN = vals.filter((v) => v.off).length;
  const warnN = vals.filter((v) => !v.off && v.code !== "ERR" && v.code >= 400 && v.code < 500).length - lockN;
  const badN = vals.filter((v) => v.code === "ERR" || v.code >= 500).length;

  const shown = onlyBad ? rows.filter((r) => st[key(r)] && bad(st[key(r)])) : rows;
  const report = () => rows.filter((r) => st[key(r)] && bad(st[key(r)]))
    .map((r) => `${st[key(r)].code} ${r.project} ${r.path} ${st[key(r)].note ?? ""}`).join("\n");

  return (
    <div className="apic">
      <a className="apic-back" href="#/">← KI Dashboard</a>
      <h1>API Center</h1>
      <p className="apic-sub">route {rows.length} / {total}</p>

      <div className="apic-tools">
        <select value={project} onChange={(e) => setProject(e.target.value)}>
          <option value="ALL">គ្រប់ project</option>
          {projects.map((p) => <option key={p} value={p}>{p} ({ROUTES[p].length})</option>)}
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
              <span className="apic-t">{copied === r.path ? "copied" : r.project}</span>
              {canCheck(r) && (
                <button className="apic-go" onClick={(e) => { e.stopPropagation(); check(r); }}>▶</button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
