// Author: Mustafa Alp Yılmaz   AI-assisted: yes (Claude Code drafted, reviewed by author)
// Shared settings. Change thresholds and topics HERE (the mentor may ask you to do it live).

import { fileURLToPath } from 'node:url';

export const BASE =process.env.MQTT_BASE ?? 'ibu/team1/greenhouse';
export const MQTT_URL = process.env.MQTT_URL ?? 'mqtt://127.0.0.1:1883';

export const TOPICS = {
  sensors: `${BASE}/sensors`,          // + /temperature | /humidity | /soil | /light
  sensorsWildcard: `${BASE}/sensors/#`, // wildcard subscription used by the backend
  pumpSet: `${BASE}/pump/set`,          // command: ON | OFF | AUTO   (QoS1)
  pumpState: `${BASE}/pump/state`,      // retained JSON {state, mode} (QoS1)
  status: `${BASE}/status`,             // retained "online"/"offline" (LWT)
};

export const SENSORS = ['temperature', 'humidity', 'soil', 'light'];
export const UNITS = { temperature: '°C', humidity: '%', soil: '%', light: '%' };

// Alert thresholds (notification when a value leaves [min, max]).
export const THRESHOLDS = {
  temperature: { min: 10, max: 35 },
  humidity: { min: 30, max: 90 },
  soil: { min: 20 },
  light: {},
};
export const ALERT_COOLDOWN_MS = 5 * 60 * 1000;

// Edge rule values live in the firmware too (kept here for documentation/simulator).
export const EDGE = { soilOn: 30, soilOff: 60 };

export const HTTP_PORT = Number(process.env.HTTP_PORT ?? 3000);
export const DB_PATH = process.env.DB_PATH ?? fileURLToPath(new URL('./data/greenhouse.db', import.meta.url));
