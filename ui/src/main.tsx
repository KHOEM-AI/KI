import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import ApiCenter from "./ApiCenter";
import { Registry, Monitor } from "./Pages";
import Apps from "./Apps";
import ProjectPage from "./ProjectPage";
import "./styles.css";

function Root() {
  const [hash, setHash] = React.useState(window.location.hash);
  const kiTheme = localStorage.getItem("ki-theme") === "light" ? "light" : "dark";
  React.useEffect(() => {
    const on = () => setHash(window.location.hash);
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  const wrap = (n: React.ReactNode) => <div className={"app " + kiTheme} style={{ display: "block" }}>{n}</div>;
  if (hash === "#/api-center") return wrap(<ApiCenter />);
  if (hash === "#/registry") return wrap(<Registry />);
  if (hash === "#/monitor") return wrap(<Monitor />);
  if (hash === "#/apps") return wrap(<Apps />);
  if (hash.startsWith("#/project/")) return wrap(<ProjectPage project={decodeURIComponent(hash.slice(10))} />);
  return <App />;
}

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <Root />
  </React.StrictMode>
);
