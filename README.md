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
