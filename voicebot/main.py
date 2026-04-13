"""
OmniHome Voice Assistant - LiveKit Edition
Uses Soniox STT, Groq LLM, and Savram TTS
"""

import asyncio
import os
import json
import base64
from typing import AsyncIterable
from dotenv import load_dotenv
from loguru import logger
import aiohttp
import websockets

from livekit import rtc
from livekit.agents import (
    AutoSubscribe,
    JobContext,
    WorkerOptions,
    cli,
    llm,
)
from livekit.agents.pipeline import VoicePipelineAgent
from livekit.plugins import groq

# Load environment variables
load_dotenv()

# ============================================================================
# SONIOX STT SERVICE
# ============================================================================

class SonioxSTT:
    """Soniox Speech-to-Text Service"""

    def __init__(self, api_key: str):
        self.api_key = api_key
        self.url = "https://api.soniox.com/transcribe-websocket"

    async def transcribe_stream(self, audio_stream: AsyncIterable[rtc.AudioFrame]) -> AsyncIterable[str]:
        """Stream audio to Soniox and yield transcriptions"""
        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json"
        }

        async with aiohttp.ClientSession() as session:
            async with session.ws_connect(self.url, headers=headers) as ws:
                # Send initial config
                await ws.send_json({
                    "config": {
                        "audio_format": "pcm_s16le",
                        "sample_rate_hertz": 16000,
                        "include_nonfinal": False
                    }
                })

                # Stream audio frames
                async for frame in audio_stream:
                    # Convert frame to base64
                    audio_b64 = base64.b64encode(frame.data).decode()
                    await ws.send_json({
                        "audio": audio_b64
                    })

                    # Receive transcription
                    async for msg in ws:
                        if msg.type == aiohttp.WSMsgType.TEXT:
                            data = json.loads(msg.data)
                            if "result" in data and data["result"].get("is_final"):
                                yield data["result"]["alternatives"][0]["transcript"]

                # Signal end of stream
                await ws.send_json({"eof": True})


# ============================================================================
# SAVRAM TTS SERVICE
# ============================================================================

class SavramTTS:
    """Savram Text-to-Speech Service"""

    def __init__(self, api_key: str):
        self.api_key = api_key
        self.url = "https://api.savram.com/v1/tts/generate"

    async def synthesize(self, text: str, voice: str = "en-US-Neural2-F") -> bytes:
        """Convert text to speech and return audio bytes"""
        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json"
        }

        payload = {
            "text": text,
            "voice": voice,
            "format": "pcm_16000_16_1",  # 16kHz, 16-bit, mono PCM
            "speed": 1.0
        }

        async with aiohttp.ClientSession() as session:
            async with session.post(self.url, headers=headers, json=payload) as response:
                if response.status == 200:
                    return await response.read()
                else:
                    error = await response.text()
                    logger.error(f"Savram TTS error: {error}")
                    raise Exception(f"TTS failed: {error}")


# ============================================================================
# HOME CONTROL FUNCTIONS
# ============================================================================

async def get_home_status(request: str = "all") -> str:
    """
    Get the current live telemetry data of the home.
    Includes temperature, humidity, air quality, light state, and window angle.

    Args:
        request: The type of status to check (default is 'all').
    """
    logger.info("🛠️ HARDWARE COMMAND: get_home_status")
    try:
        async with websockets.connect("ws://192.168.31.254:81", close_timeout=1) as ws:
            message = await asyncio.wait_for(ws.recv(), timeout=10.0)
            data = json.loads(message)
            logger.info(f"📡 ESP32 DATA: {data}")

            temp = data.get('temperature', 'N/A')
            humidity = data.get('humidity', 'N/A')
            air = data.get('airQuality', 'N/A')
            servo = data.get('servo', 'N/A')

            return f"Temperature: {temp}°C, Humidity: {humidity}%, Air Quality: {air}, Window: {servo}°"
    except Exception as e:
        logger.error(f"Failed to poll ESP32: {e}")
        return "Sensors currently offline or unreachable."


