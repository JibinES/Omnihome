# Omini Voice Commands Reference

## 💡 LED Control

### All Lights
- **"Turn on all lights"** → All 8 LEDs ON (warm + white)
- **"Turn off all lights"** → All 8 LEDs OFF
- **"Lights on"** → All lights ON
- **"Lights off"** → All lights OFF

### Warm Lights (4 LEDs)
- **"Turn on warm lights"** → All 4 warm LEDs ON
- **"Turn off warm lights"** → All 4 warm LEDs OFF
- **"Turn on the warm lights"** → Warm LEDs ON

### White Lights (4 LEDs)
- **"Turn on white lights"** → All 4 white LEDs ON
- **"Turn off white lights"** → All 4 white LEDs OFF
- **"Turn on the white lights"** → White LEDs ON

### Individual LED Control
- **"Turn on the first light"** → First LED ON
- **"Turn on the second warm light"** → Second warm LED ON
- **"Turn off the third white light"** → Third white LED OFF

## 🪟 Window/Servo Control

### Open/Close
- **"Open the window"** → Window fully open (90°)
- **"Close the window"** → Window closed (0°)
- **"Open the window halfway"** → Window at 45°

### Specific Angles
- **"Set window to 30 degrees"** → Window at 30°
- **"Open window to 60 degrees"** → Window at 60°
- **"Set ventilation to 75 degrees"** → Window at 75°

## 🌡️ Status & Sensors

### Temperature
- **"What's the temperature?"**
- **"How hot is it?"**
- **"Tell me the temperature"**

### Humidity
- **"What's the humidity?"**
- **"How humid is it?"**

### Air Quality
- **"How's the air quality?"**
- **"Is the air clean?"**
- **"Check air quality"**

### Complete Status
- **"What's the house status?"**
- **"Tell me everything"**
- **"Give me a full report"**

## 🎯 Example Conversations

### Conversation 1: Basic Control
```
You: "Turn on all lights"
Omini: "Lights are on now"

You: "What's the temperature?"
Omini: "Temperature is 28 degrees, humidity is 65%"

You: "Open the window halfway"
Omini: "Window opened to 45 degrees"
```

### Conversation 2: Specific Control
```
You: "Turn on warm lights"
Omini: "Warm lights are on"

You: "Turn off white lights"
Omini: "White lights are off"

You: "Close the window"
Omini: "Window is closed"
```

### Conversation 3: Status Check
```
You: "How's the air quality?"
Omini: "Air quality is 26, temperature 28 degrees, humidity 65%"

You: "Turn on all lights"
Omini: "All lights are on now"
```

## 🔧 Technical Details

### LED Arrays
- **Warm LEDs**: 4 LEDs at GPIO pins 5, 23, 25, 26
- **White LEDs**: 4 LEDs at GPIO pins 15, 19, 27, 32
- **Control Format**: `[LED1, LED2, LED3, LED4]` where 1=ON, 0=OFF

### Servo Motor
- **Pin**: GPIO 18
- **Range**: 0° (closed) to 90° (open)
- **Use Case**: Window ventilation control

### Function Mappings

**"Turn on all lights"** →
```json
{
  "warmLeds": [1, 1, 1, 1],
  "whiteLeds": [1, 1, 1, 1],
  "servo": 0
}
```

**"Turn off all lights"** →
```json
{
  "warmLeds": [0, 0, 0, 0],
  "whiteLeds": [0, 0, 0, 0],
  "servo": 0
}
```

**"Open window halfway"** →
```json
{
  "warmLeds": [0, 0, 0, 0],
  "whiteLeds": [0, 0, 0, 0],
  "servo": 45
}
```

## 💡 Tips

1. **Be natural**: Omini understands natural language, not just exact commands
2. **Be specific**: Say "warm lights" or "white lights" to control specific LED groups
3. **Combine actions**: You can control lights and window in one command
4. **Check status first**: Ask about temperature/air before making decisions

## 🎙️ Greeting

When you first activate Omini, it will greet you:

**Omini**: *"Hi, I am Omini, your home assistant. How can I help you today?"*

No wake word needed! Just activate and start talking.
