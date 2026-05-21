"""
agent.py
--------
Streaming LLM Agent with tool-calling.
- Uses Ollama streaming (stream=True)
- Sentence-by-sentence TTS for low perceived latency
- Form state management
- Redis memory (optional — falls back to in-memory)
"""

import json
import re
import ollama
from typing import Callable

# ─────────────────────────────────────────
# FORM STATE
# ─────────────────────────────────────────

form_state = {
    "full_name": "", "age": "", "gender": "", "blood_group": "",
    "email": "", "phone": "", "city": "", "state": "", "country": "",
    "pincode": "", "emergency_contact_name": "",
    "emergency_contact_phone": "", "emergency_contact_relationship": ""
}

FIELD_LABELS = {
    "full_name": "Full Name", "age": "Age", "gender": "Gender",
    "blood_group": "Blood Group", "email": "Email", "phone": "Phone Number",
    "city": "City", "state": "State", "country": "Country",
    "pincode": "Pincode", "emergency_contact_name": "Emergency Contact Name",
    "emergency_contact_phone": "Emergency Contact Phone",
    "emergency_contact_relationship": "Emergency Contact Relationship"
}

BLOOD_GROUP_MAP = {
    "o positive": "O+", "o negative": "O-",
    "a positive": "A+", "a negative": "A-",
    "b positive": "B+", "b negative": "B-",
    "ab positive": "AB+", "ab negative": "AB-",
}

def normalize_value(field: str, value: str) -> str:
    if field == "blood_group":
        return BLOOD_GROUP_MAP.get(value.lower().strip(), value.upper())
    if field == "gender":
        v = value.lower()
        if any(w in v for w in ["female", "girl", "woman"]):
            return "Female"
        if any(w in v for w in ["male", "boy", "man"]):
            return "Male"
    return value.strip()


# ─────────────────────────────────────────
# TOOL DEFINITIONS
# ─────────────────────────────────────────

TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "fill_form_field",
            "description": (
                "Fill a specific field in the health profile form.\n"
                "Fields: full_name, age, gender, blood_group, email, phone, "
                "city, state, country, pincode, emergency_contact_name, "
                "emergency_contact_phone, emergency_contact_relationship.\n"
                "Examples: 'enter name Thaarani' → full_name=Thaarani, "
                "'O positive' → blood_group=O+, 'age 25' → age=25"
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "field": {
                        "type": "string",
                        "enum": list(form_state.keys())
                    },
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
            "description": (
                "Fill multiple form fields in ONE call when user gives "
                "multiple details. E.g. 'My name is Thaarani, age 25, Chennai'"
            ),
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
                            },
                            "required": ["field", "value"]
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
            "name": "submit_form",
            "description": "Submit the health profile. Trigger: 'submit', 'save', 'done', 'finish'",
            "parameters": {"type": "object", "properties": {}}
        }
    },
    {
        "type": "function",
        "function": {
            "name": "read_form",
            "description": "Read back filled fields. Trigger: 'what did I enter', 'check details', 'read form'",
            "parameters": {"type": "object", "properties": {}}
        }
    },
    {
        "type": "function",
        "function": {
            "name": "navigate",
            "description": "Navigate to a page. Trigger: 'open X', 'go to X', 'show X'",
            "parameters": {
                "type": "object",
                "properties": {
                    "page": {
                        "type": "string",
                        "enum": ["profile", "dashboard", "wellness", "reports", "logout"]
                    }
                },
                "required": ["page"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "log_health",
            "description": "Log health metric: blood pressure, glucose, weight, steps, sleep, mood, pain",
            "parameters": {
                "type": "object",
                "properties": {
                    "metric": {"type": "string"},
                    "value":  {"type": "string"},
                    "unit":   {"type": "string"}
                },
                "required": ["metric", "value"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "set_reminder",
            "description": "Set reminder: medication, appointment, exercise",
            "parameters": {
                "type": "object",
                "properties": {
                    "reminder_type": {"type": "string"},
                    "time":          {"type": "string"},
                    "note":          {"type": "string"}
                },
                "required": ["reminder_type", "time"]
            }
        }
    }
]


# ─────────────────────────────────────────
# TOOL EXECUTOR
# ─────────────────────────────────────────

import requests

def sync_with_backend(action, target, value=None):
    """Notify the FastAPI backend about a tool execution so it can update the frontend."""
    try:
        # We use a short timeout to avoid blocking the voice agent
        requests.post("http://localhost:8000/voice/sync-agent-state", json={
            "action": action,
            "target": target,
            "value": value
        }, timeout=0.5)
    except Exception as e:
        # Silently fail if backend is offline or slow
        print(f"[SYNC] Backend sync failed: {e}")

def execute_tool(name: str, args: dict, speak_fn: Callable) -> str:
    """
    Execute a tool and call speak_fn(text) for audio feedback.
    Returns string result for LLM context.
    """
    try:
        if name == "fill_form_field":
            field = args.get("field", "")
            value = normalize_value(field, args.get("value", ""))
            if field not in form_state:
                return f"Unknown field: {field}"
            form_state[field] = value
            label = FIELD_LABELS.get(field, field)
            speak_fn(f"{label} set to {value}")
            
            # SYNC: Update frontend
            sync_with_backend("set_profile", field, value)
            
            return f"Filled {field} = {value}"

        elif name == "fill_multiple_fields":
            results = []
            for item in args.get("fields", []):
                field = item.get("field", "")
                value = normalize_value(field, item.get("value", ""))
                if field in form_state:
                    form_state[field] = value
                    results.append(f"{FIELD_LABELS.get(field, field)}: {value}")
                    # SYNC: Update frontend per field
                    sync_with_backend("set_profile", field, value)
            summary = ", ".join(results)
            speak_fn(f"Filled {summary}")
            return f"Multiple fields: {summary}"

        elif name == "read_form":
            filled = {k: v for k, v in form_state.items() if v}
            if not filled:
                speak_fn("Nothing filled yet")
                return "Form empty"
            text = ". ".join(f"{FIELD_LABELS[k]} is {v}" for k, v in filled.items())
            speak_fn(f"Here's what you've entered: {text}")
            return text

        elif name == "submit_form":
            missing = [FIELD_LABELS[k] for k, v in form_state.items() if not v]
            if missing:
                msg = f"Please fill {', '.join(missing[:3])} before submitting"
                speak_fn(msg)
                return f"Missing: {', '.join(missing)}"
            speak_fn("Profile saved successfully")
            
            # SYNC: Trigger frontend submit
            sync_with_backend("trigger", "submitProfile")
            
            return "Form submitted"

        elif name == "navigate":
            page = args.get("page", "dashboard")
            # Map page names to frontend tab labels
            mapping = {
                "profile": "Profile", 
                "dashboard": "Dashboard", 
                "wellness": "Wellness AI", 
                "reports": "Lab Reports", 
                "logout": "logout"
            }
            target = mapping.get(page, "Dashboard")
            speak_fn(f"Opening {page}")
            
            # SYNC: Update frontend navigation
            sync_with_backend("navigate", target)
            
            return f"Navigated to {page}"

        elif name == "log_health":
            metric = args.get("metric", "")
            value  = args.get("value", "")
            unit   = args.get("unit", "")
            msg    = f"Logged {metric}: {value} {unit}".strip()
            speak_fn(msg)
            return msg

        elif name == "set_reminder":
            r_type = args.get("reminder_type", "")
            t      = args.get("time", "")
            note   = args.get("note", "")
            speak_fn(f"Reminder set for {r_type} at {t}")
            return f"Reminder: {r_type} at {t} — {note}"

    except Exception as e:
        print(f"[TOOL] Error in {name}: {e}, args={args}")
        speak_fn("Sorry, something went wrong")
        return f"Error: {e}"

    return "Unknown tool"



# ─────────────────────────────────────────
# MEMORY  (Redis optional, in-memory fallback)
# pip install redis
# ─────────────────────────────────────────

class ConversationMemory:
    def __init__(self, use_redis: bool = False):
        self._history = []
        self._redis   = None

        if use_redis:
            try:
                import redis
                self._redis = redis.Redis(host="localhost", port=6379, db=0)
                self._redis.ping()
                print("[MEMORY] Redis connected")
            except Exception as e:
                print(f"[MEMORY] Redis not available ({e}), using in-memory")

    def add(self, role: str, content: str):
        msg = {"role": role, "content": content}
        self._history.append(msg)
        # Keep last 10 turns to avoid context bloat
        if len(self._history) > 20:
            self._history = self._history[-20:]

    def get(self) -> list:
        return list(self._history)

    def clear(self):
        self._history.clear()


# ─────────────────────────────────────────
# SYSTEM PROMPT
# ─────────────────────────────────────────

SYSTEM_PROMPT = """You are a voice assistant for HealthAI app.
Help users fill health profile forms and manage health using voice.

STRICT RULES:
1. 'enter name X', 'my name is X', 'name X' → fill_form_field(full_name, X)
2. Extract ONLY the value — not instruction words
3. 'O positive' → blood_group='O+', 'B neg' → blood_group='B-'
4. Multiple details in one sentence → fill_multiple_fields
5. 'go to X', 'open X' → navigate(page=X)
6. Keep spoken replies SHORT — max 1 sentence
7. ALWAYS call a tool when action is clear — never just confirm without acting
"""


# ─────────────────────────────────────────
# AGENT TURN  — Streaming LLM + sentence TTS
# ─────────────────────────────────────────

memory = ConversationMemory(use_redis=False)

def agent_turn(user_text: str, speak_fn: Callable) -> str:
    """
    Process one user utterance.
    speak_fn is called immediately per sentence for low latency.
    Returns full reply text.
    """
    if not user_text.strip():
        return ""

    # Inject form status so LLM knows context
    form_status = "Form: " + ", ".join(
        f"{FIELD_LABELS[k]}={'✓' if v else '✗'}"
        for k, v in form_state.items()
    )

    memory.add("user", user_text)

    # ── Step 1: Tool call check (non-streaming, fast with tiny model) ──
    try:
        response = ollama.chat(
            model="phi3:mini",       # fastest for intent/tool detection
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT + "\n" + form_status},
                *memory.get()
            ],
            tools=TOOLS,
            stream=False,
            options={
                "temperature": 0.1,   # deterministic tool selection
                "num_predict": 512,   # tools don't need long output
                "num_ctx":     2048
            }
        )
    except Exception as e:
        print(f"[AGENT] Ollama error: {e}")
        speak_fn("Sorry, I had a connection error")
        return ""

    msg = response["message"]

    # ── Tool calls detected ──
    if msg.get("tool_calls"):
        results = []
        for call in msg["tool_calls"]:
            name = call["function"]["name"]
            args = call["function"]["arguments"]
            if isinstance(args, str):
                try:
                    args = json.loads(args)
                except json.JSONDecodeError:
                    args = {}
            result = execute_tool(name, args, speak_fn)
            results.append(result)
        memory.add("assistant", str(results))
        return str(results)

    # ── No tool — stream natural response sentence by sentence ──
    try:
        stream = ollama.chat(
            model="phi3:mini",
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                *memory.get()
            ],
            stream=True,
            options={
                "temperature": 0.3,
                "num_predict": 256,   # short answers only
                "num_ctx":     2048
            }
        )
    except Exception as e:
        print(f"[AGENT] Stream error: {e}")
        return ""

    buffer     = ""
    full_reply = ""

    for chunk in stream:
        token      = chunk["message"]["content"]
        buffer    += token
        full_reply += token

        # Speak each complete sentence immediately
        sentences = re.split(r'(?<=[.!?])\s+', buffer)
        if len(sentences) > 1:
            to_speak = sentences[0].strip()
            buffer   = " ".join(sentences[1:])
            if to_speak:
                speak_fn(to_speak)

    # Speak leftover
    if buffer.strip():
        speak_fn(buffer.strip())

    memory.add("assistant", full_reply)
    return full_reply