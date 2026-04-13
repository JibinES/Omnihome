# OmniHome

A full-stack IoT smart home system with a 3D holographic dashboard, real-time sensor monitoring, voice-controlled automation, and cloud-based remote access.

![OmniHome Dashboard](docs/assets/dashboard-screenshot.jpeg)

Users can control lights, ventilation, monitor environmental conditions, view live security feeds, and interact with a voice assistant — all from a browser-based holographic dashboard or a mobile-friendly remote interface.

## Architecture

```
┌──────────────────────────────────────────────┐
│         Browser (Main Control)               │
│         http://localhost:5173                 │
│    3D Hologram  │  Sensors  │  Voice  │ Cam  │
└───────┬─────────┼───────────┼────────┘───────┘
        │         │           │
   WebSocket:81  WebRTC   LiveKit:7880
        │         │           │
  ┌─────┴──────┐  │    ┌──────┴──────┐
  │   ESP32    │  │    │   Omini     │
  │  Hardware  │  │    │  Voice Bot  │
  └────────────┘  │    └──────┬──────┘
                  │       Groq │ Sarvam
                  │
     ┌────────────┴──────────────────┐
     │   Cloud Relay (EC2)           │
     │   ws://omini.online:3001      │
     └────────────┬──────────────────┘
                  │
     ┌────────────┴──────────────────┐
     │   Remote Control (Mobile)     │
     └───────────────────────────────┘
```

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19, TypeScript, Vite 8, Tailwind CSS 4 |
| 3D | Three.js, React Three Fiber, Drei |
| State | Zustand |
| Voice (Omini) | LiveKit Agents, Sarvam STT/TTS, Groq LLM (Llama 3.3 70B) |
| Hardware | ESP32, DHT11, LDR, 8x LEDs, Servo Motor, Doorbell Button |
| Communication | WebSocket, WebRTC, LiveKit |
| Cloud Relay | Bun.js on AWS EC2 |

## Quick Start

### Prerequisites

- Node.js 18+ or Bun
- Docker (for LiveKit server)
- Python 3.12 (for voice assistant)
- ESP32 with firmware flashed (see `firmware/`)

### One-command startup

```bash
./scripts/start-omnihome.sh
```

This starts LiveKit, the voice assistant, the token server, and the dashboard. Open `http://localhost:5173` in your browser.

To stop everything:

```bash
./scripts/stop-omnihome.sh
```

### Manual startup

**Terminal 1 — LiveKit Server:**
```bash
./scripts/start-livekit.sh
```

**Terminal 2 — Voice Assistant:**
```bash
cd voicebot
source .venv/bin/activate
python omini.py dev
```

**Terminal 3 — Dashboard:**
```bash
npm run dev
```

## File Structure

