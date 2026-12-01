import { useMemo, useState } from "react";
import { ROUTES } from "./routes.generated";
import { PREFIX } from "./services";

type St = { code: number | "ERR"; ms: number };
type Row = { method: string; path: string; file: string; project: string };

const METHOD_COLOR: Record<string, string> = {
  GET: "#22c55e", POST: "#38bdf8", PUT: "#f59e0b",
  DELETE: "#ef4444", PATCH: "#a78bfa", ANY: "#94a3b8"
};

const PUBLIC_ONLY: Record<string, string[]> = { CAI: ["/health", "/config"], CIDC: ["/api/cidc/health"] }; // other CAI routes need a login session
const key = (r: Row) => r.project + " " + r.method + " " + r.path;
const canCheck = (r: Row) =>
  (r.method === "GET" || (r.method === "ANY" && r.project === "KI")) && PREFIX[r.project] !== undefined && !/[:*]/.test(r.path) &&
  (!PUBLIC_ONLY[r.project] || PUBLIC_ONLY[r.project].includes(r.path));
const badge = (c: number | "ERR") =>
  c === "ERR" || c >= 500 ? "#ef4444" : c === 401 || c === 403 ? "#38bdf8" : c >= 400 ? "#f59e0b" : "#22c55e";

export default function ApiCenter() {
  const projects = Object.keys(ROUTES);
  const [project, setProject] = useState("ALL");
  const [method, setMethod] = useState("ALL");
  const [q, setQ] = useState("");
  const [copied, setCopied] = useState("");
  const [st, setSt] = useState<Record<string, St>>({});
  const [busy, setBusy] = useState(false);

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
    const timer = setTimeout(() => ctl.abort(), 6000);
    let v: St;
    try {
      const res = await fetch(PREFIX[r.project] + r.path, { signal: ctl.signal });
      v = { code: res.status, ms: Math.round(performance.now() - t0) };
    } catch {
      v = { code: "ERR", ms: Math.round(performance.now() - t0) };
    }
    clearTimeout(timer);
    setSt((s) => ({ ...s, [key(r)]: v }));
  };

  const checkAll = async () => {
    const todo = rows.filter(canCheck).slice(0, 200);
    let i = 0;
    setBusy(true);
    const worker = async () => { while (i < todo.length) await check(todo[i++]); };
    await Promise.all([worker(), worker(), worker(), worker()]);
    setBusy(false);
  };

  const vals = Object.values(st);
  const okN = vals.filter((v) => v.code !== "ERR" && v.code < 400).length;
  const lockN = vals.filter((v) => v.code === 401 || v.code === 403).length;
  const warnN = vals.filter((v) => v.code !== "ERR" && v.code >= 400 && v.code < 500).length - lockN;
  const badN = vals.filter((v) => v.code === "ERR" || v.code >= 500).length;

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

      {vals.length > 0 && (
        <p className="apic-sub">✅ {okN} · 🔒 {lockN} · ⚠️ {warnN} · ❌ {badN} (ពិនិត្យរួច {vals.length})</p>
      )}

      <ul className="apic-list">
        {rows.map((r, i) => {
          const s = st[key(r)];
          return (
            <li key={key(r) + i} onClick={() => copy(r.path)}>
              <span className="apic-m" style={{ color: METHOD_COLOR[r.method] ?? "#94a3b8" }}>{r.method}</span>
              <span className="apic-p">{r.path}</span>
              {s && <span className="apic-s" style={{ color: badge(s.code) }}>{s.code} · {s.ms}ms</span>}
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
