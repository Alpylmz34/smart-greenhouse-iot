# Technical report – outline and facts (8–15 pages, PDF: `IoT2026_<Name>_Report.pdf`)

**Rule:** write the text yourself, in your own words. This file only gives the structure the brief requires and the facts you can verify in the repo. Do not paste it into the report.

| # | Section | Facts / where to look | What YOU must add |
|---|---|---|---|
| 1 | Problem and scenario | Smart greenhouse: plants need soil moisture, temperature, humidity, light; watering is forgotten or wasteful | Who the user is, why it matters; why it is IoT and not just a WSN or M2M link (L1) |
| 2 | Architecture diagram | 4 layers in `README.md`; components: sensors, ESP32, Wi-Fi, broker, backend, SQLite, dashboard | Start from `docs/ARCHITECTURE.md`, check and redraw it; name every component (L2) |
| 3 | Hardware and wiring | `docs/WIRING.md`: DHT22 (digital), soil + LDR (analog ADC1), relay (digital out) | Real parts list with prices, wiring picture/Wokwi screenshot (L5) |
| 4 | Connectivity choice | Wi-Fi chosen | Compare with BLE and LoRa (and Zigbee/NB-IoT) on range, data rate, power, topology (L3) |
| 5 | MQTT design | Topic tree, QoS and payloads in `README.md`; wildcard `sensors/#`; retained `pump/state`; Last Will `status` | Explain why QoS 0 for sensors, QoS 1 for commands, and why ESP32 state messages are QoS 0 (library limit); short MQTT vs CoAP/HTTP comparison (L4) |
| 6 | Platform and storage | Node.js + Mosquitto/Aedes + SQLite | Justify with free tier, pricing, features, experience; relational vs time-series (InfluxDB) (L6, L9) |
| 7 | Edge vs cloud | Edge: `edgeRule()` (<30 % on, >60 % off), offline buffer 120 samples. Cloud: storage, alerts, analytics, dashboard | What still works with no internet (pump rule, buffering) (L8) |
| 8 | Security | `docs/THREATS.md`, random passwords, per-device ACL, git-ignored secrets | Rewrite the threat list in your words; say plain MQTT is a known gap (L7) |
| 9 | Dashboard + analytics | Live values, 24 h charts, min/max/avg, z-score anomaly, trend, dry-forecast | Your own screenshots (L9, L10) |
| 10 | Testing results | See "Verified so far" below | Add your own real-hardware numbers if you build it |
| 11 | Course concepts used | One paragraph per lecture L1–L10 | All ten, in your words |
| 12 | Limitations and future work | No TLS, dashboard without login, no pump max-run timer, simulated data in demo seed, firmware tested only in Wokwi (unless you build it) | Be honest |
| A | Appendix: AI usage log | `docs/AI_USAGE_LOG.md` | Fill it truthfully |

## Verified so far (real results, 12 Dec 2026)
- `npm test`: 2 analytics unit tests pass.
- Simulator → Aedes broker (auth) → backend → SQLite → dashboard: readings stored and 24 h min/max/avg returned.
- Remote pump command `ON`/`AUTO` through `pump/set`; retained `pump/state` returned to the backend.
- Wi-Fi blackout (simulator): 44 readings buffered and replayed; edge rule kept switching the pump.
- Firmware in Wokwi (ESP32): compiled, connected to Wi-Fi and a public MQTT broker, readings arrived with NTP timestamps, `pump/set` ON/AUTO worked, soil = 0 % switched the pump on, backend raised "soil too low".
- Mosquitto 2 in Docker and the dev broker (`npm run check`, 24 Dec): anonymous and wrong password refused, device cannot write `pump/set`.
- Not yet tested: real ESP32 + real sensors; offline buffering on the firmware; Telegram alerts; MQTT over TLS.
