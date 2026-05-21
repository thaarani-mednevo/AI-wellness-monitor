"""
TTS Service using Kokoro ONNX
-------------------------------
- Aria (female persona) -> af_heart voice (warm, natural)
- Orion (male persona)  -> am_adam  voice (calm, authoritative)
- Model files are downloaded from GitHub Releases on first use.
- Falls back gracefully if Kokoro is not available.
"""

import os
import io
import re
import logging
import urllib.request

logger = logging.getLogger(__name__)

# Voice mapping: persona -> Kokoro voice ID
VOICE_MAP = {
    "female": "af_heart",   # Aria - warm, natural female
    "aria":   "af_heart",
    "male":   "am_adam",    # Orion - calm, deep male
    "orion":  "am_adam",
}

# ── Model file locations ──────────────────────────────────────────────────────
_MODELS_DIR   = os.path.join(os.path.dirname(__file__), "..", "..", "uploads", "kokoro_models")
_MODEL_PATH   = os.path.join(_MODELS_DIR, "kokoro-v1.0.onnx")
_VOICES_PATH  = os.path.join(_MODELS_DIR, "voices-v1.0.bin")

_BASE_URL     = "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0"
_MODEL_URL    = f"{_BASE_URL}/kokoro-v1.0.onnx"
_VOICES_URL   = f"{_BASE_URL}/voices-v1.0.bin"

_kokoro        = None
_kokoro_loaded = False
_kokoro_error  = None


def _ensure_model_files():
    """Download model files from GitHub Releases if not already present."""
    os.makedirs(_MODELS_DIR, exist_ok=True)

    files = [
        (_MODEL_PATH,  _MODEL_URL,  "kokoro-v1.0.onnx"),
        (_VOICES_PATH, _VOICES_URL, "voices-v1.0.bin"),
    ]

    for local_path, url, name in files:
        if not os.path.exists(local_path) or os.path.getsize(local_path) < 1024:
            logger.info(f"[TTS] Downloading {name} ...")
            try:
                urllib.request.urlretrieve(url, local_path)
                logger.info(f"[TTS] Downloaded {name} ({os.path.getsize(local_path) // 1024} KB)")
            except Exception as e:
                raise RuntimeError(f"Failed to download {name}: {e}")


def _load_kokoro():
    """Lazy-load Kokoro ONNX engine once, cache globally."""
    global _kokoro, _kokoro_loaded, _kokoro_error
    if _kokoro_loaded:
        return _kokoro

    try:
        _ensure_model_files()
        from kokoro_onnx import Kokoro
        _kokoro = Kokoro(
            os.path.normpath(_MODEL_PATH),
            os.path.normpath(_VOICES_PATH)
        )
        logger.info("[TTS] Kokoro ONNX v1.0 loaded successfully.")
    except Exception as e:
        _kokoro_error = str(e)
        _kokoro = None
        logger.warning(f"[TTS] Kokoro not available: {e}")

    _kokoro_loaded = True
    return _kokoro


def synthesize(text: str, voice_gender: str = "female") -> bytes | None:
    """
    Convert text to speech using Kokoro ONNX.

    Args:
        text:         The text to synthesize.
        voice_gender: "female"/"aria" or "male"/"orion".

    Returns:
        WAV audio bytes, or None if TTS is unavailable.
    """
    kokoro = _load_kokoro()
    if kokoro is None:
        return None

    voice_id = VOICE_MAP.get(voice_gender.lower(), VOICE_MAP["female"])
    clean    = _clean_for_tts(text)
    if not clean.strip():
        return None

    try:
        import soundfile as sf

        samples, sample_rate = kokoro.create(
            clean,
            voice=voice_id,
            speed=1.0,
            lang="en-us"
        )

        buf = io.BytesIO()
        sf.write(buf, samples, sample_rate, format="WAV")
        buf.seek(0)
        return buf.read()

    except Exception as e:
        logger.error(f"[TTS] Synthesis error: {e}")
        return None


def _clean_for_tts(text: str) -> str:
    """Strip markdown and normalise text for spoken audio."""
    # Remove bold/italic markdown
    text = re.sub(r"\*{1,3}(.*?)\*{1,3}", r"\1", text)
    # Remove headers
    text = re.sub(r"#+\s*", "", text)
    # Remove bullet dashes
    text = re.sub(r"^\s*[-*]\s+", "", text, flags=re.MULTILINE)
    # Remove URLs
    text = re.sub(r"https?://\S+", "", text)
    # Collapse whitespace
    text = re.sub(r"\s+", " ", text).strip()
    return text


def is_available() -> bool:
    return _load_kokoro() is not None


def get_status() -> dict:
    available = is_available()
    return {
        "engine":    "kokoro-onnx",
        "available": available,
        "model":     "kokoro-v1.0",
        "voices":    list(VOICE_MAP.keys()) if available else [],
        "error":     _kokoro_error if not available else None,
        "model_path": os.path.normpath(_MODEL_PATH) if available else None,
    }
