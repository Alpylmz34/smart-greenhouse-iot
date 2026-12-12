// Author: Mustafa Alp Yılmaz   AI-assisted: yes (Claude Code drafted, reviewed by author)
// Creates ../.env with RANDOM broker passwords (no default passwords - requirement 9).
// .env is git-ignored. Run once: npm run setup
import { existsSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';

const envPath = new URL('../.env', import.meta.url);
if (existsSync(envPath)) {
  console.log('.env already exists - leaving it untouched.');
  process.exit(0);
}
const pw = () => randomBytes(12).toString('base64url');
const lines = [
  'MQTT_URL=mqtt://127.0.0.1:1883',
  'MQTT_BASE=ibu/team1/greenhouse',
  'MQTT_BACKEND_USER=backend',
  `MQTT_BACKEND_PASS=${pw()}`,
  'MQTT_DEVICE_USER=esp32-greenhouse-1',
  `MQTT_DEVICE_PASS=${pw()}`,
  'HTTP_PORT=3000',
  '# Optional Telegram alerts:',
  'TELEGRAM_TOKEN=',
  'TELEGRAM_CHAT_ID=',
  '',
];
writeFileSync(envPath, lines.join('\n'));
console.log('Created .env with random passwords. Put the device credentials into firmware/greenhouse/secrets.h too.');
