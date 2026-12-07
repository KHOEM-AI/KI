import { useEffect, useState } from "react";
import {
  Activity, Cpu, Database, Layers3, Moon, Sun,
  RefreshCw, ShieldCheck, Server, Settings,
  Wifi, Zap
} from "lucide-react";
import { kiApi } from "./api.mjs";
import { PROJECTS } from "./ProjectPage";

type Status = "loading" | "online" | "offline";

export default function App() {
  const [dark, setDark] = useState(localStorage.getItem("ki-theme") !== "light");
  useEffect(() => { localStorage.setItem("ki-theme", dark ? "dark" : "light"); }, [dark]);
  const [status, setStatus] = useState<Status>("loading");
  const [data, setData] = useState<Record<string, unknown>>({});
  const [error, setError] = useState("");

  async function loadData() {
    setStatus("loading");
    setError("");

    try {
      const health = await kiApi.health();
      setData({ health });
      setStatus("online");

      const results = await Promise.allSettled([
        kiApi.colors(),
        kiApi.scans(),
        kiApi.registry()
      ]);

      setData({
        health,
        colors: results[0].status === "fulfilled"
          ? results[0].value : "Unavailable",
        scans: results[1].status === "fulfilled"
          ? results[1].value : "Unavailable",
        registry: results[2].status === "fulfilled"
          ? results[2].value : "Unavailable"
      });
    } catch (err) {
      setStatus("offline");
      setError(err instanceof Error ? err.message : "Connection failed");
    }
  }

  useEffect(() => {
    void loadData();
  }, []);

  const items = [
    { name: "API Health", icon: Activity, value: status.toUpperCase() },
    { name: "Colors", icon: Layers3, value: data.colors === "Unavailable" ? "Unavailable" : data.colors !== undefined ? "Connected" : "—" },
    { name: "Scans", icon: ShieldCheck, value: data.scans === "Unavailable" ? "Unavailable" : data.scans !== undefined ? "Connected" : "—" },
    { name: "Registry", icon: Database, value: data.registry === "Unavailable" ? "Unavailable" : data.registry !== undefined ? "Connected" : "—" }
  ];

  return (
    <main className={dark ? "app dark" : "app light"}>
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon"><Zap size={25} /></div>
          <div>
            <strong>KI</strong>
            <small>INTELLIGENCE SYSTEM</small>
          </div>
        </div>

        <div className="nav-label">WORKSPACE</div>
        <a className="nav-item selected" href="#/"><Activity /> Overview</a>
        <a className="nav-item" href="#/api-center"><Server /> API Center</a>
        <a className="nav-item" href="#/apps"><Layers3 /> Apps</a>
        <div className="nav-label">PROJECTS</div>
        {PROJECTS.map((p) => (
          <a className="nav-item" key={p} href={"#/project/" + p}><Server /> {p}</a>
        ))}
        <a className="nav-item" href="#/registry"><Database /> Data Registry</a>
        <a className="nav-item" href="#/monitor"><Cpu /> System Monitor</a>

        <div className="sidebar-bottom">
          <div className="nav-item"><Settings /> Settings</div>
          <div className="version">KI UI · Version 1.0</div>
        </div>
      </aside>

      <section className="content">
        <header className="topbar">
          <div>
            <span className="eyebrow">KI CONTROL CENTER</span>
            <h1>Dashboard</h1>
          </div>

          <div className="top-actions">
            <span className={`status-pill ${status}`}>
              <span className="status-dot" />
              {status === "online" ? "API Online" :
               status === "offline" ? "API Offline" : "Checking"}
            </span>

            <button
              className="icon-button"
              onClick={() => setDark(!dark)}
              title="Toggle theme"
            >
              {dark ? <Sun /> : <Moon />}
            </button>

            <button className="icon-button" onClick={loadData} title="Refresh">
              <RefreshCw />
            </button>
          </div>
        </header>

        <section className="welcome">
          <div>
            <span className="eyebrow">SYSTEM OVERVIEW</span>
            <h2>Welcome to KI</h2>
            <p>Central intelligence and API management dashboard.</p>
          </div>
          <div className="welcome-art"><Zap size={72} /></div>
        </section>

        <div className="section-heading">
          <h2>System Services</h2>
          <span>Live connection status</span>
        </div>

        <div className="cards">
          {items.map(({ name, icon: Icon, value }) => (
            <article className="service-card" key={name}>
              <div className="card-top">
                <span className="service-icon"><Icon /></span>
                <span className="card-indicator" />
              </div>
              <p>{name}</p>
              <strong>{value}</strong>
            </article>
          ))}
        </div>

        <div className="section-heading">
          <h2>API Connection</h2>
          <span>KI Backend · Port 5001</span>
        </div>

        <section className="connection-card">
          <div className="connection-icon"><Wifi size={25} /></div>
          <div className="connection-info">
            <strong>KI API Server</strong>
            <p>127.0.0.1:5001</p>
          </div>
          <button className="glow-button" onClick={loadData}>
            <RefreshCw size={16} /> Refresh API
          </button>
        </section>

        {error && (
          <div className="error-message">
            API connection failed: {error}
          </div>
        )}

        <section className="data-panel">
          <div className="section-heading">
            <h2>API Response</h2>
            <span>Read-only preview</span>
          </div>
          <pre>{JSON.stringify(data, null, 2)}</pre>
        </section>

        <footer>KI Dashboard · Connected to existing KI API</footer>
      </section>
    </main>
  );
}