async def control_home(
    warmLeds: list[int] = [0,0,0,0],
    whiteLeds: list[int] = [0,0,0,0],
    servo: int = 0
) -> str:
    """
    Control smart home lights and window ventilation.

    Args:
        warmLeds: Array of exactly 4 integers (1 for ON or 0 for OFF).
                  Examples:
                  - [1,1,1,1] = All warm lights ON
                  - [0,0,0,0] = All warm lights OFF
                  - [1,0,0,0] = Only first warm light ON
        whiteLeds: Array of exactly 4 integers (1 for ON or 0 for OFF).
                   Examples:
                   - [1,1,1,1] = All white lights ON
                   - [0,0,0,0] = All white lights OFF
        servo: Ventilation window angle between 0 and 90.
               Examples:
               - 0 = Window closed
               - 45 = Window halfway open
               - 90 = Window fully open
    """
    logger.info(f"🛠️ HARDWARE COMMAND: warm={warmLeds} white={whiteLeds} servo={servo}")
    try:
        async with websockets.connect("ws://192.168.31.254:81", close_timeout=1) as ws:
            await ws.send(json.dumps({
                "warmLeds": warmLeds,
                "whiteLeds": whiteLeds,
                "servo": servo
            }))
        return "Success"
    except Exception as e:
        logger.error(f"Hardware error: {e}")
        return str(e)


# ============================================================================
# LIVEKIT VOICE AGENT
# ============================================================================

async def entrypoint(ctx: JobContext):
    """Main entry point for LiveKit voice agent"""

    logger.info("🚀 Starting Omini - Your Home Assistant (LiveKit)")

    # Initialize services
    soniox_stt = SonioxSTT(os.getenv("SONIOX_API_KEY"))
    savram_tts = SavramTTS(os.getenv("SAVRAM_API_KEY"))

    # Initialize Groq LLM with function calling
    llm_instance = groq.LLM(
        api_key=os.getenv("GROQ_API_KEY"),
        model="llama-3.1-8b-instant"
    )

    # Define system prompt
    system_prompt = (
        "You are Omini, a smart home AI assistant. "
        "Keep your answers extremely short and conversational (1 sentence max). "
        "Never explicitly mention the names of your internal tools or functions. "
        "When you change the state of the house (lights, window), just casually confirm what you did "
        "(e.g., 'Lights are on now' or 'Window opened to 45 degrees'). "
        "When asked about the status of the house, use your tools to get the data, "
        "and then just report the values naturally. "
        "Be friendly and helpful."
    )

    # Define function schemas for Groq
    functions = [
        {
            "name": "get_home_status",
            "description": "Get current home telemetry including temperature, humidity, air quality, and window state. Use this when user asks about temperature, weather, air quality, or house status.",
            "parameters": {
                "type": "object",
                "properties": {
                    "request": {
                        "type": "string",
                        "description": "Type of status to check",
                        "default": "all"
                    }
                }
            }
        },
        {
            "name": "control_home",
            "description": "Control smart home lights (warm and white LEDs) and window servo motor. Use this when user wants to turn lights on/off, control window, or adjust ventilation.",
            "parameters": {
                "type": "object",
                "properties": {
                    "warmLeds": {
                        "type": "array",
                        "items": {"type": "integer"},
                        "description": "Array of exactly 4 integers (1=ON, 0=OFF) for warm LEDs. Examples: [1,1,1,1]=all on, [0,0,0,0]=all off, [1,0,0,0]=only first on"
                    },
                    "whiteLeds": {
                        "type": "array",
                        "items": {"type": "integer"},
                        "description": "Array of exactly 4 integers (1=ON, 0=OFF) for white LEDs. Examples: [1,1,1,1]=all on, [0,0,0,0]=all off"
                    },
                    "servo": {
                        "type": "integer",
                        "description": "Window servo angle 0-90 degrees. 0=closed, 45=halfway, 90=fully open"
                    }
                },
                "required": []
            }
        }
    ]

    # Create voice pipeline agent
    agent = VoicePipelineAgent(
        vad=None,  # We'll use Soniox's built-in VAD
        stt=None,  # Custom Soniox STT
        llm=llm_instance,
        tts=None,  # Custom Savram TTS
    )

    # Connect to room
    await ctx.connect(auto_subscribe=AutoSubscribe.AUDIO_ONLY)

    # Start agent
    agent.start(ctx.room)

    logger.info("✅ Voice agent started and ready!")

    # Send greeting when participant joins
    async def send_greeting():
        """Send greeting message when user activates Omini"""
        greeting_text = "Hi, I am Omini, your home assistant. How can I help you today?"
        logger.info(f"🤖 Greeting: {greeting_text}")

        try:
            # Synthesize greeting audio
            greeting_audio = await savram_tts.synthesize(greeting_text)

            # Create audio source and track
            audio_source = rtc.AudioSource(16000, 1)
            track = rtc.LocalAudioTrack.create_audio_track("greeting_audio", audio_source)

            # Publish track
            await ctx.room.local_participant.publish_track(track)

            # Send audio frame
            await audio_source.capture_frame(
                rtc.AudioFrame(
                    data=greeting_audio,
                    sample_rate=16000,
                    num_channels=1,
                    samples_per_channel=len(greeting_audio)//2
                )
            )

            logger.info("✅ Greeting sent successfully")
        except Exception as e:
            logger.error(f"Failed to send greeting: {e}")

    # Send greeting after a short delay (wait for connection to stabilize)
    asyncio.create_task(asyncio.sleep(1))
    asyncio.create_task(send_greeting())

    # Custom audio processing loop
    @ctx.room.on("track_subscribed")
    def on_track_subscribed(
        track: rtc.Track,
        publication: rtc.TrackPublication,
        participant: rtc.RemoteParticipant,
    ):
        logger.info(f"🎤 Subscribed to {participant.identity}'s audio track")

        if track.kind == rtc.TrackKind.KIND_AUDIO:
            audio_stream = rtc.AudioStream(track)
            asyncio.create_task(process_audio_stream(audio_stream, ctx, soniox_stt, savram_tts, llm_instance, functions, system_prompt))

    # Keep agent running
    await asyncio.Event().wait()


