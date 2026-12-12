// Author: Mustafa Alp Yılmaz   AI-assisted: yes (Claude Code drafted, reviewed by author)
// Virtual ESP32 greenhouse node: same MQTT contract and behaviour as firmware/greenhouse.ino,
// so the whole system can run end to end without hardware (the brief allows simulators if
// sensor values are realistic - here: daily cycle + noise + soil drying/watering dynamics).
//
// Options (environment variables):
//   SAMPLE_MS=5000   sampling period       SIM_SPEED=1     day-cycle speed-up (60 = one simulated hour per real minute)
//   SIM_DRY=0.4      soil % lost / sample  SIM_SPIKE=0     chance (0..1) of a temperature spike (anomaly demo)
//   BLACKOUT=20:40   lose "Wi-Fi" from second 20 to 40 (offline buffering + edge rule demo)
import mqtt from 'mqtt';
import { MQTT_URL, TOPICS, EDGE } from './config.js';

const SAMPLE_MS = Number(process.env.SAMPLE_MS ?? 5000);
const SPEED = Number(process.env.SIM_SPEED ?? 1);
const DRY = Number(process.env.SIM_DRY ?? 0.4);
const SPIKE = Number(process.env.SIM_SPIKE ?? 0);
const [BO_FROM, BO_TO] = (process.env.BLACKOUT ?? '').split(':').map(Number);
const BUF_MAX = 500;

const rnd = (a) => (Math.random() - 0.5) * 2 * a;
let soil = 55, pumpOn = false, mode = 'AUTO';
const buffer = [];           // offline buffer: {topic, payload}
let client = null, online = false;
const t0 = Date.now();

function connect() {
  client = mqtt.connect(MQTT_URL, {
    clientId: process.env.MQTT_DEVICE_USER,
    username: process.env.MQTT_DEVICE_USER,
    password: process.env.MQTT_DEVICE_PASS,
    reconnectPeriod: 2000,
    will: { topic: TOPICS.status, payload: 'offline', qos: 1, retain: true }, // Last Will
  });
  client.on('connect', () => {
    online = true;
    console.log('[sim] online');
    client.publish(TOPICS.status, 'online', { qos: 1, retain: true });
    client.subscribe(TOPICS.pumpSet, { qos: 1 });
    publishPump();
    flushBuffer();
  });
  client.on('close', () => { online = false; });
  client.on('error', (e) => console.error('[sim]', e.message));
  client.on('message', (_t, p) => {
    const cmd = p.toString().trim().toUpperCase();
    if (!['ON', 'OFF', 'AUTO'].includes(cmd)) return;
    mode = cmd;
    if (cmd === 'ON') pumpOn = true;
    if (cmd === 'OFF') pumpOn = false;
    console.log('[sim] command', cmd);
    publishPump();
  });
}

function publishPump() {
  if (online) client.publish(TOPICS.pumpState, JSON.stringify({ state: pumpOn ? 'ON' : 'OFF', mode }), { qos: 1, retain: true });
}
function flushBuffer() {
  if (!buffer.length) return;
  console.log(`[sim] replaying ${buffer.length} buffered readings`);
  while (buffer.length) { const m = buffer.shift(); client.publish(m.topic, m.payload, { qos: 1 }); }
}

// EDGE RULE: runs locally, no network needed (hysteresis avoids rapid on/off switching).
function edgeRule() {
  if (mode !== 'AUTO') return;
  const before = pumpOn;
  if (soil < EDGE.soilOn) pumpOn = true;
  else if (soil > EDGE.soilOff) pumpOn = false;
  if (before !== pumpOn) { console.log(`[sim] edge rule: pump ${pumpOn ? 'ON' : 'OFF'} (soil ${soil.toFixed(1)}%)`); publishPump(); }
}

function sample() {
  const sec = (Date.now() - t0) / 1000;
  // blackout simulation
  if (BO_FROM && sec >= BO_FROM && sec < BO_TO && client) { console.log('[sim] --- Wi-Fi lost ---'); client.end(true); client = null; online = false; }
  if (BO_TO && sec >= BO_TO && !client) { console.log('[sim] --- Wi-Fi back ---'); connect(); }

  const virtual = new Date(t0 + (Date.now() - t0) * SPEED);          // local clock, optionally sped up
  const hour = virtual.getHours() + virtual.getMinutes() / 60;
  let temperature = 24 + 6 * Math.sin(((hour - 9) / 24) * 2 * Math.PI) + rnd(0.3);
  if (Math.random() < SPIKE) temperature += 15;
  const humidity = Math.min(95, Math.max(20, 62 - (temperature - 24) * 2.2 + rnd(1.5)));
  const light = Math.max(0, Math.sin(((hour - 6) / 12) * Math.PI)) * 100 + rnd(2);
  soil = Math.min(100, Math.max(0, soil - DRY * (1 + Math.max(0, temperature - 24) / 20) + (pumpOn ? 2.5 : 0) + rnd(0.1)));
  edgeRule();

  const ts = Math.floor(Date.now() / 1000);
  const vals = { temperature, humidity, soil, light: Math.max(0, light) };
  for (const [name, v] of Object.entries(vals)) {
    const topic = `${TOPICS.sensors}/${name}`;
    const payload = JSON.stringify({ v: Number(v.toFixed(1)), ts });
    if (online) client.publish(topic, payload, { qos: 0 });
    else { if (buffer.length >= BUF_MAX) buffer.shift(); buffer.push({ topic, payload }); }
  }
}

connect();
setInterval(sample, SAMPLE_MS);
process.on('SIGINT', () => { client?.end(false, () => process.exit(0)); setTimeout(() => process.exit(0), 500); });
