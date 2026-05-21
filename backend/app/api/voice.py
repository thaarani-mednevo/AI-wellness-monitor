from fastapi import APIRouter, UploadFile, File
import os
import asyncio
import shutil
import tempfile
import json
import subprocess
import ollama
import imageio_ffmpeg

from pydantic import BaseModel
from typing import Optional

router = APIRouter()

# ─────────────────────────────────────────────
# FIX D: asyncio lock to prevent race conditions
# ─────────────────────────────────────────────
state_lock = asyncio.Lock()

# ─────────────────────────────────────────────
# Sync Bridge for Local Voice Agent
# ─────────────────────────────────────────────
class VoiceSyncRequest(BaseModel):
    action: str
    target: str
    value: Optional[str] = None

pending_voice_actions = []

@router.post("/sync-agent-state")
async def sync_agent_state(req: VoiceSyncRequest):
    """Receive state updates from the local voice agent and queue them for the frontend."""
    async with state_lock:
        pending_voice_actions.append(req.dict())
    print(f"[VOICE] Synced action from local agent: {req.action} -> {req.target}")
    return {"status": "success"}

def get_pending_voice_actions():
    """Get and clear pending actions for the WebSocket."""
    actions = list(pending_voice_actions)
    pending_voice_actions.clear()
    return actions


# ─────────────────────────────────────────────
# FIX A: Whisper preloaded at import time
# (main.py calls preload_whisper() on startup)
# ─────────────────────────────────────────────
whisper_model = None

def preload_whisper():
    """Call this once at app startup to avoid cold-start delay."""
    global whisper_model
    if whisper_model is None:
        from faster_whisper import WhisperModel
        print("[VOICE] Loading Whisper tiny.en (preloading at startup)...")
        whisper_model = WhisperModel("tiny.en", device="cpu", compute_type="int8", num_workers=4)
        print("[VOICE] Whisper ready.")
    return whisper_model

def get_whisper_model():
    global whisper_model
    if whisper_model is None:
        preload_whisper()
    return whisper_model


# ─────────────────────────────────────────────
# Agent State
# ─────────────────────────────────────────────
conversation_history = []
form_state = {
    "name": "", "age": "", "gender": "", "blood_group": "",
    "email": "", "phone_number": "", "city": "", "state": "", "country": "",
    "pincode": "", "emergency_contact_name": "",
    "emergency_contact_phone": "", "relationship": "",
    "conditions": "", "allergies": ""
}

