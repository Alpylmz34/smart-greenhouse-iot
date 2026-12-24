// Author: Mustafa Alp Yılmaz   AI-assisted: yes (Claude Code drafted, reviewed by author)
// Security check against a running broker: auth refused without password + ACL enforced.
// Usage: npm run check   (broker from MQTT_URL, credentials from ../.env)
import mqtt from 'mqtt';
import { BASE, MQTT_URL, TOPICS } from './config.js';

const { MQTT_BACKEND_USER: bu, MQTT_BACKEND_PASS: bp, MQTT_DEVICE_USER: du, MQTT_DEVICE_PASS: dp } = process.env;
const connect = (username, password) => mqtt.connectAsync(MQTT_URL, { username, password, reconnectPeriod: 0, connectTimeout: 4000 });
let failed = 0;
const report = (name, ok) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`); if (!ok) failed++; };

for (const [name, user, pass] of [['anonymous client refused', undefined, undefined], ['wrong password refused', du, 'wrong']]) {
  try { (await connect(user, pass)).end(true); report(name, false); } catch { report(name, true); }
}

const backend = await connect(bu, bp);
const device = await connect(du, dp);
const got = [];
const spy = `${BASE}/sensors/acl-check`;
backend.on('message', (t, p) => got.push(`${t} ${p}`));
await backend.subscribeAsync([TOPICS.sensorsWildcard, TOPICS.pumpSet], { qos: 1 });
await device.publishAsync(spy, 'allowed', { qos: 1 });
// Not awaited: the dev broker (Aedes) drops the connection instead of acknowledging a denied publish.
device.publish(TOPICS.pumpSet, 'forbidden', { qos: 1 }, () => {});
await new Promise((r) => setTimeout(r, 1500));
report('device may publish sensor data (wildcard delivery)', got.includes(`${spy} allowed`));
report('device may NOT write pump/set', !got.includes(`${TOPICS.pumpSet} forbidden`));
backend.end(true); device.end(true);
process.exit(failed ? 1 : 0);
