// Gives a signed-in user access to the dashboard team, but only when the email address is
// confirmed and belongs to an allowed domain (ALLOWED_DOMAINS, comma separated; default rhenus.com).
// Called by the web page after every sign-in. Safe to call many times.

const TEAM_ID = process.env.TEAM_ID || "rplnl-team";

export default async ({ req, res, log, error }) => {
  const userId = req.headers["x-appwrite-user-id"];
  if (!userId) return res.json({ ok: false, status: "signed_out" }, 401);

  const endpoint = process.env.APPWRITE_FUNCTION_API_ENDPOINT;
  const headers = {
    "content-type": "application/json",
    "x-appwrite-project": process.env.APPWRITE_FUNCTION_PROJECT_ID,
    "x-appwrite-key": req.headers["x-appwrite-key"]
  };
  const call = async (method, path, body) => {
    const r = await fetch(endpoint + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
    const data = await r.json().catch(() => ({}));
    return { status: r.status, data };
  };

  try {
    const u = await call("GET", "/users/" + encodeURIComponent(userId));
    if (u.status !== 200) { error("user lookup " + u.status); return res.json({ ok: false, status: "error" }, 500); }
    const email = String(u.data.email || "").toLowerCase();
    const domains = (process.env.ALLOWED_DOMAINS || "rhenus.com").split(",").map(d => d.trim().toLowerCase()).filter(Boolean);
    if (!email || !domains.some(d => email.endsWith("@" + d))) return res.json({ ok: false, status: "domain", domains });
    if (!u.data.emailVerification) return res.json({ ok: false, status: "unverified" });

    const m = await call("POST", "/teams/" + TEAM_ID + "/memberships", { userId, roles: [] });
    if (m.status === 201 || m.status === 200) { log("added " + email); return res.json({ ok: true, status: "member" }); }
    if (m.status === 409) return res.json({ ok: true, status: "member" });
    error("membership " + m.status + " " + (m.data && m.data.message));
    return res.json({ ok: false, status: "error" }, 500);
  } catch (e) {
    error(String(e && e.message || e));
    return res.json({ ok: false, status: "error" }, 500);
  }
};