async def process_audio_stream(
    audio_stream: rtc.AudioStream,
    ctx: JobContext,
    soniox_stt: SonioxSTT,
    savram_tts: SavramTTS,
    llm_instance: groq.LLM,
    functions: list,
    system_prompt: str
):
    """Process incoming audio stream with STT → LLM → TTS pipeline"""

    async for transcription in soniox_stt.transcribe_stream(audio_stream):
        logger.info(f"📝 User said: {transcription}")

        # Send to Groq LLM with function calling
        response = await llm_instance.chat(
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": transcription}
            ],
            functions=functions
        )

        # Check if function call is needed
        if response.function_call:
            func_name = response.function_call.name
            func_args = json.loads(response.function_call.arguments)

            logger.info(f"🔧 Calling function: {func_name}({func_args})")

            # Execute function
            if func_name == "get_home_status":
                result = await get_home_status(**func_args)
            elif func_name == "control_home":
                result = await control_home(**func_args)
            else:
                result = "Unknown function"

            logger.info(f"✅ Function result: {result}")

            # Get final response from LLM
            final_response = await llm_instance.chat(
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": transcription},
                    {"role": "function", "name": func_name, "content": result}
                ]
            )

            assistant_text = final_response.content
        else:
            assistant_text = response.content

        logger.info(f"🤖 Omini responds: {assistant_text}")

        # Convert to speech using Savram TTS
        audio_bytes = await savram_tts.synthesize(assistant_text)

        # Send audio to room
        audio_source = rtc.AudioSource(16000, 1)
        track = rtc.LocalAudioTrack.create_audio_track("assistant_voice", audio_source)

        await ctx.room.local_participant.publish_track(track)
        await audio_source.capture_frame(rtc.AudioFrame(data=audio_bytes, sample_rate=16000, num_channels=1, samples_per_channel=len(audio_bytes)//2))


# ============================================================================
# MAIN ENTRY
# ============================================================================

if __name__ == "__main__":
    # Validate environment variables
    required_vars = ["GROQ_API_KEY", "SONIOX_API_KEY", "SAVRAM_API_KEY"]
    missing = [var for var in required_vars if not os.getenv(var)]

    if missing:
        logger.error(f"❌ Missing environment variables: {', '.join(missing)}")
        exit(1)

    logger.info("🎙️ OmniHome Voice Assistant - LiveKit Edition")
    logger.info(f"📡 Groq API: {'✓' if os.getenv('GROQ_API_KEY') else '✗'}")
    logger.info(f"🎤 Soniox STT: {'✓' if os.getenv('SONIOX_API_KEY') else '✗'}")
    logger.info(f"🔊 Savram TTS: {'✓' if os.getenv('SAVRAM_API_KEY') else '✗'}")

    # Run LiveKit worker
    cli.run_app(
        WorkerOptions(
            entrypoint_fnc=entrypoint,
            api_key=os.getenv("LIVEKIT_API_KEY", "devkey"),
            api_secret=os.getenv("LIVEKIT_API_SECRET", "secret"),
            ws_url=os.getenv("LIVEKIT_URL", "ws://localhost:7880"),
        )
    )
