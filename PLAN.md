# Proje Planı — Smart Greenhouse (IoT Mentoring Project 2026)

Son teslim: **27 Aralık 2026 23:59** · Demo: 28–31 Aralık · Milestone 2 (prototip): 18 Aralık

## 1. Senaryo ve kararlar

| Konu | Seçim | Gerekçe (derslerle bağ) |
|---|---|---|
| Senaryo | **Akıllı sera / bitki bakımı** | Otomasyon net: toprak kuruysa pompa çalışır |
| Donanım | ESP32 DevKit (Wokwi ile simüle edilebilir) | Wi‑Fi dahili, ucuz (L2, L5) |
| Sensörler | DHT22 (dijital: sıcaklık+nem), toprak nemi (analog), LDR (analog ışık) | 4 farklı büyüklük, 1 dijital + 2 analog (L5) |
| Aktüatör | Röle → su pompası | (L2, L5) |
| Bağlantı | Wi‑Fi + MQTT | BLE/LoRa/Zigbee ile rapor karşılaştırması (L3) |
| Broker | Mosquitto (Docker) / geliştirme için Node `aedes` | Kullanıcı/şifre + ACL (L4, L7) |
| Depolama | SQLite (zaman damgalı, ilişkisel tablo + indeks) | Küçük ölçek; InfluxDB ile karşılaştırma raporda (L6, L9) |
| Backend | Node.js (mqtt + node:sqlite + SSE) | Ekip deneyimi, tek bağımlılık seti (L6) |
| Dashboard | Kendi web uygulaması (canlı değer, 24 sa grafik, min/max/ort) | (L9) |
| Uyarı | Dashboard + isteğe bağlı Telegram | Eşik tabanlı |
| Uzantılar | **Offline buffering** (firmware) + **Analytics/AI**: z‑score anomali + trend/tahmin | Not > 85 için en az 1 uzantı |

## 2. Mimari (4 katman)

```
[Sensörler/Aktüatör] -> [ESP32: edge kuralı] --Wi-Fi/MQTT--> [Broker] -> [Backend: SQLite, alarm, analiz] -> [Dashboard]
                                 ^                                |
                                 +------ pump/set (QoS1) <-------+  (dashboard komutu)
```

## 3. MQTT topic ağacı

```
ibu/team1/greenhouse/sensors/temperature   QoS0  {"v":24.5,"ts":1766000000}
ibu/team1/greenhouse/sensors/humidity      QoS0
ibu/team1/greenhouse/sensors/soil          QoS0
ibu/team1/greenhouse/sensors/light         QoS0
ibu/team1/greenhouse/pump/set              QoS1  "ON" | "OFF" | "AUTO"   (komut)
ibu/team1/greenhouse/pump/state            QoS0 RETAINED  {"state":"ON","mode":"AUTO"}
ibu/team1/greenhouse/status                QoS0/1 RETAINED "online" (QoS0) / "offline" (LWT, QoS1)
```
Wildcard: backend `ibu/team1/greenhouse/sensors/#`. Sensör verisi periyodik olduğu için QoS0 yeterli; komut kaybolmamalı → QoS1. ESP32 kütüphanesi (PubSubClient) yalnızca QoS0 ile yayın yapabildiği için durum mesajları QoS0 + retained.

## 4. Zorunlu 9 özellik → nerede?

1. 3+ sensör (analog+dijital) → `firmware/greenhouse/greenhouse.ino`
2. Aktüatör (pompa/röle) → aynı dosya
3. MQTT + hiyerarşik topic + wildcard + QoS → firmware, `backend/server.js`
4. 24 saat+ zaman damgalı depolama → SQLite `backend/data/greenhouse.db`
5. Canlı dashboard + grafik + min/max/ort → `dashboard/index.html`
6. Alarmlar → `backend/server.js` (eşikler `config.js`)
7. Edge kuralı (internet kopsa da çalışır) → firmware `edgeRule()` (histerezis: <30 aç, >60 kapat)
8. Uzaktan kontrol + retained durum → dashboard butonları → `pump/set` → `pump/state`
9. Güvenlik → kullanıcı/şifre, cihaz başına hesap + ACL, `.env` git'te yok, `docs/THREATS.md`

## 5. Takvim

| Tarih | İş |
|---|---|
| 12–13 Ara | Repo, broker, backend, dashboard, simülatör (bu depo ✔) |
| 14–17 Ara | Wokwi/gerçek ESP32 ile firmware testi, Milestone 2 videosu |
| 18 Ara | Milestone 2 |
| 19–23 Ara | Offline buffering testi, anomali, ölçümler, ekran görüntüleri |
| 24–26 Ara | Rapor (kendi cümlelerinle!), slaytlar, demo videosu, reflection |
| 27 Ara | Teslim |

## 6. ÖNEMLİ — AI politikası

Ders kuralı: AI yazar değil yardımcıdır; demoda her satırı açıklayamazsan sayılmaz.
- Kodun tamamını oku, çalıştır, değiştir; her dosyanın başındaki "Author / AI-assisted" yorumunu kendi adınla doldur.
- Rapor, reflection ve slaytları **kendi kelimelerinle** yaz (ben yazmıyorum).
- `docs/AI_USAGE_LOG.md` dosyasına bu oturumdaki etkileşimi ve neleri doğruladığını işle.
- Demoda küçük değişiklik istenebilir (eşik, topic) → `config.js` ve `firmware` içindeki sabitleri öğren.
