# Slides outline (12–18 slides, mostly diagrams and screenshots, `IoT2026_<Name>_Slides.pdf`)

Timing: 15 min talk + 8 min live demo + 7 min Q&A. Every slide: one picture, at most 3 short bullets.

| Min | Slide | Content |
|---|---|---|
| 0–3 | 1 Title | Smart Greenhouse, name, course |
| | 2 Problem | Plants dry out / overwatering; who benefits |
| | 3 Why IoT | Sense → connect → decide → act; not just a sensor link |
| 3–8 | 4 Architecture | 4-layer diagram |
| | 5 Connectivity | Wi-Fi vs BLE vs LoRa table |
| | 6 MQTT | Topic tree, wildcard, QoS choices, retained state, Last Will |
| | 7 Edge vs cloud | What runs on the ESP32, what happens offline |
| | 8 Security | Threat table, what is protected, the open gap |
| 8–12 | 9 Hardware | Wiring diagram / Wokwi screenshot |
| | 10 Firmware logic | Flow: sample → edge rule → publish / buffer |
| | 11 Backend and storage | SQLite schema, why not InfluxDB here |
| | 12 Dashboard | Screenshot, min/max/avg, analytics |
| 12–15 | 13 Testing | Results table (see REPORT_OUTLINE "Verified so far") |
| | 14 Problems solved | e.g. OneWire dependency, anomaly false alarms after seeding, slow Wokwi |
| | 15 AI use | What AI did, what you verified and changed |
| | 16 Lessons / future work | TLS, login, pump timer, real hardware |
| 15–23 | Live demo | Dashboard live → trigger alert → pump auto (edge rule) → remote ON/OFF → offline blackout (`BLACKOUT=20:50`) |

Demo checklist: phone hotspot ready, backend + simulator/Wokwi started before your slot, backup video recorded.
