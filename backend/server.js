// Author: Mustafa Alp Yılmaz   AI-assisted: yes (Claude Code drafted, reviewed by author)
// Backend = data platform + application layer:
//   MQTT subscriber -> SQLite (timestamped) -> alert engine -> REST/SSE API -> dashboard
import http from 'node:http';
import { readFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import mqtt from 'mqtt';
import { BASE, MQTT_URL, TOPICS, SENSORS, UNITS, THRESHOLDS, ALERT_COOLDOWN_MS, HTTP_PORT, DB_PATH } from './config.js';
import { zScore, slopePerHour, minutesUntil } from './analytics.js';

// ---------- storage ----------
mkdirSync(dirname(DB_PATH), { recursive: true });
const db = new DatabaseSync(DB_PATH);
db.exec(`
  CREATE TABLE IF NOT EXISTS readings (id INTEGER PRIMARY KEY, sensor TEXT NOT NULL, value REAL NOT NULL, ts INTEGER NOT NULL);
  CREATE INDEX IF NOT EXISTS idx_readings ON readings(sensor, ts);
  CREATE TABLE IF NOT EXISTS alerts (id INTEGER PRIMARY KEY, ts INTEGER NOT NULL, sensor TEXT, level TEXT, message TEXT);
`);
const insReading = db.prepare('INSERT INTO readings (sensor, value, ts) VALUES (?, ?, ?)');
const insAlert = db.prepare('INSERT INTO alerts (ts, sensor, level, message) VALUES (?, ?, ?, ?)');

// ---------- live state ----------
const latest = {};                       // sensor -> {v, ts}
let pump = { state: 'UNKNOWN', mode: 'UNKNOWN' };
let deviceStatus = 'unknown';
const lastAlertAt = new Map();           // "sensor:kind" -> ms
const clients = new Set();               // SSE responses
const sse = (type, data) => { const m = `data: ${JSON.stringify({ type, data })}\n\n`; for (const c of clients) c.write(m); };

// ---------- alerts ----------
async function raiseAlert(sensor, level, message) {
  const key = `${sensor}:${level}`;
  const now = Date.now();
  if (now - (lastAlertAt.get(key) ?? 0) < ALERT_COOLDOWN_MS) return; // avoid spamming
  lastAlertAt.set(key, now);
  insAlert.run(now, sensor, level, message);
  console.log(`[ALERT] ${message}`);
  sse('alert', { ts: now, sensor, level, message });
  const { TELEGRAM_TOKEN: tok, TELEGRAM_CHAT_ID: chat } = process.env;
  if (tok && chat) {
    fetch(`https://api.telegram.org/bot${tok}/sendMessage`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chat_id: chat, text: `🌱 ${message}` }),
    }).catch((e) => console.error('telegram failed:', e.message));
  }
}

function checkThresholds(sensor, v) {
  const t = THRESHOLDS[sensor] ?? {};
  const u = UNITS[sensor];
  if (t.max !== undefined && v > t.max) raiseAlert(sensor, 'high', `${sensor} too high: ${v}${u} (limit ${t.max}${u})`);
  if (t.min !== undefined && v < t.min) raiseAlert(sensor, 'low', `${sensor} too low: ${v}${u} (limit ${t.min}${u})`);
}

function checkAnomaly(sensor, v, ts) {
  // Compare against the last 10 minutes only (needs >= 20 samples, see zScore) so old data cannot cause false alarms.
  const rows = db.prepare('SELECT value FROM readings WHERE sensor=? AND ts<? AND ts>=? ORDER BY ts DESC LIMIT 60').all(sensor, ts, ts - 600e3);
  const r = zScore(rows.map((x) => x.value), v);
  if (r?.anomaly) raiseAlert(sensor, 'anomaly', `${sensor} anomaly: ${v}${UNITS[sensor]} (z=${r.z.toFixed(1)})`);
}

// ---------- MQTT ----------
const client = mqtt.connect(MQTT_URL, {
  username: process.env.MQTT_BACKEND_USER,
  password: process.env.MQTT_BACKEND_PASS,
  clientId: 'greenhouse-backend',
  reconnectPeriod: 2000,
});
client.on('connect', () => {
  console.log('[mqtt] connected to', MQTT_URL);
  client.subscribe(TOPICS.sensorsWildcard, { qos: 0 });   // wildcard '#': all sensors
  client.subscribe([TOPICS.pumpState, TOPICS.status], { qos: 1 });
});
client.on('error', (e) => console.error('[mqtt]', e.message));

