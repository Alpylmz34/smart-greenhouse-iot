# AI usage log (attach as appendix to the report)

Fill the last two columns yourself after you have actually tested/changed things. Do not claim checks you did not do.

| Date | Tool | What I asked (short) | What I used from the answer | What I changed or verified myself |
|---|---|---|---|---|
| 12 Dec 2026 | Claude Code | Read the project brief, plan the project, generate the system | Project structure, backend, dashboard, simulator, firmware draft, docs | TODO: read every file; ran `npm test` (2 pass); ran broker+server+simulator and checked API, pump command and blackout replay; TODO: test firmware on ESP32/Wokwi; TODO: list what you changed |
| 12 Dec 2026 | Claude Code | Test the firmware in Wokwi for me (in my browser) | Wokwi project setup, OneWire library fix; Wi-Fi, MQTT, pump command and edge rule tests run by the AI | TODO |
| 12 Dec 2026 | Claude Code | Put the project on GitHub, add my name, outlines for report and slides | Private repository, file headers, outlines | TODO |
| 24 Dec 2026 | Claude Code | Fix the missing things | QoS statements corrected, broker security check (`npm run check`, run by the AI on Aedes and Mosquitto), architecture diagram, screenshot | TODO |
| 24 Dec 2026 | Claude Code | Write the report and slides for me (lecturer gave permission, per the student) | Report, slides, reflection draft; alert test run by the AI | TODO |

Remember: every file header has an `Author` / `AI-assisted` line – put your real name. Rewrite the report, reflection and slides in your own words.
