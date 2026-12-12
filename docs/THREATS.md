# Threat list (starting point – rewrite and extend in your own words for the report)

| Threat | Risk for this system | Protection in the project | Still open |
|---|---|---|---|
| Default / weak passwords, Mirai-style botnet | Attacker logs in to the broker or device | No defaults: `npm run setup` generates random passwords; anonymous access refused | Rotate passwords; no physical-access protection |
| Sniffing MQTT on Wi-Fi | Passwords and readings visible on LAN | WPA2 Wi-Fi only | Plain MQTT on 1883. **Fix: TLS on 8883 (extension Security+)** |
| Command injection / rogue actuator control | Someone publishes `pump/set` | Topic ACL: device may only read `pump/set`, only the backend writes it; command whitelist (ON/OFF/AUTO) | Dashboard has no login (bound to 127.0.0.1) |
| Compromised device | Floods or poisons topics | Per-device account + ACL limits damage to its own topics; backend validates payloads | No rate limiting |
| Secrets leaked in Git | Credentials public | `.env`, `secrets.h`, `mosquitto/passwd` in `.gitignore`; only `*.example` committed | Check history before the first push |
| Denial of service (Wi-Fi/broker down) | Plants not watered | Edge rule on the ESP32 keeps working offline | Pump has no max-run timer → add one (future work) |
| Stored XSS via alert text | Dashboard script injection | Alert text inserted with `textContent` | – |
