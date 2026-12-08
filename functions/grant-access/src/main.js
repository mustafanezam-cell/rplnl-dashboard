// Gives a signed-in user access to the dashboard team (TEAM_ID, default rplnl-team).
// Rules: the account email must end in an allowed domain (ALLOWED_DOMAINS, comma separated;
// default rhenus.com) and the person must give the team code (secret variable TEAM_CODE).
// People already in the team pass without a code. After 10 wrong codes the account is locked
// out of this check until the owner clears the "codeFails" preference in Appwrite.
// Called by the web page after every sign-in. Safe to call many times. Sends no emails.
import { timingSafeEqual, createHash } from "node:crypto";

const TEAM_ID = process.env.TEAM_ID || "rplnl-team";
const MAX_FAILS = 10;
const same = (a, b) => timingSafeEqual(createHash("sha256").update(String(a)).digest(), createHash("sha256").update(String(b)).digest());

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

    const ms = await call("GET", "/users/" + encodeURIComponent(userId) + "/memberships");
    if (ms.status === 200 && (ms.data.memberships || []).some(m => m.teamId === TEAM_ID && m.confirm !== false)) {
      return res.json({ ok: true, status: "member" });
    }

    const email = String(u.data.email || "").toLowerCase();
    const domains = (process.env.ALLOWED_DOMAINS || "rhenus.com").split(",").map(d => d.trim().toLowerCase()).filter(Boolean);
    if (!email || !domains.some(d => email.endsWith("@" + d))) return res.json({ ok: false, status: "domain", domains });

    const teamCode = process.env.TEAM_CODE;
    if (!teamCode) { error("TEAM_CODE is not set"); return res.json({ ok: false, status: "error" }, 500); }

    const prefs = u.data.prefs || {};
    const fails = Number(prefs.codeFails || 0);
    if (fails >= MAX_FAILS) return res.json({ ok: false, status: "locked" });

    let code = "";
    try { code = String((req.bodyJson || JSON.parse(req.body || "{}")).code || "").trim(); } catch (e) { code = ""; }
    if (!code) return res.json({ ok: false, status: "code" });

    if (!same(code.toUpperCase(), teamCode.trim().toUpperCase())) {
      await call("PATCH", "/users/" + encodeURIComponent(userId) + "/prefs", { prefs: { ...prefs, codeFails: fails + 1 } });
      return res.json({ ok: false, status: fails + 1 >= MAX_FAILS ? "locked" : "code_wrong" });
    }

    const m = await call("POST", "/teams/" + TEAM_ID + "/memberships", { userId, roles: [] });
    if (m.status === 201 || m.status === 200 || m.status === 409) {
      if (fails) await call("PATCH", "/users/" + encodeURIComponent(userId) + "/prefs", { prefs: { ...prefs, codeFails: 0 } });
      log("added " + email);
      return res.json({ ok: true, status: "member" });
    }
    error("membership " + m.status + " " + (m.data && m.data.message));
    return res.json({ ok: false, status: "error" }, 500);
  } catch (e) {
    error(String(e && e.message || e));
    return res.json({ ok: false, status: "error" }, 500);
  }
};
