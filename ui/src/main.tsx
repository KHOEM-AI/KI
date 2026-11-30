import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import ApiCenter from "./ApiCenter";
import { Registry, Monitor } from "./Pages";
import "./styles.css";

function Root() {
  const [hash, setHash] = React.useState(window.location.hash);
  React.useEffect(() => {
    const on = () => setHash(window.location.hash);
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  if (hash === "#/api-center") return <ApiCenter />;
  if (hash === "#/registry") return <Registry />;
  if (hash === "#/monitor") return <Monitor />;
  return <App />;
}

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <Root />
  </React.StrictMode>
);
