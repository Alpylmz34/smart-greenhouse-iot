# Wiring (ESP32 DevKit)

| Part | ESP32 pin | Pin type | Notes |
|---|---|---|---|
| DHT22 data | GPIO15 | **digital** (single-wire) | 10 kΩ pull-up between data and 3V3; VCC 3V3, GND |
| Soil moisture (analog out) | GPIO34 | **analog** (ADC1) | VCC 3V3; ADC1 pins keep working while Wi-Fi is on (ADC2 does not) |
| LDR + 10 kΩ divider | GPIO35 | **analog** (ADC1) | 3V3 – LDR – node – 10 kΩ – GND; node to GPIO35 |
| Relay module IN | GPIO26 | **digital** output | Relay VCC 5 V (VIN), GND common; pump on the relay's NO contact with its own supply |
| (Optional) status LED | GPIO2 | digital / PWM-capable | Not used by the current firmware |
| (I²C) | GPIO21 SDA / GPIO22 SCL | I²C | Free for a later LCD/OLED |

Safety: never switch mains voltage on a breadboard; use a low-voltage 5 V/12 V pump with a separate supply and a flyback diode.
Draw the final diagram (Fritzing or Wokwi screenshot) for the report.