client.on('message', (topic, payload) => {
  const text = payload.toString();
  if (topic === TOPICS.status) { deviceStatus = text; sse('status', text); return; }
  if (topic === TOPICS.pumpState) {
    try { pump = JSON.parse(text); sse('pump', pump); } catch { /* ignore malformed */ }
    return;
  }
  if (!topic.startsWith(TOPICS.sensors + '/')) return;
  const sensor = topic.slice(TOPICS.sensors.length + 1);
  if (!SENSORS.includes(sensor)) return;
  let msg; try { msg = JSON.parse(text); } catch { return; }
  const v = Number(msg.v);
  if (!Number.isFinite(v)) return;
  // Device timestamps (epoch seconds) let buffered offline readings keep their real time.
  let ts = Number(msg.ts) * 1000;
  const now = Date.now();
  if (!(ts > now - 7 * 864e5 && ts < now + 5 * 6e4)) ts = now;
  insReading.run(sensor, v, ts);
  const fresh = now - ts < 60_000;
  if (!latest[sensor] || ts >= latest[sensor].ts) latest[sensor] = { v, ts };
  if (fresh) { sse('reading', { sensor, v, ts }); checkThresholds(sensor, v); checkAnomaly(sensor, v, ts); }
});

// ---------- queries ----------
function stats(hours = 24) {
  const since = Date.now() - hours * 3600e3;
  const q = db.prepare('SELECT MIN(value) min, MAX(value) max, AVG(value) avg, COUNT(*) n FROM readings WHERE sensor=? AND ts>=?');
  return Object.fromEntries(SENSORS.map((s) => [s, q.get(s, since)]));
}
function history(sensor, hours = 24, points = 240) {
  const since = Date.now() - hours * 3600e3;
  const bucket = Math.max(1000, Math.floor((hours * 3600e3) / points));
  return db.prepare('SELECT (ts / ?) * ? AS t, AVG(value) AS v FROM readings WHERE sensor=? AND ts>=? GROUP BY t ORDER BY t')
    .all(bucket, bucket, sensor, since);
}
function analytics() {
  const since = Date.now() - 30 * 60e3;
  const out = {};
  for (const s of SENSORS) {
    const pts = db.prepare('SELECT ts t, value v FROM readings WHERE sensor=? AND ts>=? ORDER BY ts').all(s, since);
    const slope = slopePerHour(pts);
    out[s] = { slopePerHour: slope };
  }
  const soil = latest.soil, slope = out.soil.slopePerHour;
  out.soilForecast = soil && THRESHOLDS.soil.min !== undefined
    ? { minutesUntilDry: minutesUntil(soil.v, THRESHOLDS.soil.min, slope) } : null;
  return out;
}

// ---------- HTTP ----------
const DASH = join(dirname(fileURLToPath(import.meta.url)), '..', 'dashboard');
const json = (res, code, obj) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)); };

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (req.method === 'GET' && url.pathname === '/api/state') {
    return json(res, 200, { latest, pump, deviceStatus, thresholds: THRESHOLDS, units: UNITS,
      alerts: db.prepare('SELECT * FROM alerts ORDER BY ts DESC LIMIT 20').all() });
  }
  if (req.method === 'GET' && url.pathname === '/api/stats') return json(res, 200, stats());
  if (req.method === 'GET' && url.pathname === '/api/history') {
    const s = url.searchParams.get('sensor');
    if (!SENSORS.includes(s)) return json(res, 400, { error: 'unknown sensor' });
    return json(res, 200, history(s, Number(url.searchParams.get('hours') ?? 24)));
  }
  if (req.method === 'GET' && url.pathname === '/api/analytics') return json(res, 200, analytics());
  if (req.method === 'GET' && url.pathname === '/api/stream') {
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive' });
    res.write(': hi\n\n'); clients.add(res); req.on('close', () => clients.delete(res)); return;
  }
  if (req.method === 'POST' && url.pathname === '/api/pump') {
    let body = '';
    req.on('data', (d) => { body += d; if (body.length > 1000) req.destroy(); });
    req.on('end', () => {
      let cmd; try { cmd = JSON.parse(body).cmd; } catch { /* below */ }
      if (!['ON', 'OFF', 'AUTO'].includes(cmd)) return json(res, 400, { error: 'cmd must be ON, OFF or AUTO' });
      client.publish(TOPICS.pumpSet, cmd, { qos: 1 }, (err) => err ? json(res, 502, { error: err.message }) : json(res, 200, { sent: cmd }));
    });
    return;
  }
  if (req.method === 'GET') {
    const file = url.pathname === '/' ? 'index.html' : null;   // only one static file is served
    if (file) { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return res.end(readFileSync(join(DASH, file))); }
  }
  json(res, 404, { error: 'not found' });
});
// Bind to localhost only: the dashboard has no login, so it must not be exposed on the network.
server.listen(HTTP_PORT, '127.0.0.1', () => console.log(`[http] dashboard on http://localhost:${HTTP_PORT}  (topic base: ${BASE})`));
