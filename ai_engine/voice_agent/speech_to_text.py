"""
voice_pipeline.py
-----------------
Realtime Voice Pipeline:
  Mic → Silero VAD → Chunk STT → Partial Transcript → LLM Stream → Piper TTS Stream

NO fixed-duration recording. NO WAV save/load loops. NO blocking functions.
Everything streams chunk by chunk.
"""

import asyncio
import queue
import threading
import numpy as np
import sounddevice as sd
from faster_whisper import WhisperModel
import torch
import struct
import subprocess
import os
import time

# ─────────────────────────────────────────
# SILERO VAD  (best VAD — replaces webrtcvad)
# pip install torch torchaudio
# ─────────────────────────────────────────

class SileroVAD:
    def __init__(self):
        self.model, self.utils = torch.hub.load(
            repo_or_dir="snakers4/silero-vad",
            model="silero_vad",
            force_reload=False,
            onnx=False
        )
        (self.get_speech_ts,
         self.save_audio,
         self.read_audio,
         self.VADIterator,
         self.collect_chunks) = self.utils

        self.vad_iterator = self.VADIterator(
            self.model,
            threshold=0.4,          # sensitivity — lower = more sensitive
            sampling_rate=16000,
            min_silence_duration_ms=600,   # 600ms silence → stop
            speech_pad_ms=100
        )

    def is_speech(self, chunk_np: np.ndarray) -> dict:
        """Returns dict with 'start'/'end' keys if speech boundary detected."""
        tensor = torch.from_numpy(chunk_np).float()
        result = self.vad_iterator(tensor, return_seconds=False)
        return result  # None or {"start": N} or {"end": N}

    def reset(self):
        self.vad_iterator.reset_states()


# ─────────────────────────────────────────
# WHISPER STT  (tiny.en — fastest for English)
# ─────────────────────────────────────────

class StreamingSTT:
    def __init__(self):
        print("[STT] Loading Whisper tiny.en ...")
        self.model = WhisperModel(
            "tiny.en",           # tiny.en is 3× faster than tiny for English
            device="cpu",
            compute_type="int8",
            num_workers=2        # parallel decoding
        )
        print("[STT] Ready.")

    def transcribe(self, audio_np: np.ndarray) -> str:
        """Transcribe a numpy int16 array. Returns text."""
        # Whisper expects float32 normalized to [-1, 1]
        audio_f32 = audio_np.astype(np.float32) / 32768.0
        segments, _ = self.model.transcribe(
            audio_f32,
            language="en",
            beam_size=1,         # beam_size=1 = greedy = fastest
            vad_filter=False,    # Silero VAD handles this already
            condition_on_previous_text=False
        )
        return "".join(seg.text for seg in segments).strip()


# ─────────────────────────────────────────
# PIPER TTS  (ultra-fast local TTS)
# Install: pip install piper-tts
# ─────────────────────────────────────────

class PiperTTS:
    """
    Streams audio from Piper TTS directly to speaker using the piper library.
    Pre-loads the model for near-instant response.
    """

    # Model path relative to root
    MODEL_PATH  = os.path.join(os.path.dirname(__file__), "..", "..", "piper_models", "en_US-lessac-medium.onnx")
    SAMPLE_RATE = 22050

    def __init__(self):
        self.voice = None
        try:
            from piper.voice import PiperVoice
            if os.path.exists(self.MODEL_PATH):
                self.voice = PiperVoice.load(self.MODEL_PATH)
                print(f"[TTS] Piper library loaded: {self.MODEL_PATH}")
            else:
                print(f"[TTS] WARNING: Model not found at {self.MODEL_PATH}")
        except ImportError:
            print("[TTS] WARNING: piper-tts library not found.")
        except Exception as e:
            print(f"[TTS] Error loading Piper: {e}")

    def speak(self, text: str):
        """Speak text. Near-instant start using memory-loaded model."""
        if not text.strip():
            return
        
        if self.voice:
            try:
                self._speak_library(text)
                return
            except Exception as e:
                print(f"[TTS] Library error: {e}")

        # Fallback to edge-tts
        self._speak_edge_tts(text)

    def _speak_library(self, text: str):
        """Use the piper library for synthesis."""
        import sounddevice as sd
        
        # Use an output stream for playback
        stream = sd.OutputStream(
            samplerate=self.SAMPLE_RATE,
            channels=1,
            dtype="int16"
        )
        stream.start()
        
        try:
            # Piper synthesis yields raw PCM chunks (int16)
            for audio_bytes in self.voice.synthesize(text):
                audio_np = np.frombuffer(audio_bytes, dtype=np.int16)
                stream.write(audio_np)
        finally:
            stream.stop()
            stream.close()


    def _speak_edge_tts(self, text: str):
        """Fallback: edge-tts (needs internet)."""
        import edge_tts
        import pygame

        async def _run():
            comm = edge_tts.Communicate(text, voice="en-IN-NeerjaNeural")
            await comm.save("_tts_tmp.mp3")

        asyncio.run(_run())
        pygame.mixer.init()
        pygame.mixer.music.load("_tts_tmp.mp3")
        pygame.mixer.music.play()
        while pygame.mixer.music.get_busy():
            time.sleep(0.05)


