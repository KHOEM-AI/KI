const API = import.meta.env.VITE_KI_API_URL || "";

async function request(path) {
  const response = await fetch(`${API}/api/${path}`, {
    headers: { Accept: "application/json" }
  });

  if (!response.ok) {
    throw new Error(`KI API error: ${response.status}`);
  }

  return response.json();
}

export const kiApi = {
  health: () => request("healthz"),
  colors: () => request("colors"),
  scans: () => request("scans"),
  registry: () => request("registry")
};
