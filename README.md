# Smart Greenhouse – IoT Mentoring Project 2026

ESP32 greenhouse node → MQTT broker → backend (SQLite, alerts, analytics) → web dashboard, with remote pump control.
Team: Mustafa Alp Yılmaz (individual project) · Scenario: smart greenhouse / plant care · Topic base: `ibu/team1/greenhouse`

## Architecture (4 layers)

```
Devices:      DHT22 (digital) + soil moisture (analog) + LDR (analog) + relay/pump  -> ESP32 (edge rule)
Connectivity: Wi-Fi + MQTT (username/password, per-device ACL)
Data platform: broker -> backend/server.js -> SQLite (timestamped readings, alerts)
Application:  dashboard (live values, 24 h charts, min/max/avg, alerts, pump control, analytics)
```

## Quick start (no hardware needed)

Requires Node.js ≥ 22.13. Four terminals, from `backend/`:

```powershell
npm install
npm run setup        # creates ../.env with random passwords (git-ignored)
npm run broker       # terminal 1: dev MQTT broker (auth + ACL)
npm run server       # terminal 2: backend + dashboard on http://localhost:3000
npm run simulator    # terminal 3: virtual ESP32
npm run seed         # optional, DEMO ONLY: back-fill 24 h of synthetic history
npm test             # unit tests for the analytics module
npm run check        # broker security check (broker must be running)
```

Simulator options: `SAMPLE_MS=1000`, `BLACKOUT=20:50` (lose Wi-Fi from s20 to s50: pump rule keeps working, readings are buffered and replayed), `SIM_SPIKE=0.02` (anomaly demo), `SIM_DRY=1` (soil dries faster). In PowerShell: `$env:BLACKOUT="20:50"; npm run simulator`.

## Real hardware

1. Wire it as in [docs/WIRING.md](docs/WIRING.md).
2. Copy `firmware/greenhouse/secrets.h.example` → `secrets.h` and fill it (broker IP = your PC; device user/password from `.env`).
3. Install libraries *PubSubClient* and *DHT sensor library*, open `greenhouse.ino`, select an ESP32 board, upload.
4. Calibrate `SOIL_RAW_DRY` / `SOIL_RAW_WET` (reading in air / in water).
5. Demo tip: use a phone hotspot if the room Wi-Fi blocks port 1883.

Wokwi (no hardware): create an ESP32 project, add DHT22, two potentiometers (soil/LDR on GPIO34/35) and a relay on GPIO26, paste `greenhouse.ino`. Wokwi cannot reach `localhost`; use its private gateway or a public cloud broker (e.g. HiveMQ Cloud with its own credentials) and change `MQTT_URL` in `.env`.

## Mosquitto (Docker, closer to production)

```powershell
docker run --rm -v ${PWD}/mosquitto:/work eclipse-mosquitto:2 sh -c "mosquitto_passwd -b -c /work/passwd backend <BACKEND_PASS> && mosquitto_passwd -b /work/passwd esp32-greenhouse-1 <DEVICE_PASS>"
docker compose up -d
```
Use the passwords from `.env`. The `acl` file mirrors the rules in `backend/broker.js`.

## MQTT contract

| Topic | Dir | QoS | Payload |
|---|---|---|---|
| `…/sensors/{temperature,humidity,soil,light}` | device→backend | 0 | `{"v":24.5,"ts":<epoch s>}` |
| `…/pump/set` | dashboard→device | 1 | `ON` / `OFF` / `AUTO` |
| `…/pump/state` | device→all | 0 (ESP32), **retained** | `{"state":"ON","mode":"AUTO"}` |
| `…/status` | device→all | `online`: 0, Last Will `offline`: 1; retained | `online` / `offline` |

Backend wildcard subscription: `ibu/team1/greenhouse/sensors/#`.
*Why QoS 0 for sensors:* values are periodic, a lost one is replaced 5 s later. *QoS 1* is used for the command `pump/set` (published and subscribed at QoS 1) and for the Last Will. *Limitation:* the ESP32 library PubSubClient can only **publish** at QoS 0, so `pump/state`, `online` and the buffered replay from the real firmware are QoS 0; the retained flag still gives new subscribers the last state. The Node simulator publishes these at QoS 1.

## Requirement map

| # | Requirement | Where |
|---|---|---|
| 1 | ≥3 sensors, analog + digital | `greenhouse.ino` |
| 2 | Actuator | relay + pump |
| 3 | MQTT, topic tree, wildcard, QoS | table above, `server.js` |
| 4 | ≥24 h timestamped storage | SQLite `readings` |
| 5 | Dashboard, charts, min/max/avg 24 h | `dashboard/index.html`, `/api/stats` |
| 6 | Alerts | `server.js` `checkThresholds` (+ Telegram if configured) |
| 7 | Edge rule | `greenhouse.ino` `edgeRule()` (<30 % on, >60 % off) |
| 8 | Remote control + retained state | dashboard buttons → `pump/set` → `pump/state` |
| 9 | Security | broker auth + ACL, random passwords, `.env`/`secrets.h` git-ignored, [docs/THREATS.md](docs/THREATS.md) |
| Ext. | Offline buffering; analytics (z-score anomaly, trend, dry-forecast) | firmware buffer; `analytics.js` |

## Credits / external references
List every tutorial or snippet you used here with a link (course rule). Libraries: mqtt.js, Aedes, PubSubClient, Adafruit DHT.
