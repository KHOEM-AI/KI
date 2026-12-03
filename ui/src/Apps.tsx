import { useEffect, useState } from "react";
import { SERVICES } from "./services";
import type { Service } from "./services";

type State = { up: boolean; ms: number };

// Only UI pages that a person can open.
const PAGES: Service[] = SERVICES.filter((s) => s.kind === "ui");

// Use the same-origin KI proxy for checking and opening UI pages.
const urlOf = (s: Service) => s.url;

async function probe(s: Service): Promise<boolean> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 5000);
  try {
    const response = await fetch(s.url, {
      method: "GET",
      signal: ctl.signal,
      cache: "no-store"
    });
    return response.status < 500;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export default function Apps() {
  const [st, setSt] = useState<Record<string, State>>({});

  const run = () => {
    PAGES.forEach(async (s) => {
      const t0 = performance.now();
      const up = await probe(s);
      setSt((o) => ({ ...o, [s.name]: { up, ms: Math.round(performance.now() - t0) } }));
    });
  };

  useEffect(() => { run(); }, []);

  return (
    <div className="apic">
      <a className="apic-back" href="#/">← KI Dashboard</a>
      <h1>Apps</h1>
      <p className="apic-sub">ទំព័រទាំងអស់ក្នុងប្រព័ន្ធ · ចុច Open ដើម្បីបើក</p>
      <button className="apic-btn" onClick={run}>Refresh</button>
      <ul className="apic-list" style={{ marginTop: 14 }}>
        {PAGES.map((s) => {
          const v = st[s.name];
          const label = !v ? "..." : v.up ? "ONLINE" : "OFFLINE";
          const color = !v ? "#94a3b8" : v.up ? "#22c55e" : "#ef4444";
          return (
            <li key={s.name}>
              <span className="apic-p">{s.name} :{s.port}</span>
              <span className="apic-s" style={{ color }}>{label}</span>
              <span className="apic-t">{v ? v.ms + "ms" : ""}</span>
              <a className="apic-btn" href={urlOf(s)} target="_blank" rel="noopener noreferrer">Open</a>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
