# OmniHome Voice Assistant - LiveKit Edition

Voice-controlled smart home assistant using **LiveKit**, **Soniox STT**, **Groq LLM**, and **Savram TTS**.

## 🎯 Architecture

```
User Voice
    ↓
Soniox STT (Speech-to-Text)
    ↓
Groq LLM (Llama 3.1-8b-instant) + Function Calling
    ↓
Savram TTS (Text-to-Speech)
    ↓
Audio Output
```

## 🔧 Services Used

| Component | Service | Purpose |
|-----------|---------|---------|
| **STT** | Soniox | Speech recognition |
| **LLM** | Groq (Llama 3.1) | Natural language understanding + function calling |
| **TTS** | Savram | Voice synthesis |
| **Framework** | LiveKit | Real-time audio/video framework |

## 📦 Installation

### 1. Run Setup Script

```bash
cd voicebot
./setup.sh
```

### 2. Configure Environment Variables

Edit `.env` file (already configured):

```bash
GROQ_API_KEY=gsk_...
SONIOX_API_KEY=0c82488a54b8fb9d66b03875ce9525ef6efa77b4a361f0842f683c921018b279
SAVRAM_API_KEY=sk_z63l9s0c_ckcsbMxdZ3vW9GK4yZscBz1i
LIVEKIT_URL=ws://localhost:7880
LIVEKIT_API_KEY=devkey
LIVEKIT_API_SECRET=secret
```

### 3. Install LiveKit Server (Docker)

```bash
docker run --rm \
  -p 7880:7880 \
  -p 7881:7881 \
  -p 7882:7882/udp \
  -e LIVEKIT_KEYS="devkey: secret" \
  livekit/livekit-server:latest \
  --dev
```

Or download binary from: https://github.com/livekit/livekit/releases

## 🚀 Usage

### Start the Voice Assistant

```bash
source .venv/bin/activate
python main.py
```

### Connect from Browser

Use LiveKit web SDK to connect to the room and start talking!

Example HTML client:

```html
<!DOCTYPE html>
<html>
<head>
  <script src="https://unpkg.com/livekit-client/dist/livekit-client.umd.min.js"></script>
</head>
<body>
  <button id="connect">Connect to Omni</button>
  <script>
    const room = new LiveKit.Room();

    document.getElementById('connect').onclick = async () => {
      await room.connect('ws://localhost:7880', 'YOUR_TOKEN');

      // Enable microphone
      await room.localParticipant.setMicrophoneEnabled(true);

      console.log('Connected! Start talking to Omni...');
    };

    // Play audio from assistant
    room.on(LiveKit.RoomEvent.TrackSubscribed, (track) => {
      if (track.kind === LiveKit.Track.Kind.Audio) {
        track.attach();
      }
    });
  </script>
</body>
</html>
```

## 🏠 Smart Home Commands

### Check Home Status

- "What's the temperature?"
- "How's the air quality?"
- "What's the window position?"
- "Tell me the house status"

### Control Lights

- "Turn on all lights"
- "Turn on warm lights"
- "Turn off white lights"
- "Turn on the first warm light"

### Control Window

- "Open the window halfway"
- "Set window to 45 degrees"
- "Close the window"

## 🔧 Function Calling

The assistant uses Groq's function calling to interact with ESP32:

### get_home_status()
Returns: Temperature, humidity, air quality, window angle

### control_home(warmLeds, whiteLeds, servo)
Controls: 4 warm LEDs, 4 white LEDs, window servo (0-90°)

## 📡 ESP32 Connection

The voice assistant connects to ESP32 WebSocket server at:
```
ws://192.168.31.254:81
```

Make sure your ESP32 is powered and connected to the network.

## 🆚 Migration from Pipecat

### What Changed

| Pipecat | LiveKit |
|---------|---------|
| WhisperSTT | **Soniox STT** |
| KokoroTTS | **Savram TTS** |
| Groq LLM | **Groq LLM** (same) |
| WebSocket Server | **LiveKit Server** |
| Custom Pipeline | **VoicePipelineAgent** |

### Why LiveKit?

1. **Better Real-time Performance**: Optimized for low-latency voice/video
2. **Production Ready**: Used by Zoom, Discord, and other major platforms
3. **Scalable**: Supports multiple participants and rooms
4. **SDKs**: Available for Web, iOS, Android, Unity

## 🐛 Troubleshooting

### "Missing environment variables"
- Check `.env` file has all API keys

### "Cannot connect to LiveKit server"
- Make sure LiveKit server is running on port 7880
- Check `LIVEKIT_URL` in `.env`

### "ESP32 unreachable"
- Verify ESP32 IP address: `192.168.31.254`
- Check ESP32 is powered and on the same network
- Test with: `wscat -c ws://192.168.31.254:81`

### "Soniox/Savram API errors"
- Verify API keys are correct
- Check your API quota/balance

## 📚 API Documentation

- **Soniox**: https://soniox.com/docs
- **Savram TTS**: https://savram.com/docs
- **Groq**: https://console.groq.com/docs
- **LiveKit**: https://docs.livekit.io

## 🎯 Next Steps

1. Deploy LiveKit server to production (AWS/DigitalOcean)
2. Add authentication tokens for secure access
3. Build mobile app client (iOS/Android)
4. Add more smart home devices
5. Implement wake word detection

---

**Built with ❤️ for OmniHome Smart Home System**
