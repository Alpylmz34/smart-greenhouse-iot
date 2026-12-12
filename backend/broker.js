// Author: Mustafa Alp Yılmaz   AI-assisted: yes (Claude Code drafted, reviewed by author)
// Development MQTT broker (Aedes) with the SAME security model as mosquitto/ in docker-compose:
//   - username/password required, anonymous clients refused
//   - per-device accounts + topic ACL (device can only publish sensors/state/status
//     and only read pump/set; backend can do everything under BASE)
import net from 'node:net';
import Aedes from 'aedes';
import { BASE } from './config.js';

const users = {
  [process.env.MQTT_BACKEND_USER]: { pass: process.env.MQTT_BACKEND_PASS, role: 'backend' },
  [process.env.MQTT_DEVICE_USER]: { pass: process.env.MQTT_DEVICE_PASS, role: 'device' },
};
if (!process.env.MQTT_BACKEND_PASS || !process.env.MQTT_DEVICE_PASS) {
  console.error('Missing credentials. Run `npm run setup` first.');
  process.exit(1);
}

const startsWith = (topic, p) => topic === p || topic.startsWith(p + '/');
const devicePub = (t) => startsWith(t, `${BASE}/sensors`) || t === `${BASE}/pump/state` || t === `${BASE}/status`;
const deviceSub = (t) => t === `${BASE}/pump/set`;

const broker = await Aedes.createBroker();

broker.authenticate = (client, username, password, cb) => {
  const u = users[username];
  const ok = u && password && password.toString() === u.pass;
  if (ok) client.role = u.role;
  cb(null, !!ok); // false => client is refused (no anonymous access)
};
broker.authorizePublish = (client, packet, cb) => {
  if (!client) return cb(null); // internal publishes (e.g. $SYS)
  if (client.role === 'backend' ? startsWith(packet.topic, BASE) : devicePub(packet.topic)) return cb(null);
  cb(new Error('publish denied: ' + packet.topic));
};
broker.authorizeSubscribe = (client, sub, cb) => {
  if (client.role === 'backend' ? sub.topic.startsWith(BASE) : deviceSub(sub.topic)) return cb(null, sub);
  cb(new Error('subscribe denied: ' + sub.topic));
};

const port = Number(new URL(process.env.MQTT_URL ?? 'mqtt://127.0.0.1:1883').port || 1883);
net.createServer(broker.handle).listen(port, '0.0.0.0', () => console.log(`[broker] Aedes listening on :${port}`));
broker.on('clientDisconnect', (c) => console.log('[broker] disconnected', c.id));
broker.on('client', (c) => console.log('[broker] connected', c.id, c.role));
