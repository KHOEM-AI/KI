// KI AI vision for POST /api/scan: {image: base64, media_type} -> {items:[{label,km,count}], note, approx:true}
// Needs ANTHROPIC_API_KEY in ~/KI/.env. The photo is sent to the Anthropic API; nothing is stored here.
const TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_B64 = 6_500_000, MAX_BODY = 7_000_000;
const hits = [];

export const PROMPT = `You count things in one photo.
List every distinct kind of object, animal, plant, fruit, vegetable, food or item that is clearly visible, and how many of each.
Rules:
- Count only what you can actually see. Do not invent items. If you are unsure of a number, give your best estimate.
- Use the common English singular name in lowercase for "label" (for example cup, bottle, person, mango, fish, tree). Also give the Khmer name in "km".
- If the photo is mainly scenery, list the main visible parts (for example mountain, sea, tree) with count 1 each.
- At most 30 kinds. Skip tiny background details.
Reply with JSON only, no other text:
{"items":[{"label":"bottle","km":"ដប","count":2}],"note":"one short Khmer sentence about anything that makes the count uncertain, or empty"}`;

export function parseItems(text) {
  const s = String(text ?? ""), a = s.indexOf("{"), b = s.lastIndexOf("}");
  if (a < 0 || b <= a) return null;
  let j;
  try { j = JSON.parse(s.slice(a, b + 1)); } catch { return null; }
  if (!j || !Array.isArray(j.items)) return null;
  const by = new Map();
  for (const it of j.items.slice(0, 60)) {
    const label = String(it?.label ?? "").trim().toLowerCase();
    const count = Math.round(Number(it?.count));
    if (!/^[a-z][a-z0-9 '\-]{0,39}$/.test(label) || !Number.isFinite(count) || count < 1 || count > 9999) continue;
    const km = String(it?.km ?? "").trim().slice(0, 40);
    const prev = by.get(label);
    if (prev) { prev.count = Math.min(9999, prev.count + count); if (!prev.km && km) prev.km = km; }
    else by.set(label, { label, km, count });
  }
  return { items: [...by.values()].slice(0, 30), note: String(j.note ?? "").trim().slice(0, 160) };
}

async function readBody(req) {
  const chunks = []; let n = 0;
  for await (const c of req) {
    n += c.length;
    if (n > MAX_BODY) throw Object.assign(new Error("too_large"), { status: 413 });
    chunks.push(c);
  }
  return Buffer.concat(chunks).toString("utf8");
}

export async function scanRoute(req, res, send, { env = process.env, fetchFn = fetch } = {}) {
  let b;
  try { b = JSON.parse(await readBody(req)); }
  catch (e) { return send(res, e.status === 413 ? 413 : 400, { error: e.status === 413 ? "រូបធំពេក" : "bad request" }); }
  const image = typeof b?.image === "string" ? b.image : "", type = String(b?.media_type ?? "");
  if (!TYPES.has(type) || !image || image.length > MAX_B64 || !/^[A-Za-z0-9+/]+={0,2}$/.test(image)) return send(res, 400, { error: "bad image" });
  const key = String(env.ANTHROPIC_API_KEY ?? "").trim();
  if (!key) return send(res, 503, { error: "មិនទាន់មាន ANTHROPIC_API_KEY ក្នុង ~/KI/.env" });
  const now = Date.now();
  while (hits.length && hits[0] < now - 60_000) hits.shift();
  if (hits.length >= 10) return send(res, 429, { error: "ច្រើនពេក សូមរង់ចាំមួយនាទី" });
  hits.push(now);
  const model = String(env.KI_VISION_MODEL || "claude-sonnet-5-5");
  let r;
  try {
    r = await fetchFn("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model, max_tokens: 1500, messages: [{ role: "user", content: [
        { type: "image", source: { type: "base64", media_type: type, data: image } },
        { type: "text", text: PROMPT } ] }] }),
      signal: AbortSignal.timeout(60_000),
    });
  } catch { return send(res, 502, { error: "ភ្ជាប់ AI មិនបាន (អ៊ីនធឺណិត?)" }); }
  if (!r.ok) {
    console.error("vision upstream status", r.status);
    return send(res, 502, { error: r.status === 401 ? "API key មិនត្រឹមត្រូវ" : "AI error " + r.status });
  }
  let out;
  try { out = await r.json(); } catch { return send(res, 502, { error: "AI ឆ្លើយមិនត្រឹមត្រូវ" }); }
  const text = (out.content || []).filter((p) => p.type === "text").map((p) => p.text).join("\n");
  const parsed = parseItems(text);
  if (!parsed) return send(res, 502, { error: "AI ឆ្លើយមិនត្រឹមត្រូវ" });
  send(res, 200, { ...parsed, approx: true, model });
}