# ─────────────────────────────────────────
# WAKE WORD — Porcupine
# pip install pvporcupine
# Get free key: https://console.picovoice.ai/
# ─────────────────────────────────────────

class WakeWordDetector:
    """
    Listens for "Hey MedNevo" / "Hello Doctor" before activating.
    Uses Porcupine (runs on-device, <1ms latency).
    """

    ACCESS_KEY = "YOUR_PICOVOICE_ACCESS_KEY"   # ← replace this
    KEYWORDS   = ["hey siri", "ok google"]      # built-in keywords for testing
    # For custom "Hey MedNevo": use Porcupine console to train & download .ppn file

    def __init__(self):
        try:
            import pvporcupine
            self.porcupine = pvporcupine.create(
                access_key=self.ACCESS_KEY,
                keywords=self.KEYWORDS
            )
            self.frame_length   = self.porcupine.frame_length    # 512 samples
            self.sample_rate    = self.porcupine.sample_rate      # 16000
            self.available      = True
            print(f"[WAKE] Porcupine ready. Listening for: {self.KEYWORDS}")
        except Exception as e:
            print(f"[WAKE] Porcupine not available ({e}). Wake word disabled.")
            self.available = False

    def wait_for_wake_word(self) -> bool:
        """Block until wake word detected. Returns True when heard."""
        if not self.available:
            return True  # skip wake word if not configured

        print("[WAKE] Waiting for wake word...")
        detected = False

        def audio_callback(indata, frames, time_info, status):
            nonlocal detected
            if detected:
                return
            pcm = struct.unpack_from("h" * self.frame_length, bytes(indata))
            result = self.porcupine.process(pcm)
            if result >= 0:
                detected = True
                print(f"[WAKE] Wake word detected! ({self.KEYWORDS[result]})")

        with sd.RawInputStream(
            samplerate=self.sample_rate,
            channels=1,
            dtype="int16",
            blocksize=self.frame_length,
            callback=audio_callback
        ):
            while not detected:
                time.sleep(0.01)

        return True

    def close(self):
        if self.available:
            self.porcupine.delete()


# ─────────────────────────────────────────
# REALTIME MIC RECORDER with Silero VAD
# ─────────────────────────────────────────

class RealtimeMicRecorder:
    """
    Streams mic → Silero VAD → collects speech frames → returns numpy array.
    No fixed duration. Stops exactly when user stops speaking.
    """

    SAMPLE_RATE   = 16000
    CHUNK_SAMPLES = 512    # Silero VAD expects 512 samples @ 16kHz

    def __init__(self, vad: SileroVAD):
        self.vad        = vad
        self.audio_q    = queue.Queue()
        self._recording = False

    def _callback(self, indata, frames, time_info, status):
        if self._recording:
            self.audio_q.put(bytes(indata))

    def record(self, max_seconds: float = 15.0) -> np.ndarray:
        """Record one utterance. Returns int16 numpy array."""
        self.vad.reset()
        self._recording = True
        speech_frames   = []
        silent_chunks   = 0
        speech_started  = False
        MAX_SILENT      = int((600 / 1000) * self.SAMPLE_RATE / self.CHUNK_SAMPLES)
        # 600ms silence at 512-sample chunks = ~18 chunks

        deadline = time.time() + max_seconds

        print("[MIC] 🎤 Listening...")

        with sd.RawInputStream(
            samplerate=self.SAMPLE_RATE,
            channels=1,
            dtype="int16",
            blocksize=self.CHUNK_SAMPLES,
            callback=self._callback
        ):
            while time.time() < deadline:
                try:
                    raw = self.audio_q.get(timeout=0.5)
                except queue.Empty:
                    continue

                chunk_np = np.frombuffer(raw, dtype=np.int16)
                result   = self.vad.is_speech(chunk_np)

                if result is not None:
                    if "start" in result:
                        speech_started = True
                        silent_chunks  = 0
                        print("[MIC] 🔊 Speech detected")
                    elif "end" in result and speech_started:
                        silent_chunks += 1
                        if silent_chunks >= MAX_SILENT:
                            print("[MIC] 🔇 Silence detected — stopping")
                            break

                if speech_started:
                    speech_frames.append(chunk_np)

        self._recording = False

        if not speech_frames:
            return np.array([], dtype=np.int16)

        return np.concatenate(speech_frames)