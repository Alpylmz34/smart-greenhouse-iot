// Author: Mustafa Alp Yılmaz   AI-assisted: yes (Claude Code drafted, reviewed by author)
// DEMO ONLY: back-fills the last 24 h of synthetic readings so the dashboard shows a full
// history immediately. Say so in the report - real data comes from the simulator/ESP32.
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { DB_PATH } from './config.js';

mkdirSync(dirname(DB_PATH), { recursive: true });
const db = new DatabaseSync(DB_PATH);
db.exec(`CREATE TABLE IF NOT EXISTS readings (id INTEGER PRIMARY KEY, sensor TEXT NOT NULL, value REAL NOT NULL, ts INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_readings ON readings(sensor, ts);`);
const ins = db.prepare('INSERT INTO readings (sensor, value, ts) VALUES (?, ?, ?)');
const rnd = (a) => (Math.random() - 0.5) * 2 * a;
const now = Date.now();
let soil = 55, n = 0;
db.exec('BEGIN');
for (let t = now - 24 * 3600e3; t < now - 60e3; t += 60e3) {            // 1 sample / minute
  const hour = new Date(t).getHours() + new Date(t).getMinutes() / 60;
  const temp = 24 + 6 * Math.sin(((hour - 9) / 24) * 2 * Math.PI) + rnd(0.3);
  const hum = 62 - (temp - 24) * 2.2 + rnd(1.5);
  const light = Math.max(0, Math.sin(((hour - 6) / 12) * Math.PI)) * 100 + rnd(2);
  soil -= 0.08; if (soil < 30) soil = 62;                                // edge rule watered it
  for (const [s, v] of [['temperature', temp], ['humidity', hum], ['soil', soil + rnd(0.2)], ['light', Math.max(0, light)]]) {
    ins.run(s, Number(v.toFixed(1)), t); n++;
  }
}
db.exec('COMMIT');
console.log(`Inserted ${n} synthetic readings into ${DB_PATH}`);
