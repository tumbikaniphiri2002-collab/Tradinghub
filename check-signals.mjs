// Checks every Volatility market for the Over 4 / Under 5 signal and sends a phone notification through ntfy.sh.
// Runs on GitHub's servers every 5 minutes, so it works even when your phone and the website are closed.
import WebSocket from "ws";
import fs from "node:fs";

const TOPIC     = process.env.NTFY_TOPIC;                       // secret, set in GitHub (see README)
const THRESHOLD = parseFloat(process.env.THRESHOLD || "54");    // percent
const SITE_URL  = process.env.SITE_URL || "";                   // optional: tapping the notification opens it
const TEST      = process.env.TEST === "1";
const WS_URL    = process.env.WS_URL || "wss://ws.derivws.com/websockets/v3?app_id=1089";
const NTFY      = process.env.NTFY_BASE || "https://ntfy.sh";
const STATE     = process.env.STATE_FILE || "state.json";

const MK = {
  R_10: "Volatility 10", R_25: "Volatility 25", R_50: "Volatility 50", R_75: "Volatility 75", R_100: "Volatility 100",
  "1HZ10V": "Volatility 10 (1s)", "1HZ15V": "Volatility 15 (1s)", "1HZ25V": "Volatility 25 (1s)",
  "1HZ30V": "Volatility 30 (1s)", "1HZ50V": "Volatility 50 (1s)", "1HZ75V": "Volatility 75 (1s)",
  "1HZ90V": "Volatility 90 (1s)", "1HZ100V": "Volatility 100 (1s)",
};

if (!TOPIC) { console.error("NTFY_TOPIC secret is missing. Add it in Settings > Secrets and variables > Actions."); process.exit(1); }

async function push(title, message, priority = "high") {
  const headers = { Title: title, Priority: priority, Tags: "chart_with_upwards_trend" };
  if (SITE_URL) headers.Click = SITE_URL;
  const r = await fetch(`${NTFY}/${encodeURIComponent(TOPIC)}`, { method: "POST", headers, body: message });
  if (!r.ok) throw new Error("ntfy answered " + r.status);
}

if (TEST) {
  await push("Trading Hub test", "Notifications from GitHub are working.");
  console.log("Test notification sent.");
  process.exit(0);
}

function getHistory() {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(WS_URL);
    const out = {};
    const keys = Object.keys(MK);
    const timer = setTimeout(() => { ws.terminate(); Object.keys(out).length ? resolve(out) : reject(new Error("timed out")); }, 40000);
    ws.on("open", () => keys.forEach((s, i) =>
      ws.send(JSON.stringify({ ticks_history: s, count: 1000, end: "latest", style: "ticks", req_id: i + 1 }))));
    ws.on("message", (m) => {
      let d; try { d = JSON.parse(m); } catch { return; }
      if (d.error || d.msg_type !== "history") return;
      const s = keys[d.req_id - 1];
      const pip = d.pip_size || 2;
      out[s] = d.history.prices.map((p) => parseInt(Number(p).toFixed(pip).slice(-1), 10));
      if (Object.keys(out).length === keys.length) { clearTimeout(timer); ws.close(); resolve(out); }
    });
    ws.on("error", (e) => { clearTimeout(timer); reject(e); });
  });
}

const data = await getHistory();
let prev = {};
try { prev = JSON.parse(fs.readFileSync(STATE, "utf8")); } catch {}

const now = {};
const fresh = [];
for (const [s, D] of Object.entries(data)) {
  if (D.length < 900) continue;
  const over4 = (100 * D.filter((d) => d > 4).length) / D.length;   // digits 5-9
  const under5 = 100 - over4;                                         // digits 0-4
  [["Over 4", over4], ["Under 5", under5]].forEach(([name, pct]) => {
    const key = s + "|" + name;
    // stay "active" until it falls 1 point below the threshold, so it does not ping again and again near the line
    if (pct >= THRESHOLD || (prev[key] && pct >= THRESHOLD - 1)) {
      now[key] = true;
      if (pct >= THRESHOLD && !prev[key]) fresh.push({ market: MK[s], name, pct });
    }
  });
}

fs.writeFileSync(STATE, JSON.stringify(now));
console.log(`Checked ${Object.keys(data).length} markets. Active: ${Object.keys(now).length}. New alerts: ${fresh.length}.`);

if (fresh.length) {
  fresh.sort((a, b) => b.pct - a.pct);
  const lines = fresh.map((f) => `${f.market}: ${f.name} at ${f.pct.toFixed(1)}%`);
  await push(
    fresh.length === 1 ? `${fresh[0].name} signal: ${fresh[0].market}` : `${fresh.length} Over 4 / Under 5 signals`,
    lines.join("\n") + `\nLast 1000 ticks, normal is 50%.`
  );
  console.log("Notification sent:\n" + lines.join("\n"));
}
