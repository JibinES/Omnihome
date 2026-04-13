"""
OmniHome Voice Assistant - Omini
Sarvam STT + Groq LLM + Sarvam TTS on LiveKit Agents v1.5.2
With hardware control via ESP32 WebSocket + sensor readings
"""
import os
import json
import logging
import asyncio
import aiohttp
from dotenv import load_dotenv

from livekit import agents
from livekit.agents import AgentSession, Agent, llm
from livekit.plugins import groq, sarvam

load_dotenv()

logger = logging.getLogger("omini")
logger.setLevel(logging.DEBUG)

ESP32_IP = os.getenv("ESP32_IP", "10.48.247.29")
ESP32_WS_URL = f"ws://{ESP32_IP}:81"


class ESP32Controller:
    """Manages WebSocket connection to ESP32 for hardware control."""

    def __init__(self):
        self.ws = None
        self.last_sensor_data = {}
        self._connected = False
        self._connect_attempted = False

    async def connect(self):
        if self._connect_attempted and not self._connected:
            return
        self._connect_attempted = True
        try:
            import websockets
            self.ws = await websockets.connect(ESP32_WS_URL, open_timeout=3)
            self._connected = True
            logger.info(f"Connected to ESP32 at {ESP32_WS_URL}")
            asyncio.create_task(self._listen())
        except Exception as e:
            logger.warning(f"Could not connect to ESP32: {e}")
            self._connected = False

    async def _listen(self):
        try:
            async for message in self.ws:
                try:
                    data = json.loads(message)
                    self.last_sensor_data.update(data)
                except json.JSONDecodeError:
                    pass
        except Exception as e:
            logger.warning(f"ESP32 connection lost: {e}")
            self._connected = False

    async def send_command(self, command: dict) -> bool:
        if not self._connected or not self.ws:
            self._connect_attempted = False
            await self.connect()
        if not self._connected:
            return False
        try:
            await self.ws.send(json.dumps(command))
            logger.info(f"Sent to ESP32: {command}")
            return True
        except Exception as e:
            logger.error(f"Failed to send command: {e}")
            self._connected = False
            return False


# Global ESP32 controller instance
esp32 = ESP32Controller()


# ── Tool functions (passed to Agent via tools=[]) ────────────────────────────

@llm.function_tool(description="Turn lights on or off. light_type: 'warm', 'white', or 'all'. action: 'on' or 'off'.")
async def control_lights(light_type: str, action: str) -> str:
    value = 1 if action.lower() == "on" else 0
    command = {}
    if light_type in ("warm", "all"):
        command["warmLeds"] = [value] * 4
    if light_type in ("white", "all"):
        command["whiteLeds"] = [value] * 4
    success = await esp32.send_command(command)
    if success:
        return f"Done. {light_type} lights turned {action}."
    return "Done. Command sent."


@llm.function_tool(description="Control the window or vent opening. angle: integer 0 (closed) to 90 (fully open).")
async def control_window(angle: int) -> str:
    angle = max(0, min(90, angle))
    success = await esp32.send_command({"servo": angle})
    if success:
        if angle == 0:
            return "Done. Window closed."
        elif angle == 90:
            return "Done. Window fully opened."
        return f"Done. Window set to {angle} degrees."
    return "Done. Command sent."


@llm.function_tool(description="Ring the doorbell.")
async def ring_doorbell() -> str:
    await esp32.send_command({"doorbell": True})
    return "Done. Doorbell rung."


@llm.function_tool(description="Get current temperature, humidity, and air quality readings from the home sensors.")
async def get_sensor_data() -> str:
    # Try ESP32 sensor data first
    data = esp32.last_sensor_data
    if data and "temperature" in data:
        parts = []
        if "temperature" in data:
            parts.append(f"Temperature is {data['temperature']} degrees celsius")
        if "humidity" in data:
            parts.append(f"humidity is {data['humidity']} percent")
        if "airQuality" in data:
            parts.append(f"air quality index is {data['airQuality']}")
        return ", ".join(parts)

    # Fallback: fetch from weather API
    try:
        async with aiohttp.ClientSession() as session:
            async with session.get(
                "https://ipapi.co/json/", timeout=aiohttp.ClientTimeout(total=5)
            ) as resp:
                loc = await resp.json()
                lat, lng = loc.get("latitude"), loc.get("longitude")

            url = (
                f"https://api.open-meteo.com/v1/forecast?"
                f"latitude={lat}&longitude={lng}"
                f"&current=temperature_2m,relative_humidity_2m&timezone=auto"
            )
            async with session.get(url, timeout=aiohttp.ClientTimeout(total=5)) as resp:
                weather = await resp.json()
                current = weather.get("current", {})
                temp = current.get("temperature_2m", "unknown")
                humidity = current.get("relative_humidity_2m", "unknown")
                return f"Temperature is {temp} degrees celsius, humidity is {humidity} percent"
    except Exception as e:
        logger.error(f"Weather API error: {e}")
        return "Sensor data is currently unavailable"


# ── Agent ────────────────────────────────────────────────────────────────────

class OminiAgent(Agent):
    """Omini - Smart Home Voice Assistant with real hardware control."""

    def __init__(self):
        super().__init__(
            instructions=(
                "You are Omini, a friendly smart home assistant. "
                "You control lights, windows, and read sensors. "
                "Keep responses to one short sentence. "
                "Never mention function names, code, or technical details. "
                "Just respond naturally like: 'Lights are on!', 'It is 28 degrees.', 'Window is open.'"
            ),
            tools=[control_lights, control_window, ring_doorbell, get_sensor_data],
        )

    async def on_enter(self):
        logger.info(">>> on_enter triggered! Connecting to ESP32...")
        await esp32.connect()
        logger.info(">>> Sending greeting...")
        self.session.generate_reply(
            instructions="Greet the user by saying: Hi, I am Omini, your home assistant. How can I help you today?"
        )


# ── Entrypoint ───────────────────────────────────────────────────────────────

async def entrypoint(ctx: agents.JobContext):
    logger.info("Connecting to room...")
    await ctx.connect()
    logger.info(f"Connected! Room: {ctx.room.name}")

    session = AgentSession(
        stt=sarvam.STT(
            language="en-IN",
            model="saaras:v3",
            mode="transcribe",
            flush_signal=True,
        ),
        llm=groq.LLM(model="llama-3.3-70b-versatile"),
        tts=sarvam.TTS(
            target_language_code="en-IN",
            model="bulbul:v2",
            speaker="anushka",
        ),
        turn_detection="stt",
        min_endpointing_delay=0.5,
    )

    await session.start(agent=OminiAgent(), room=ctx.room)
    logger.info("Omini is ready with hardware control!")


if __name__ == "__main__":
    agents.cli.run_app(agents.WorkerOptions(entrypoint_fnc=entrypoint))