```
ominihome/
├── src/                            # React frontend source
│   ├── main.tsx                    # App entry point
│   ├── main-remote.tsx             # Remote control entry point
│   ├── App.tsx                     # React Router setup
│   ├── index.css                   # Global styles (holographic theme)
│   ├── pages/
│   │   ├── MainControl.tsx         # Main dashboard page
│   │   └── RemoteControl.tsx       # Mobile/cloud remote page
│   ├── components/
│   │   ├── HologramCanvas.tsx      # 3D wireframe house (Three.js)
│   │   ├── DashboardOverlay.tsx    # Top bar with connection controls
│   │   ├── LeftPanel.tsx           # Sensor readouts (temp, humidity, AQ, power)
│   │   ├── RightPanel.tsx          # LED toggles, servo slider, event log
│   │   ├── VoiceAssistant.tsx      # Omini voice UI (LiveKit client)
│   │   ├── CameraFeed.tsx          # Webcam + motion detection
│   │   ├── CameraViewer.tsx        # Remote camera viewer (WebRTC)
│   │   ├── PasswordGate.tsx        # Cloud relay auth screen
│   │   └── tabs/
│   │       ├── AssistantTab.tsx     # Voice assistant tab wrapper
│   │       ├── CameraTab.tsx        # Surveillance tab
│   │       ├── WidgetsTab.tsx       # Historical charts (Recharts)
│   │       ├── ProfilesTab.tsx      # Automation rules UI
│   │       └── SettingsTab.tsx      # Network & cloud config
│   ├── store/
│   │   ├── useSensorStore.ts       # Global state (sensors, WebSocket, LEDs)
│   │   └── useAutomationStore.ts   # Automation profiles + rule engine
│   ├── services/
│   │   ├── weatherService.ts       # Open-Meteo weather API fallback
│   │   ├── WebRTCBroadcaster.ts    # Camera WebRTC broadcaster
│   │   └── WebRTCViewer.ts         # Camera WebRTC viewer
│   └── assets/                     # Images (hero, icons)
│
├── voicebot/                       # Python voice assistant
│   ├── omini.py                    # LiveKit Agents entrypoint (production)
│   ├── main.py                     # Alternate pipeline (Soniox STT)
│   ├── requirements.txt            # Python dependencies
│   ├── setup.sh                    # Venv setup script
│   ├── test_client.html            # Browser test client
│   └── .env                        # API keys (not committed)
│
├── server/                         # Backend services
│   ├── relay.ts                    # Cloud relay WebSocket server (Bun.js)
│   ├── token-server.js             # LiveKit JWT token generator
│   └── package.json
│
├── firmware/                       # ESP32 Arduino sketches
│   ├── esp32_firmware.ino          # Main firmware (sensors, LEDs, servo, WS)
│   └── test_dht11.ino             # DHT11 sensor diagnostic tool
│
├── scripts/                        # Operational scripts
│   ├── start-omnihome.sh           # Start all services
│   ├── stop-omnihome.sh            # Stop all services
│   ├── restart.sh                  # Quick dev restart
│   └── start-livekit.sh            # Launch LiveKit via Docker
│
├── docs/                           # Documentation
│   ├── assets/                     # Screenshots
│   ├── QUICK_START.md              # Setup & usage guide
│   ├── VOICE_COMMANDS.md           # Full voice command reference
│   ├── VOICEBOT.md                 # Voice assistant architecture
│   └── PROJECT_SUMMARY.txt         # Detailed technical summary
│
├── public/                         # Static assets served by Vite
├── index.html                      # Vite entry (main app)
├── remote.html                     # Vite entry (remote app)
├── vite.config.ts                  # Vite config + camera relay WS plugin
├── vite.remote.config.ts           # Vite config for remote build
├── package.json                    # Node dependencies & scripts
├── tsconfig.json                   # TypeScript config
└── .gitignore
```

## Environment Variables

All API keys live in `voicebot/.env` (never committed to git). Create it from the example:

```bash
cp voicebot/.env.example voicebot/.env
```

```env
# LLM
GROQ_API_KEY=gsk_...

# Speech-to-Text
SONIOX_API_KEY=...

# Text-to-Speech
SAVRAM_API_KEY=...
SARVAM_API_KEY=...

# LiveKit (must match your LiveKit server config)
LIVEKIT_URL=ws://localhost:7880
LIVEKIT_API_KEY=devkey
LIVEKIT_API_SECRET=secret

# ESP32 local IP
ESP32_IP=192.168.31.254
```

## Hardware

### ESP32 Pin Map

| Component | Pin | Notes |
|-----------|-----|-------|
| DHT11 (Temp/Humidity) | GPIO 4 | 3.3V or 5V |
| LDR (Light Sensor) | GPIO 34 | Analog read |
| Servo (Window) | GPIO 18 | PWM, 0-90 degrees |
| Doorbell Button | GPIO 33 | Internal pull-up |
| Warm LEDs (4x) | GPIO 5, 23, 25, 26 | |
| White LEDs (4x) | GPIO 15, 19, 27, 32 | |

### WebSocket Protocol

**Telemetry (ESP32 → Dashboard, every 2s):**
```json
{
  "temperature": 28.5,
  "humidity": 65,
  "lightState": 1,
  "airQuality": 35,
  "powerDrawRaw": 2600
}
```

**Commands (Dashboard → ESP32):**
```json
{
  "warmLeds": [1, 1, 1, 1],
  "whiteLeds": [0, 0, 0, 0],
  "servo": 45
}
```

## Voice Assistant (Omini)

Omini uses a pipeline of **Sarvam STT → Groq LLM → Sarvam TTS** running on LiveKit Agents.

Example commands:
- "Turn on all lights"
- "What's the temperature?"
- "Open the window halfway"
- "How's the air quality?"

See [docs/VOICE_COMMANDS.md](docs/VOICE_COMMANDS.md) for the full reference.

## Dashboard Tabs

| Tab | Description |
|-----|-------------|
| Dashboard | 3D holographic house with live LED/servo visualization |
| Widgets | Historical charts for temperature, humidity, air quality, power |
| Profiles | Rule-based automation (e.g. "if temp > 30, open vent") |
| Assistant | Omini voice control |
| Camera | Live webcam feed with 12-zone motion detection |
| Settings | ESP32 IP config, cloud relay connection |

## License

Private project.
