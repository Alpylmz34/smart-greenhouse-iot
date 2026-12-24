# Architecture (4 layers)

```mermaid
flowchart LR
  subgraph L1["1. Devices"]
    DHT["DHT22<br>temperature + humidity (digital)"]
    SOIL["Soil moisture (analog)"]
    LDR["LDR light (analog)"]
    ESP["ESP32<br>edge rule + offline buffer"]
    PUMP["Relay -> water pump"]
    DHT --> ESP
    SOIL --> ESP
    LDR --> ESP
    ESP --> PUMP
  end
  subgraph L2["2. Connectivity"]
    BROKER["MQTT broker over Wi-Fi<br>password + ACL"]
  end
  subgraph L3["3. Data platform"]
    API["Node.js backend<br>alerts + analytics"]
    DB[("SQLite<br>timestamped readings")]
    API --> DB
  end
  subgraph L4["4. Application"]
    UI["Web dashboard"]
  end
  ESP -- "sensors/#, pump/state, status" --> BROKER
  BROKER -- "pump/set" --> ESP
  BROKER -- "subscribe" --> API
  API -- "pump/set" --> BROKER
  API -- "REST + SSE" --> UI
  UI -- "ON / OFF / AUTO" --> API
```

## Screenshot

![Dashboard](screenshots/dashboard.png)

*The 24 h history shown here is synthetic demo data from `npm run seed`; live values come from the simulator.*
