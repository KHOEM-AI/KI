import { useMemo, useState } from "react";
import { ROUTES } from "./routes.generated";

const METHOD_COLOR: Record<string, string> = {
  GET: "#22c55e", POST: "#38bdf8", PUT: "#f59e0b",
  DELETE: "#ef4444", PATCH: "#a78bfa", ANY: "#94a3b8"
};

export default function ApiCenter() {
  const projects = Object.keys(ROUTES);
  const [project, setProject] = useState("ALL");
  const [method, setMethod] = useState("ALL");
  const [q, setQ] = useState("");
  const [copied, setCopied] = useState("");

  const rows = useMemo(() => {
    const all = projects.flatMap((p) => ROUTES[p].map((r) => ({ ...r, project: p })));
    const needle = q.trim().toLowerCase();
    return all.filter((r) =>
      (project === "ALL" || r.project === project) &&
      (method === "ALL" || r.method === method) &&
      (!needle || r.path.toLowerCase().includes(needle))
    );
  }, [project, method, q, projects]);

  const copy = async (text: string) => {
    try { await navigator.clipboard.writeText(text); setCopied(text); setTimeout(() => setCopied(""), 1200); } catch {}
  };

  return (
    <div className="apic">
      <a className="apic-back" href="#/">← KI Dashboard</a>
      <h1>API Center</h1>
      <p className="apic-sub">route ទាំងអស់ ({rows.length} / {projects.reduce((n, p) => n + ROUTES[p].length, 0)})</p>

      <div className="apic-tools">
        <select value={project} onChange={(e) => setProject(e.target.value)}>
          <option value="ALL">គ្រប់ project</option>
          {projects.map((p) => <option key={p} value={p}>{p} ({ROUTES[p].length})</option>)}
        </select>
        <select value={method} onChange={(e) => setMethod(e.target.value)}>
          {["ALL", "GET", "POST", "PUT", "PATCH", "DELETE", "ANY"].map((m) => <option key={m}>{m}</option>)}
        </select>
        <input placeholder="ស្វែងរក /api/..." value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      <ul className="apic-list">
        {rows.map((r, i) => (
          <li key={r.project + r.method + r.path + i} onClick={() => copy(r.path)}>
            <span className="apic-m" style={{ color: METHOD_COLOR[r.method] ?? "#94a3b8" }}>{r.method}</span>
            <span className="apic-p">{r.path}</span>
            <span className="apic-t">{copied === r.path ? "copied" : r.project}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
