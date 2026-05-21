"""
main.py
-------
Entry point — ties all modules together.

Run:
    python main.py

Install all deps:
    pip install faster-whisper torch torchaudio sounddevice scipy
    pip install piper-tts pvporcupine edge-tts pygame
    pip install ollama redis webrtcvad numpy

Piper model download (run once):
    mkdir piper_models
    python -c "
    from piper import PiperVoice
    import urllib.request
    url = 'https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_IN/indic_voices/medium/en_IN-indic_voices-medium.onnx'
    urllib.request.urlretrieve(url, 'piper_models/en_IN-indic_voices-medium.onnx')
    print('Downloaded.')
    "

Ollama models:
    ollama pull phi3:mini
    ollama pull llama3.2:1b   (backup)
"""

import time
import signal
import sys

from voice_pipeline import SileroVAD, StreamingSTT, PiperTTS, WakeWordDetector, RealtimeMicRecorder
from agent import agent_turn

# ─────────────────────────────────────────
# STARTUP
# ─────────────────────────────────────────

print("=" * 50)
print("  HealthAI Voice Assistant — Realtime Stack")
print("=" * 50)

# Load all models at startup (so no delay during conversation)
print("\n[INIT] Loading models...")

t0 = time.time()

vad       = SileroVAD()
stt       = StreamingSTT()
tts       = PiperTTS()
wake      = WakeWordDetector()
recorder  = RealtimeMicRecorder(vad)

print(f"[INIT] All models loaded in {time.time()-t0:.1f}s\n")


# ─────────────────────────────────────────
# SPEAK FUNCTION (passed to agent)
# ─────────────────────────────────────────

def speak(text: str):
    """TTS speak — called per sentence for low latency."""
    print(f"[ASSISTANT] {text}")
    tts.speak(text)


# ─────────────────────────────────────────
# GRACEFUL SHUTDOWN
# ─────────────────────────────────────────

def shutdown(sig, frame):
    print("\n[SHUTDOWN] Stopping...")
    wake.close()
    sys.exit(0)

signal.signal(signal.SIGINT, shutdown)


# ─────────────────────────────────────────
# MAIN LOOP
# ─────────────────────────────────────────

speak("Health AI ready. Say Hey MedNevo to start.")

while True:

    # ── 1. Wait for wake word ──────────────────
    wake.wait_for_wake_word()
    speak("Yes?")

    # ── 2. Record one utterance with Silero VAD ─
    t_record = time.time()
    audio_np  = recorder.record(max_seconds=15.0)

    if len(audio_np) == 0:
        speak("I didn't hear anything")
        continue

    print(f"[TIMER] Record: {time.time()-t_record:.2f}s")

    # ── 3. Transcribe ───────────────────────────
    t_stt   = time.time()
    text    = stt.transcribe(audio_np)
    print(f"[TIMER] STT: {time.time()-t_stt:.2f}s")
    print(f"[USER]  {text}")

    if not text:
        speak("Could you repeat that?")
        continue

    # ── 4. Agent (LLM + tools + streaming TTS) ──
    t_agent = time.time()
    agent_turn(text, speak_fn=speak)
    print(f"[TIMER] Agent+TTS: {time.time()-t_agent:.2f}s")

    print()  # blank line between turns