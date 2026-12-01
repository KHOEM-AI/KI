import { useEffect, useState } from "react";
import { kiApi } from "./api.mjs";
import { SERVICES } from "./services";

export function Registry() {
  const [data, setData] = useState<unknown>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    kiApi.registry().then(setData).catch((e: Error) => setErr(e.message));
  }, []);
  return (
    <div className="apic">
      <a className="apic-back" href="#/">← KI Dashboard</a>
      <h1>Data Registry</h1>
      {err && <p className="apic-sub" style={{ color: "#ef4444" }}>{err}</p>}
      <pre className="apic-pre">{data ? JSON.stringify(data, null, 2) : "..."}</pre>
    </div>
  );
}

type S = { code: number | "ERR"; ms: number };


// Returns an HTTP status. UI pages (direct) are probed on their own port with no-cors:
// the promise resolves when the server answers and rejects when the port is closed.
async function probe(s: (typeof SERVICES)[number]): Promise<number> {
  if (s.direct) {
    await fetch(`${location.protocol}//${location.hostname}:${s.port}${s.url}`, { mode: "no-cors" });
    return 200;
  }
  return (await fetch(s.url)).status;
}
export function Monitor() {
  const [st, setSt] = useState<Record<string, S>>({});

  const run = async () => {
    await Promise.all(SERVICES.map(async (s) => {
      const t0 = performance.now();
      try {
        const code = await probe(s);
        setSt((o) => ({ ...o, [s.name]: { code, ms: Math.round(performance.now() - t0) } }));
      } catch {
        setSt((o) => ({ ...o, [s.name]: { code: "ERR", ms: Math.round(performance.now() - t0) } }));
      }
    }));
  };

  useEffect(() => { run(); }, []);

  // 5xx or network error through the dev proxy = service is down. 401/403 = up, needs token.
  const state = (v?: S) =>
    !v ? ["...", "#94a3b8"] :
    v.code === "ERR" || v.code >= 500 ? ["OFFLINE", "#ef4444"] :
    v.code === 401 || v.code === 403 ? ["ONLINE (token)", "#f59e0b"] : ["ONLINE", "#22c55e"];

  return (
    <div className="apic">
      <a className="apic-back" href="#/">← KI Dashboard</a>
      <h1>System Monitor</h1>
      <p className="apic-sub">ស្ថានភាព service តាម port</p>
      <button className="apic-btn" onClick={run}>Refresh</button>
      <ul className="apic-list" style={{ marginTop: 14 }}>
        {SERVICES.map((s) => {
          const [label, color] = state(st[s.name]);
          return (
            <li key={s.name}>
              <span className="apic-p">{s.name} :{s.port}</span>
              <span className="apic-s" style={{ color }}>{label}</span>
              <span className="apic-t">{st[s.name] ? st[s.name].ms + "ms" : ""}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
