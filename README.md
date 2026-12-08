# RPLNL Dashboard

Team dashboard for ROCS shipment files. Drop a printscreen, check the values, save.

- `site/` — the web page (static). Hosted on Appwrite Sites.
- `site/config.js` — Appwrite project ID and resource IDs (public values, no secrets).
- `functions/read-printscreen/` — Appwrite Function that sends the printscreen to the Claude API and returns the fields.

## Appwrite setup

| Thing | ID |
|---|---|
| Database | `rplnl` |
| Table | `shipments` (row ID = RPLNL file number) |
| Function | `read-printscreen` (Node, needs secret variable `ANTHROPIC_API_KEY`) |
| Team | `rplnl-team` (members can read/write the table and run the function) |

Optional function variable `CLAUDE_MODEL` overrides the model (default `claude-sonnet-5-5`).

## Rules the tool follows

- A file number that already exists is updated, never added twice. Owner, Booked, Pre-alert, Invoiced and Remarks are kept.
- MOT, Service and Direction are found in the Internal remark text, in any order, by matching the dropdown lists.
- POL = Origin code, POD = Dest code, exactly as shown in ROCS.

## Accounts

- People create their own account on the dashboard with their work email, a password of their choice and the team code. No emails are sent.
- The `grant-access` function adds them to team `rplnl-team` when the email ends in `@rhenus.com` (variable `ALLOWED_DOMAINS`, comma separated; keep `allowedDomains` in `site/config.js` the same) and the code matches the secret variable `TEAM_CODE`.
- To change the team code: Appwrite console → Functions → grant-access → Settings → Environment variables → `TEAM_CODE`, then redeploy the function. People already in the team keep their access.
- After 10 wrong codes an account is blocked from this check. To unblock: Appwrite console → Auth → the user → Preferences → set `codeFails` to 0.
- Forgotten password: reset it in Appwrite console → Auth → the user → Update password.
- To remove someone: Appwrite console → Auth → Teams → rplnl-team → remove the member (or block the user).
- "Online now" in the header uses Appwrite presences; each open tab shows up and disappears when it is closed.
- Test phase: while `testMode` is `true`, the dashboard opens without sign-in; the "Sign in / Create account" button in the top bar leads to the account screens.
- Switching test mode off: set `testMode: false` in `site/config.js`, and remove the `users` role from the `shipments` table permissions and from the `read-printscreen` execute permissions, so only team members get in.