# ─────────────────────────────────────────────
# Tool Definitions
# ─────────────────────────────────────────────
TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "fill_form_field",
            "description": "Fill a single profile field: name, age, gender, blood_group, city, email, phone_number, pincode, etc.",
            "parameters": {
                "type": "object",
                "properties": {
                    "field": {"type": "string", "enum": list(form_state.keys())},
                    "value": {"type": "string"}
                },
                "required": ["field", "value"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "fill_multiple_fields",
            "description": "Fill multiple profile fields at once. E.g. 'My name is Thaarani, age 25, from Chennai'",
            "parameters": {
                "type": "object",
                "properties": {
                    "fields": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "properties": {
                                "field": {"type": "string"},
                                "value": {"type": "string"}
                            }
                        }
                    }
                },
                "required": ["fields"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "navigate",
            "description": "Navigate to a page: profile, dashboard, wellness, reports, logout",
            "parameters": {
                "type": "object",
                "properties": {
                    "page": {"type": "string", "enum": ["profile", "dashboard", "wellness", "reports", "logout"]}
                },
                "required": ["page"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "read_form",
            "description": "Read back what the user has filled in so far.",
            "parameters": {"type": "object", "properties": {}}
        }
    },
    {
        "type": "function",
        "function": {
            "name": "submit_form",
            "description": "Submit the profile form after all fields are filled.",
            "parameters": {"type": "object", "properties": {}}
        }
    }
]


def map_tool_to_actions(name, args):
    actions = []

    if name == "fill_form_field":
        f, v = args["field"], args["value"]
        form_state[f] = v
        actions.append({"action": "set_profile", "target": f, "value": v})
        actions.append({"action": "speak", "reply": f"Ok, {f.replace('_', ' ')} is {v}"})

    elif name == "fill_multiple_fields":
        summary = []
        for item in args["fields"]:
            f, v = item["field"], item["value"]
            if f in form_state:
                form_state[f] = v
                actions.append({"action": "set_profile", "target": f, "value": v})
                summary.append(f.replace('_', ' '))
        actions.append({"action": "speak", "reply": f"Updated your {', '.join(summary)}"})

    elif name == "navigate":
        mapping = {
            "profile": "Profile", "dashboard": "Dashboard",
            "wellness": "Wellness AI", "reports": "Lab Reports", "logout": "logout"
        }
        target = mapping.get(args["page"], "Dashboard")
        action_type = "logout" if target == "logout" else "navigate"
        actions.append({"action": action_type, "target": target})
        actions.append({"action": "speak", "reply": f"Opening {args['page']}"})

    elif name == "read_form":
        filled = [f"{k.replace('_', ' ')} is {v}" for k, v in form_state.items() if v]
        reply = "You've entered: " + ", ".join(filled) if filled else "Your form is empty."
        actions.append({"action": "speak", "reply": reply})

    elif name == "submit_form":
        actions.append({"action": "trigger", "target": "submitProfile"})
        actions.append({"action": "speak", "reply": "Submitting your profile now."})

    return actions


# ─────────────────────────────────────────────
# FIX E: WebM → WAV conversion helper
# ─────────────────────────────────────────────
def convert_to_wav(input_path: str) -> str:
    """Convert any browser audio format (webm, ogg, mp4) to 16kHz mono WAV for Whisper."""
    wav_path = input_path.replace(".webm", ".wav").replace(".ogg", ".wav").replace(".mp4", ".wav")
    if wav_path == input_path:
        wav_path = input_path + ".wav"
    ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
    result = subprocess.run(
        [ffmpeg_exe, "-y", "-i", input_path, "-ar", "16000", "-ac", "1", "-f", "wav", wav_path],
        capture_output=True, text=True
    )
    if result.returncode != 0:
        raise RuntimeError(f"ffmpeg conversion failed: {result.stderr}")
    return wav_path


# ─────────────────────────────────────────────
# Main Voice Endpoint
# ─────────────────────────────────────────────
@router.post("/process-audio")
async def process_audio(file: UploadFile = File(...)):
    global conversation_history

    # Save uploaded audio to a temp file
    suffix = os.path.splitext(file.filename or "audio.webm")[1] or ".webm"
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        shutil.copyfileobj(file.file, tmp)
        tmp_path = tmp.name

    wav_path = None
    try:
        # FIX E: Convert to WAV before passing to Whisper
        wav_path = await asyncio.to_thread(convert_to_wav, tmp_path)

        # Transcribe
        whisper = get_whisper_model()
        def transcribe():
            segments, _ = whisper.transcribe(wav_path, language="en", beam_size=1, vad_filter=True)
            return "".join(seg.text for seg in segments).lower().strip()

        text = await asyncio.to_thread(transcribe)
        print(f"[VOICE] User said: '{text}'")

        if not text:
            return {"status": "success", "actions": [{"action": "speak", "reply": "Sorry, I didn't catch that."}]}

        # FIX D: Lock before mutating shared state
        async with state_lock:
            conversation_history.append({"role": "user", "content": text})
            # Keep only last 10 turns
            if len(conversation_history) > 10:
                conversation_history = conversation_history[-10:]
            history_snapshot = list(conversation_history)

        # Call Ollama — run in thread so it doesn't block the event loop
        def call_ollama():
            return ollama.chat(
                model="llama3.2:1b",
                messages=[
                    {
                        "role": "system",
                        "content": (
                            "You are HealthAI, a voice assistant for a health app. "
                            "Always use the provided tools to fill forms, navigate pages, or read back data. "
                            "Never make up field values. Keep spoken replies under 8 words."
                        )
                    },
                    *history_snapshot
                ],
                tools=TOOLS
            )

        response = await asyncio.to_thread(call_ollama)
        msg = response["message"]

        all_actions = []

        if msg.get("tool_calls"):
            # FIX C: Append assistant tool-call message to history
            async with state_lock:
                conversation_history.append({
                    "role": "assistant",
                    "content": msg.get("content") or "",
                    "tool_calls": msg["tool_calls"]
                })

            tool_results = []
            for call in msg["tool_calls"]:
                name = call["function"]["name"]
                args = call["function"]["arguments"]
                if isinstance(args, str):
                    args = json.loads(args)

                actions = map_tool_to_actions(name, args)
                all_actions.extend(actions)

                # Build tool result summary for history
                tool_results.append({
                    "role": "tool",
                    "content": f"Done: {name}({json.dumps(args)})"
                })

            # FIX C: Append tool results so model knows what happened
            async with state_lock:
                conversation_history.extend(tool_results)

        else:
            # Plain text reply — append to history normally
            reply_text = msg.get("content", "I'm not sure how to help with that.")
            all_actions.append({"action": "speak", "reply": reply_text})

            async with state_lock:
                conversation_history.append({"role": "assistant", "content": reply_text})

        return {"status": "success", "actions": all_actions}

    except FileNotFoundError:
        # ffmpeg not installed
        print("[VOICE] ffmpeg not found — install it with: sudo apt install ffmpeg")
        return {"status": "error", "message": "ffmpeg is not installed on the server. Run: sudo apt install ffmpeg"}

    except Exception as e:
        print(f"[VOICE] Error: {e}")
        return {"status": "error", "message": str(e)}

    finally:
        if tmp_path and os.path.exists(tmp_path):
            os.remove(tmp_path)
        if wav_path and os.path.exists(wav_path):
            os.remove(wav_path)