# 🎙️ Omini Voice Assistant - Quick Start Guide

## ✅ What's Integrated

Omini voice assistant is now **fully integrated** into the MainControl app (port 5173)!

### Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                  MainControl (localhost:5173)               │
│  ┌─────────────────────────────────────────────────────┐   │
│  │         Assistant Tab (VoiceAssistant.tsx)          │   │
│  │  - LiveKit client integration                       │   │
│  │  - Microphone capture                               │   │
│  │  - Audio playback from Omini                        │   │
│  └─────────────────┬───────────────────────────────────┘   │
└────────────────────┼───────────────────────────────────────┘
                     │
                     ↓
        ┌────────────────────────┐
        │  LiveKit Server        │
        │  (localhost:7880)      │
        │  - WebRTC relay        │
        └────────┬───────────────┘
                 │
                 ↓
        ┌────────────────────────┐
        │  Omini Backend         │
        │  (voicebot/main.py)    │
        │  - Soniox STT          │
        │  - Groq LLM            │
        │  - Savram TTS          │
        └────────┬───────────────┘
                 │
                 ↓
        ┌────────────────────────┐
        │  ESP32 Hardware        │
        │  (192.168.31.254:81)   │
        │  - LEDs, Servo, Sensors│
        └────────────────────────┘
```

## 🚀 One-Command Startup

### Option 1: Automated Script (Recommended)

```bash
./scripts/start-omnihome.sh
```

This script automatically:
1. ✅ Checks all dependencies
2. ✅ Starts LiveKit server (Docker)
3. ✅ Starts Omini voice backend
4. ✅ Starts MainControl UI
5. ✅ Shows status and logs

### Option 2: Manual Start (Step-by-Step)

#### Terminal 1: LiveKit Server
```bash
docker run --rm \
  -p 7880:7880 \
  -p 7881:7881 \
  -p 7882:7882/udp \
  -e LIVEKIT_KEYS="devkey: secret" \
  livekit/livekit-server:latest \
  --dev
```

#### Terminal 2: Omini Voice Backend
```bash
cd voicebot
source .venv/bin/activate
python main.py
```

#### Terminal 3: MainControl UI
```bash
npm run dev
```

## 📱 Using Omini

### Step 1: Open MainControl
```
http://localhost:5173
```

### Step 2: Navigate to Assistant Tab
Click the **Assistant** icon (🤖) in the left sidebar

### Step 3: Activate Omini
Click the **"Activate Omini"** button

You'll hear: *"Hi, I am Omini, your home assistant. How can I help you today?"*

### Step 4: Start Talking!
Try these commands:
- "Turn on all lights"
- "What's the temperature?"
- "Open the window halfway"
- "Turn off the lights"

## 🎤 Voice Commands

### Lights
- "Turn on all lights"
- "Turn off all lights"
- "Turn on warm lights"
- "Turn off white lights"

### Window/Servo
- "Open the window"
- "Close the window"
- "Open window halfway"
- "Set window to 45 degrees"

### Status
- "What's the temperature?"
- "How's the air quality?"
- "Tell me the house status"

## 🛑 Stopping the System

```bash
./scripts/stop-omnihome.sh
```

This gracefully stops:
- MainControl UI
- Omini voice backend
- LiveKit server

## 📊 Monitoring

### View Logs
```bash
# Omini voice assistant
tail -f logs/omini.log

# MainControl UI
tail -f logs/maincontrol.log
```

### Check Services
```bash
# LiveKit
docker ps | grep livekit

# Omini
ps aux | grep "python main.py"

# MainControl
lsof -i:5173
```

## 🐛 Troubleshooting

### "Activate Omini" button doesn't work
1. Check LiveKit is running: `docker ps | grep livekit`
2. Check Omini backend is running: `tail -f logs/omini.log`
3. Check browser console for errors (F12)

### No greeting from Omini
1. Check microphone permissions in browser
2. Verify LiveKit connection in browser console
3. Check Omini logs: `tail -f logs/omini.log`

### Voice commands not working
1. Ensure ESP32 is connected: `wscat -c ws://192.168.31.254:81`
2. Check Groq API key in `voicebot/.env`
3. Verify function calling in Omini logs

### Port already in use
```bash
# Kill processes on specific ports
lsof -ti:7880 | xargs kill -9  # LiveKit
lsof -ti:5173 | xargs kill -9  # MainControl
```

## 📝 Files Created

| File | Purpose |
|------|---------|
| `src/components/VoiceAssistant.tsx` | React component for voice UI |
| `src/components/tabs/AssistantTab.tsx` | Updated tab with Omini integration |
| `start-omnihome.sh` | Automated startup script |
| `stop-omnihome.sh` | Graceful shutdown script |
| `logs/omini.log` | Omini backend logs |
| `logs/maincontrol.log` | MainControl UI logs |

## ✨ Features

- ✅ **No wake word** - Just activate and talk
- ✅ **Greeting message** - "Hi, I am Omini, your home assistant"
- ✅ **Full LED control** - 8 LEDs (4 warm + 4 white)
- ✅ **Servo control** - Window 0-90°
- ✅ **Status queries** - Temperature, humidity, air quality
- ✅ **Natural language** - Understands conversational commands
- ✅ **Integrated UI** - Built into MainControl (port 5173)

## 🎯 Quick Test

```bash
# 1. Start everything
./scripts/start-omnihome.sh

# 2. Open browser
open http://localhost:5173

# 3. Go to Assistant tab
# 4. Click "Activate Omini"
# 5. Say: "Turn on all lights"
```

---

**🎉 Omini is ready! Your voice-controlled smart home awaits!**
