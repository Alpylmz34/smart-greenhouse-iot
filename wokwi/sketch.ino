// Author: Mustafa Alp Yılmaz   AI-assisted: yes (Claude Code drafted; I must read, test on the device and adapt it)
//
// Smart Greenhouse node - ESP32
// Libraries (Arduino Library Manager): "PubSubClient" (Nick O'Leary), "DHT sensor library" (Adafruit)
//
// Pins (see docs/WIRING.md):
//   GPIO15  DHT22 data      DIGITAL (single-wire protocol)   -> temperature + humidity
//   GPIO34  soil moisture   ANALOG  (ADC1, input only)
//   GPIO35  LDR divider     ANALOG  (ADC1, input only)
//   GPIO26  relay IN        DIGITAL output -> water pump
//
// Layers: sensing -> edge rule (local, works offline) -> MQTT -> cloud backend.
#include <WiFi.h>
#include <PubSubClient.h>
#include <DHT.h>
#include <time.h>
#include "secrets.h"   // WIFI_SSID, WIFI_PASS, MQTT_HOST, MQTT_PORT, MQTT_USER, MQTT_PASS (git-ignored)

// ---------- settings ----------
#ifndef BASE                              // secrets.h may override it (e.g. Wokwi test on a public broker)
#define BASE "ibu/team1/greenhouse"
#endif
#define PIN_DHT 15
#define PIN_SOIL 34
#define PIN_LDR 35
#define PIN_RELAY 26
#define RELAY_ACTIVE_LOW false            // set true for active-low relay modules
const unsigned long SAMPLE_MS = 5000;
const int SOIL_ON = 30, SOIL_OFF = 60;    // EDGE RULE thresholds (% soil moisture), hysteresis
const int SOIL_RAW_DRY = 3200, SOIL_RAW_WET = 1300;   // calibrate with YOUR sensor (air / water)

// ---------- state ----------
DHT dht(PIN_DHT, DHT22);
WiFiClient net;
PubSubClient mqtt(net);
enum Mode { AUTO, FORCE_ON, FORCE_OFF } mode = AUTO;
bool pumpOn = false;

// Offline buffer (extension): readings taken while MQTT is down are kept in RAM and re-sent.
struct Sample { time_t ts; float temp, hum, soil, light; };
const int BUF_N = 120;                    // 120 samples * 5 s = 10 minutes
Sample buf[BUF_N]; int bufHead = 0, bufCount = 0;

// ---------- helpers ----------
void setPump(bool on) {
  pumpOn = on;
  digitalWrite(PIN_RELAY, (on != RELAY_ACTIVE_LOW) ? HIGH : LOW);
}

void publishPump() {
  char msg[64];
  snprintf(msg, sizeof msg, "{\"state\":\"%s\",\"mode\":\"%s\"}", pumpOn ? "ON" : "OFF",
           mode == AUTO ? "AUTO" : mode == FORCE_ON ? "ON" : "OFF");
  mqtt.publish(BASE "/pump/state", msg, true);   // retained: new subscribers see the state at once
}

// EDGE RULE - runs on the microcontroller, needs neither Wi-Fi nor cloud.
void edgeRule(float soil) {
  if (mode != AUTO || isnan(soil)) return;
  bool before = pumpOn;
  if (soil < SOIL_ON) setPump(true);
  else if (soil > SOIL_OFF) setPump(false);
  if (before != pumpOn && mqtt.connected()) publishPump();
}

void onMessage(char* topic, byte* payload, unsigned int len) {
  String cmd; for (unsigned i = 0; i < len && i < 8; i++) cmd += (char)toupper(payload[i]);
  if (cmd == "ON") { mode = FORCE_ON; setPump(true); }
  else if (cmd == "OFF") { mode = FORCE_OFF; setPump(false); }
  else if (cmd == "AUTO") { mode = AUTO; }
  else return;                                   // ignore garbage commands
  publishPump();
}

bool connectMqtt() {
  // Last Will: the broker publishes "offline" (retained) if we vanish without saying goodbye.
  if (!mqtt.connect(MQTT_USER, MQTT_USER, MQTT_PASS, BASE "/status", 1, true, "offline")) return false;
  mqtt.publish(BASE "/status", "online", true);
  mqtt.subscribe(BASE "/pump/set", 1);           // QoS1 command channel
  publishPump();
  return true;
}

void publishValue(const char* name, float v, time_t ts) {
  if (isnan(v)) return;                          // sensor error: never send garbage
  char topic[64], msg[64];
  snprintf(topic, sizeof topic, BASE "/sensors/%s", name);
  snprintf(msg, sizeof msg, "{\"v\":%.1f,\"ts\":%ld}", v, (long)ts);
  mqtt.publish(topic, msg);                      // QoS0 (periodic data: next sample replaces a lost one)
}
void publishSample(const Sample& s) {
  publishValue("temperature", s.temp, s.ts); publishValue("humidity", s.hum, s.ts);
  publishValue("soil", s.soil, s.ts);        publishValue("light", s.light, s.ts);
}

void flushBuffer() {
  while (bufCount > 0 && mqtt.connected()) {
    int idx = (bufHead - bufCount + BUF_N) % BUF_N;
    publishSample(buf[idx]); bufCount--;
    mqtt.loop(); delay(20);                      // don't overflow the TCP buffer
  }
}

float readSoilPercent() {
  int raw = analogRead(PIN_SOIL);
  float pct = 100.0f * (SOIL_RAW_DRY - raw) / (SOIL_RAW_DRY - SOIL_RAW_WET);
  return constrain(pct, 0.0f, 100.0f);
}
float readLightPercent() { return 100.0f * analogRead(PIN_LDR) / 4095.0f; }

void setup() {
  Serial.begin(115200);
  pinMode(PIN_RELAY, OUTPUT); setPump(false);
  dht.begin();
  WiFi.mode(WIFI_STA); WiFi.begin(WIFI_SSID, WIFI_PASS);
  configTime(0, 0, "pool.ntp.org");              // real timestamps for the database
  mqtt.setServer(MQTT_HOST, MQTT_PORT);
  mqtt.setCallback(onMessage);
  mqtt.setKeepAlive(30);
}

unsigned long lastSample = 0, lastRetry = 0;

void loop() {
  // 1) Network housekeeping - never blocks sensing or the edge rule.
  if (WiFi.status() == WL_CONNECTED && !mqtt.connected() && millis() - lastRetry > 5000) {
    lastRetry = millis();
    if (connectMqtt()) { Serial.println("MQTT up"); flushBuffer(); }
  }
  if (mqtt.connected()) mqtt.loop();

  // 2) Sense + edge rule every SAMPLE_MS.
  if (millis() - lastSample >= SAMPLE_MS) {
    lastSample = millis();
    time_t now = time(nullptr); if (now < 1700000000) now = 0;   // 0 = clock not synced yet (backend then uses its own time)
    Sample s = { now, dht.readTemperature(), dht.readHumidity(), readSoilPercent(), readLightPercent() };
    edgeRule(s.soil);
    Serial.printf("T=%.1f H=%.1f soil=%.0f%% light=%.0f%% pump=%s\n", s.temp, s.hum, s.soil, s.light, pumpOn ? "ON" : "OFF");
    if (mqtt.connected()) publishSample(s);
    else if (now) { buf[bufHead] = s; bufHead = (bufHead + 1) % BUF_N; if (bufCount < BUF_N) bufCount++; }
  }
}
