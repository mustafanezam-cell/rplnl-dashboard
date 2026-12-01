// Reads one ROCS shipment-file printscreen with the Claude API and returns the fields as JSON.
// The API key stays here on the server (ANTHROPIC_API_KEY); the web page never sees it.

const PROMPT = `You are reading a printscreen of ONE shipment file screen from the ROCS freight forwarding system.
Copy values exactly as they are shown. Do not guess, do not correct spelling, do not translate. Use null for anything blank or unreadable.
If the picture has small red numbers drawn on top of it, those are annotations and are NOT part of any value.
If several images are given, they are overlapping tiles of the same printscreen, in reading order (left to right, top to bottom).

Reply with only one JSON object with these keys:
"file_number": the value in the "File number" field at the top (digits only),
"principal": the name shown next to the Principal code,
"shipper": the name in the "Relation" row under "Shipper address"; if that block is not visible, the name next to the Shipper code at the top,
"consignee": the name in the "Relation" row under "Consignee address"; if that block is not visible, the name next to the Consignee code at the top,
"customer_ref": the "Ref." field on the Shipper row at the top,
"sales_ref": the "Ref." field on the Consignee row at the top,
"commodity_code": the short code in the Commodity field,
"commodity_name": the description next to the Commodity code,
"qty": the "Pcs." number in Shipment item(s) total,
"weight_kg": the "Gwt.(kg)" number,
"volume_m3": the "Vol.(m3)" number,
"internal_remark": the full text typed in the "Internal remark" box, lines separated by \\n,
"origin_code": the code in the "Origin" field,
"dest_code": the code in the "Dest." field,
"incoterm": the code in the "Incoterms" field,
"loading_date": the date on the "1st Flight" row, written as YYYY-MM-DD (the screen shows DD-MM-YYYY).
Numbers must be plain JSON numbers.`;

const TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

function parseJson(text) {
  const tries = [text, (text.match(/```(?:json)?\s*([\s\S]*?)```/) || [])[1], text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)];
  for (const t of tries) {
    if (!t) continue;
    try { const v = JSON.parse(t); if (v && typeof v === "object") return v; } catch (e) { /* next */ }
  }
  return null;
}

export default async ({ req, res, log, error }) => {
  if (!req.headers["x-appwrite-user-id"]) return res.json({ ok: false, code: "unauthorized" }, 401);

  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) { error("ANTHROPIC_API_KEY is not set"); return res.json({ ok: false, code: "no_key" }, 500); }

  let body = req.bodyJson;
  if (!body || typeof body !== "object") { try { body = JSON.parse(req.body || "{}"); } catch (e) { body = {}; } }
  const images = Array.isArray(body.images) ? body.images : [];
  const valid = images.length >= 1 && images.length <= 4 && images.every(
    (i) => i && TYPES.has(i.mediaType) && typeof i.data === "string" && i.data.length > 100 && i.data.length < 7_000_000
  );
  if (!valid) return res.json({ ok: false, code: "bad_image" }, 400);

  const content = images.map((i) => ({ type: "image", source: { type: "base64", media_type: i.mediaType, data: i.data } }));
  content.push({ type: "text", text: PROMPT });

  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model: process.env.CLAUDE_MODEL || "claude-sonnet-5-5",
        max_tokens: 1024,
        messages: [{ role: "user", content }]
      }),
      signal: AbortSignal.timeout(26000)
    });
    if (!r.ok) {
      error(`Claude API ${r.status}: ${(await r.text()).slice(0, 500)}`);
      return res.json({ ok: false, code: "api_error", status: r.status }, 502);
    }
    const data = await r.json();
    const text = (data.content || []).filter((c) => c.type === "text").map((c) => c.text).join("");
    const fields = parseJson(text);
    if (!fields) { error("Unparseable reply: " + text.slice(0, 300)); return res.json({ ok: false, code: "bad_reply" }, 502); }
    log(`Read file ${fields.file_number ?? "?"} for user ${req.headers["x-appwrite-user-id"]}`);
    return res.json({ ok: true, fields });
  } catch (e) {
    error(String(e && e.message ? e.message : e));
    return res.json({ ok: false, code: e && e.name === "TimeoutError" ? "timeout" : "api_error" }, 504);
  }
};
