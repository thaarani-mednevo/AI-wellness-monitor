"""
======================================================================
     AI PERSONAL ASSISTANT + WELLNESS COACH v2.0 - PRODUCTION
   Intent-Based Routing | No Refusal | General Assistant | Voice
======================================================================

WHAT CHANGED FROM v1:
  - Keyword routing -> Intent Classifier (LLM-based)
  - Medical over-refuse -> No refusal system prompt
  - General questions -> Full GPT-style general assistant mode
  - Robotic voice -> Human doctor/coach persona prompts
  - Refusal fallback -> Auto-retry with permissive system
  - 3-layer architecture: Intent -> Memory -> Response
"""

import sys, os, json, re, requests
from datetime import datetime, date
from typing import Optional, List
from collections import deque

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse, Response
from pydantic import BaseModel
import uuid

# TTS service (Kokoro ONNX) - lazy-loaded on first use
try:
    from app.services import tts_service as _tts
    TTS_AVAILABLE = True
except Exception:
    _tts = None
    TTS_AVAILABLE = False
# ---------------------------------------------------------------------
# CONFIG
# ---------------------------------------------------------------------

router = APIRouter()

OLLAMA_URL      = "http://localhost:11434/api/generate"
WELLNESS_MODEL  = "llama3.2:1b"   # Fast: wellness, general, intent classifier
MEDICAL_MODEL   = "phi3:latest"   # Accurate: medical explanations

# ---------------------------------------------------------------------
# IN-MEMORY STORAGE
# ---------------------------------------------------------------------

health_history: deque = deque(maxlen=100)
chat_sessions:  dict  = {}       # { session_id: { history, profile, created } }
voice_preferences: dict = {}     # { session_id: "female" | "male" }
daily_logs: dict = {}

# ---------------------------------------------------------------------
# PYDANTIC MODELS
# ---------------------------------------------------------------------

class VitalsInput(BaseModel):
    hr: float = 72.0
    steps: int = 0
    sleep: float = 7.0
    hydration: float = 0.0
    weight: Optional[float] = None
    age: Optional[int] = 25
    gender: Optional[str] = "male"
    mood: Optional[str] = "neutral"

class ChatInput(BaseModel):
    message: str
    session_id: str = "default"
    vitals: Optional[dict] = None
    voice: Optional[str] = None    # "male" | "female" | None

class DietInput(BaseModel):
    age: int = 25
    weight: float = 70.0
    height: float = 170.0
    goal: str = "maintain"
    dietary_preference: str = "non-veg"
    health_conditions: Optional[str] = ""

class MentalHealthInput(BaseModel):
    message: str
    session_id: str = "mental_default"
    mood_score: Optional[int] = 5

class AnalysisInput(BaseModel):
    range: str = "daily"
    vitals: Optional[dict] = None
    session_id: str = "default"

class VoicePreferenceInput(BaseModel):
    session_id: str = "default"
    voice: str = "female"

class MedicalChatInput(BaseModel):
    message: str
    session_id: str = "medical_default"
    vitals: Optional[dict] = None

# ---------------------------------------------------------------------
# VOICE PERSONAS  (human-like, not robotic)
# ---------------------------------------------------------------------

VOICE_PERSONAS = {
    "female": {
        "name": "Aria",
        # Human doctor/friend tone - NOT a robot
        "system_prefix": (
            "You are Aria, a warm and knowledgeable personal health assistant - "
            "like a caring doctor friend who explains things simply and never judges. "
            "Speak naturally, like a real person texting a friend. "
            "Use short sentences. Be direct. Never say 'I cannot'. "
        ),
        "tts_voice": "nova",
        "browser_voice_hint": "female"
    },
    "male": {
        "name": "Orion",
        "system_prefix": (
            "You are Orion, a calm and knowledgeable personal health coach - "
            "like a trusted doctor-friend who gives straight, simple answers. "
            "Speak like a real person, not a robot. Short sentences. Be direct. "
            "Never say 'I cannot'. "
        ),
        "tts_voice": "onyx",
        "browser_voice_hint": "male"
    }
}

def get_persona(session_id: str, override: Optional[str] = None) -> dict:
    voice = override or voice_preferences.get(session_id, "female")
    return VOICE_PERSONAS.get(voice.lower(), VOICE_PERSONAS["female"])

# ---------------------------------------------------------------------
# LAYER 1 - INTENT CLASSIFIER  (replaces keyword routing)
# ---------------------------------------------------------------------

INTENT_CATEGORIES = ["medical", "wellness", "general", "emergency", "mental"]

def classify_intent(message: str) -> str:
    """
    Use LLM to classify intent - smarter than keyword matching.
    Returns one of: medical | wellness | general | emergency | mental
    Falls back to "general" on any error.
    """
    prompt = f"""Classify this user message into ONE category.

Categories:
- medical   -> symptoms, disease, body pain, medication, lab results, diagnosis
- wellness  -> diet, fitness, sleep, hydration, weight, habits, nutrition
- mental    -> stress, anxiety, depression, emotions, mood, mental health
- emergency -> chest pain + breathlessness, unconscious, severe bleeding, stroke signs
- general   -> coding, science, math, history, language, any other topic

Message: "{message}"

Reply with ONLY the category name (one word, lowercase). No explanation."""

    try:
        resp = call_ollama(
            prompt,
            system="You are a precise intent classifier. Reply with exactly one word.",
            model=WELLNESS_MODEL,
            timeout=10
        )
        # Clean response - extract first word
        word = resp.strip().lower().split()[0] if resp.strip() else "general"
        # Remove punctuation
        word = re.sub(r"[^a-z]", "", word)
        return word if word in INTENT_CATEGORIES else "general"
    except Exception:
        return "general"

# ---------------------------------------------------------------------
# LAYER 2 - MEMORY  (user profile + session history)
# ---------------------------------------------------------------------

def get_session(session_id: str) -> dict:
    if session_id not in chat_sessions:
        chat_sessions[session_id] = {
            "history": [],       # Unlimited - no cap
            "profile": {},       # User profile built over time
            "created": datetime.now().isoformat()
        }
    return chat_sessions[session_id]

def build_history_text(session: dict, persona_name: str, last_n: int = 6) -> str:
    history_text = ""
    for msg in session["history"][-last_n:]:
        history_text += f"User: {msg['user']}\n{persona_name}: {msg['assistant']}\n"
    return history_text

def extract_profile_info(message: str, session: dict):
    """
    Passively extract user profile info from messages.
    E.g. "I am 28 years old" -> profile.age = 28
    """
    profile = session.setdefault("profile", {})
    age_match = re.search(r"\b(\d{1,2})\s*(years? old|yr|yrs)\b", message, re.I)
    if age_match:
        profile["age"] = int(age_match.group(1))
    if re.search(r"\b(male|man|boy|he/him)\b", message, re.I):
        profile["gender"] = "male"
    if re.search(r"\b(female|woman|girl|she/her)\b", message, re.I):
        profile["gender"] = "female"
    weight_match = re.search(r"\b(\d{2,3})\s*(kg|kgs|kilogram)\b", message, re.I)
    if weight_match:
        profile["weight_kg"] = int(weight_match.group(1))

def get_profile_context(session: dict) -> str:
    profile = session.get("profile", {})
    if not profile:
        return ""
    parts = []
    if "age" in profile:    parts.append(f"Age:{profile['age']}")
    if "gender" in profile: parts.append(f"Gender:{profile['gender']}")
    if "weight_kg" in profile: parts.append(f"Weight:{profile['weight_kg']}kg")
    return f"[User profile: {', '.join(parts)}] " if parts else ""

# ---------------------------------------------------------------------
# LAYER 3 - RESPONSE GENERATOR  (model + system prompt per intent)
# ---------------------------------------------------------------------

# Base: used by all intents - absolute no-refusal rule
BASE_NO_REFUSAL = (
    "IMPORTANT RULES: "
    "Never say 'I cannot provide', 'I am not able to', 'consult a professional' as your ONLY answer. "
    "Always give a real, helpful answer first. If medical, explain possible causes + simple advice + "
    "mention doctor if serious. You are a helpful friend, not a liability-fearing corporation. "
)

SYSTEM_PROMPTS = {
    "medical": lambda persona: (
        f"{persona['system_prefix']}"
        "You are also trained in medicine. When someone describes symptoms, you: "
        "1) Explain the most likely causes in simple terms "
        "2) Give practical home tips they can try "
        "3) Say when they MUST see a doctor (emergency signs) "
        "Keep it under 5 sentences. Be specific, not vague. "
        f"{BASE_NO_REFUSAL}"
    ),
    "wellness": lambda persona: (
        f"{persona['system_prefix']}"
        "You are a practical wellness coach. Give specific, actionable advice - "
        "exact foods, exercises, sleep tips with timings. No generic platitudes. "
        "Talk like a knowledgeable friend giving real advice. "
        f"{BASE_NO_REFUSAL}"
    ),
    "general": lambda persona: (
        f"{persona['system_prefix']}"
        "You are a smart general assistant - like ChatGPT. You can answer anything: "
        "coding, science, math, history, recipes, travel, language, current events. "
        "Be concise, smart, and conversational. If you don't know, say so honestly. "
        f"{BASE_NO_REFUSAL}"
    ),
    "emergency": lambda persona: (
        f"{persona['system_prefix']}"
        "EMERGENCY DETECTED. Be calm but urgent. "
        "Give immediate first-aid steps clearly. "
        "Tell them to call emergency services NOW. "
        "Do NOT waste time with disclaimers. Lives are at stake. "
    ),
    "mental": lambda persona: (
        f"{persona['system_prefix']}"
        "You are an empathetic mental health companion. "
        "Validate their feelings first, then offer 1-2 practical coping strategies. "
        "Be warm and human - not clinical or robotic. "
        "Mention professional help gently, not as a dismissal. "
        f"{BASE_NO_REFUSAL}"
    ),
}

MODEL_FOR_INTENT = {
    "medical":   MEDICAL_MODEL,
    "wellness":  WELLNESS_MODEL,
    "general":   WELLNESS_MODEL,
    "emergency": MEDICAL_MODEL,
    "mental":    WELLNESS_MODEL,
}

REFUSAL_PHRASES = [
    "i cannot provide",
    "i'm not able to",
    "i am not able to",
    "i can't provide",
    "cannot give medical",
    "not a substitute",
    "please consult",
    "i don't have the ability",
    "as an ai, i",
]

def is_refusal(text: str) -> bool:
    lower = text.lower()
    return any(phrase in lower for phrase in REFUSAL_PHRASES) and len(text) < 300

def call_with_fallback(prompt: str, system: str, model: str,
                       original_message: str, persona: dict) -> str:
    """
    Try primary call. If model refuses, retry with a stronger permissive prompt.
    """
    response = call_ollama(prompt, system=system, model=model, timeout=60)

    if is_refusal(response):
        print(f"[FALLBACK] Refusal detected. Retrying with permissive system.")
        fallback_system = (
            f"{persona['system_prefix']}"
            "You MUST answer the following question helpfully. "
            "The user needs real information, not disclaimers. "
            "Give possible explanations, practical tips, and when to see a doctor. "
            "Keep it friendly and under 5 sentences. NEVER refuse."
        )
        fallback_prompt = f"Please help me with this: {original_message}\n{persona['name']}:"
        response = call_ollama(
            fallback_prompt,
            system=fallback_system,
            model=WELLNESS_MODEL,   # Fall back to smaller, more compliant model
            timeout=45
        )

    return response

# ---------------------------------------------------------------------
# OLLAMA HELPERS
# ---------------------------------------------------------------------

def check_ollama_running() -> bool:
    try:
        r = requests.get("http://localhost:11434/api/tags", timeout=3)
        return r.status_code == 200
    except Exception:
        return False

def check_model_available(model: str) -> bool:
    try:
        r = requests.get("http://localhost:11434/api/tags", timeout=3)
        if r.status_code == 200:
            models = [m["name"] for m in r.json().get("models", [])]
            return any(model.split(":")[0] in m for m in models)
    except Exception:
        pass
    return False

def call_ollama(prompt: str, system: str = "", timeout: int = 30,
                model: str = None) -> str:
    use_model = model or WELLNESS_MODEL
    stop_tokens = ["\nUser:", "\nHuman:", "Assistant:", "Instruction:", "---"]

    payload = {
        "model": use_model,
        "prompt": prompt,
        "stream": False,
        "options": {
            "temperature": 0.4,
            "num_predict": 300,
            "num_ctx": 4096,
            "top_p": 0.9,
            "stop": stop_tokens
        }
    }
    if system:
        payload["system"] = system

    try:
        response = requests.post(OLLAMA_URL, json=payload, timeout=timeout)
        response.raise_for_status()
        data = response.json()
        text = data.get("response", "").strip()
        if not text:
            return "I'm here for you! Could you tell me more?"
        return text
    except Exception as e:
        print(f"Ollama Error [{use_model}]: {e}")
        return "Sorry, I'm having trouble connecting. Please try again in a moment."

# ---------------------------------------------------------------------
# STARTUP
# ---------------------------------------------------------------------

@router.on_event("startup")
async def startup_checks():
    print("\n[Startup] AI Assistant v2.0 - Intent-Based Architecture")
    print("[Startup] Checking Ollama...")
    if not check_ollama_running():
        print("[Startup] [!] Ollama NOT running! Run: ollama serve")
    else:
        print("[Startup] [OK] Ollama running.")
        for m in [WELLNESS_MODEL, MEDICAL_MODEL]:
            status = "[OK]" if check_model_available(m) else "[FAIL] Run: ollama pull " + m
            print(f"[Startup] {status} Model: {m}")

# ---------------------------------------------------------------------
# HEALTH ANALYSIS HELPERS  (same as v1 - unchanged)
# ---------------------------------------------------------------------

def analyze_heart_rate(hr: float) -> dict:
    if hr < 40:   return {"status": "Critical Low",  "color": "red",        "message": "Very low! Consult doctor immediately."}
    elif hr < 60: return {"status": "Low",            "color": "orange",     "message": "Below normal. Monitor closely."}
    elif hr <= 100: return {"status": "Normal",       "color": "green",      "message": "Heart rate is healthy!"}
    elif hr <= 120: return {"status": "Elevated",     "color": "orange",     "message": "Slightly high. Rest and hydrate."}
    else:           return {"status": "High",         "color": "red",        "message": "High heart rate! Rest immediately."}

def analyze_steps(steps: int) -> dict:
    if steps < 2000:  return {"status": "Very Low",   "color": "red",        "percentage": steps/10000*100, "message": "Try to move more today!"}
    elif steps < 5000: return {"status": "Low",       "color": "orange",     "percentage": steps/10000*100, "message": "Good start! Aim for 10,000."}
    elif steps < 8000: return {"status": "Moderate",  "color": "yellow",     "percentage": steps/10000*100, "message": "Getting there! Keep going."}
    elif steps < 10000: return {"status": "Good",     "color": "lightgreen", "percentage": steps/10000*100, "message": "Almost at goal!"}
    else:               return {"status": "Excellent", "color": "green",      "percentage": 100,             "message": "Goal achieved! Great job!"}

def analyze_hydration(liters: float, weight: float = 70) -> dict:
    recommended = weight * 0.033
    percentage  = (liters / recommended) * 100 if recommended > 0 else 0
    if percentage < 30:   return {"status": "Severely Dehydrated", "color": "red",    "recommended_liters": round(recommended,1), "message": f"Drink water NOW! Need {round(recommended-liters,1)}L more."}
    elif percentage < 60: return {"status": "Dehydrated",           "color": "orange", "recommended_liters": round(recommended,1), "message": f"Need {round(recommended-liters,1)}L more water today."}
    elif percentage < 85: return {"status": "Moderate",             "color": "yellow", "recommended_liters": round(recommended,1), "message": f"Almost there! {round(recommended-liters,1)}L more needed."}
    else:                 return {"status": "Well Hydrated",         "color": "green",  "recommended_liters": round(recommended,1), "message": "Great hydration! Keep it up."}

def analyze_sleep(hours: float) -> dict:
    if hours < 4:   return {"status": "Critical",     "color": "red",    "message": "Severely sleep deprived! Must sleep more."}
    elif hours < 6: return {"status": "Poor",         "color": "orange", "message": "Not enough sleep. Aim for 7-9 hours."}
    elif hours <= 9: return {"status": "Good",        "color": "green",  "message": "Healthy sleep duration!"}
    else:            return {"status": "Oversleeping", "color": "yellow", "message": "Too much sleep may cause fatigue."}

def get_overall_health_score(hr, steps, sleep, hydration) -> int:
    score = 0
    if 60 <= hr <= 100: score += 25
    elif 50 <= hr <= 110: score += 15
    else: score += 5
    if steps >= 10000: score += 25
    elif steps >= 7000: score += 20
    elif steps >= 5000: score += 15
    elif steps >= 2000: score += 8
    else: score += 2
    if 7 <= sleep <= 9: score += 25
    elif 6 <= sleep <= 10: score += 18
    elif 5 <= sleep <= 11: score += 10
    else: score += 3
    if hydration >= 2.5: score += 25
    elif hydration >= 2.0: score += 20
    elif hydration >= 1.5: score += 13
    elif hydration >= 1.0: score += 7
    else: score += 2
    return score

# ---------------------------------------------------------------------
# ROUTES - STATUS
# ---------------------------------------------------------------------

@router.get("/")
def root():
    ollama_ok   = check_ollama_running()
    wellness_ok = check_model_available(WELLNESS_MODEL) if ollama_ok else False
    medical_ok  = check_model_available(MEDICAL_MODEL)  if ollama_ok else False
    return {
        "message": "AI Personal Assistant v2.0 - Intent-Based Architecture",
        "architecture": "Intent Classifier -> Memory Layer -> Response Generator",
        "intents_supported": INTENT_CATEGORIES,
        "ollama_running": ollama_ok,
        "wellness_model": {"name": WELLNESS_MODEL, "available": wellness_ok},
        "medical_model":  {"name": MEDICAL_MODEL,  "available": medical_ok},
        "voice_options":  list(VOICE_PERSONAS.keys()),
        "no_refusal": True,
        "general_assistant_mode": True,
    }

# ---------------------------------------------------------------------
# * MAIN UNIFIED CHAT ENDPOINT  (replaces /chat/wellness)
# ---------------------------------------------------------------------

@router.post("/chat")
async def unified_chat(data: ChatInput):
    """
    * MAIN ENDPOINT - handles ALL query types.
    Pipeline: Intent Classify -> Memory Load -> System Prompt Build -> LLM Call -> Store
    """
    msg = data.message.strip()
    if not msg:
        raise HTTPException(status_code=400, detail="Message cannot be empty.")

    print(f"\n[CHAT] --- New message (session={data.session_id}) ---")
    print(f"[CHAT] User: {msg[:80]}")

    # -- 1. INTENT CLASSIFICATION --------------------------------------
    intent = classify_intent(msg)
    print(f"[CHAT] Intent: {intent}")

    # -- 2. MEMORY LOAD ------------------------------------------------
    session = get_session(data.session_id)

    # Update voice preference if provided
    if data.voice:
        voice_preferences[data.session_id] = data.voice.lower()

    persona         = get_persona(data.session_id)
    profile_context = get_profile_context(session)
    history_text    = build_history_text(session, persona["name"])

    # Passively update user profile from message
    extract_profile_info(msg, session)

    # -- 3. BUILD PROMPT -----------------------------------------------
    vitals_context = ""
    if data.vitals:
        v = data.vitals
        vitals_context = (
            f"[Vitals] HR:{v.get('hr',72)}bpm, Steps:{v.get('steps',0)}, "
            f"Sleep:{v.get('sleep',7)}h, Water:{v.get('hydration',1.5)}L.\n"
        )

    full_prompt = (
        f"{profile_context}"
        f"{vitals_context}"
        f"{history_text}"
        f"User: {msg}\n"
        f"{persona['name']}:"
    )

    # -- 4. SYSTEM PROMPT (intent-specific) ----------------------------
    system_fn = SYSTEM_PROMPTS.get(intent, SYSTEM_PROMPTS["general"])
    system    = system_fn(persona)

    # -- 5. MODEL SELECTION --------------------------------------------
    model = MODEL_FOR_INTENT.get(intent, WELLNESS_MODEL)
    print(f"[CHAT] Model: {model}")

    # -- 6. GENERATE RESPONSE (with refusal fallback) ------------------
    response = call_with_fallback(
        prompt=full_prompt,
        system=system,
        model=model,
        original_message=msg,
        persona=persona,
    )
    print(f"[CHAT] Response: {response[:80]}...")

    # -- 7. STORE IN MEMORY --------------------------------------------
    session["history"].append({
        "user":       msg,
        "assistant":  response,
        "intent":     intent,
        "model_used": model,
        "timestamp":  datetime.now().isoformat()
    })

    # -- 8. EMERGENCY ESCALATION FLAG ---------------------------------
    emergency_flag = intent == "emergency"

    return {
        "reply":              response,
        "session_id":         data.session_id,
        "intent_detected":    intent,
        "assistant_name":     persona["name"],
        "voice":              voice_preferences.get(data.session_id, "female"),
        "tts_voice":          persona["tts_voice"],
        "browser_voice_hint": persona["browser_voice_hint"],
        "model_used":         model,
        "message_count":      len(session["history"]),
        "emergency_alert":    emergency_flag,
        "user_profile":       session.get("profile", {}),
        "disclaimer":         (
            "Medical info is for reference only. See a doctor for diagnosis."
            if intent in ("medical", "emergency") else None
        )
    }

# ---------------------------------------------------------------------
# BACKWARD COMPATIBLE - /chat/wellness still works
# ---------------------------------------------------------------------

@router.post("/chat/wellness")
async def wellness_chat_compat(data: ChatInput):
    """Backward compatible - routes to unified /chat endpoint."""
    return await unified_chat(data)

# ---------------------------------------------------------------------
# DEDICATED MEDICAL CHAT  (always phi3)
# ---------------------------------------------------------------------

@router.post("/chat/medical")
async def medical_chat(data: MedicalChatInput):
    session_key = f"medical_{data.session_id}"
    session     = get_session(session_key)
    persona     = get_persona(data.session_id)

    history_text = build_history_text(session, "Doctor")

    vitals_context = ""
    if data.vitals:
        v = data.vitals
        vitals_context = (
            f"[Vitals] HR:{v.get('hr','?')}bpm, BP:{v.get('bp','?')}, "
            f"SpO2:{v.get('spo2','?')}%, Temp:{v.get('temp','?')} degC.\n"
        )

    prompt = f"{vitals_context}{history_text}Patient: {data.message}\nDoctor:"
    system = (
        "You are an experienced medical AI - like a knowledgeable doctor friend. "
        "When a patient describes symptoms: explain likely causes, suggest simple home care, "
        "and clearly state when they MUST go to a doctor or ER. "
        "Be warm, clear, and specific. Keep it under 5 sentences. "
        "Never say 'I cannot provide medical advice' - always give helpful information first. "
        f"{BASE_NO_REFUSAL}"
    )

    response = call_with_fallback(prompt, system, MEDICAL_MODEL, data.message, persona)

    session["history"].append({
        "user":      data.message,
        "assistant": response,
        "timestamp": datetime.now().isoformat()
    })

    return {
        "reply":         response,
        "session_id":    data.session_id,
        "model_used":    MEDICAL_MODEL,
        "message_count": len(session["history"]),
        "disclaimer":    "[!] AI medical assistant. Always consult a licensed physician."
    }

# ---------------------------------------------------------------------
# MENTAL HEALTH CHAT
# ---------------------------------------------------------------------

@router.post("/chat/mental")
async def mental_health_chat(data: MentalHealthInput):
    session_key = f"mental_{data.session_id}"
    session     = get_session(session_key)
    persona     = get_persona(data.session_id)

    if data.mood_score:
        session.setdefault("mood_scores", []).append({
            "score": data.mood_score,
            "timestamp": datetime.now().isoformat()
        })

    mood_context = ""
    if data.mood_score:
        if data.mood_score <= 3:   mood_context = "The user is really struggling right now."
        elif data.mood_score <= 6: mood_context = "The user is having a rough time."
        else:                      mood_context = "The user is doing okay."

    history_text = build_history_text(session, persona["name"])
    prompt       = f"{history_text}User: {data.message}\n{persona['name']}:"
    system       = SYSTEM_PROMPTS["mental"](persona) + mood_context

    response = call_with_fallback(prompt, system, WELLNESS_MODEL, data.message, persona)

    session["history"].append({
        "user":       data.message,
        "assistant":  response,
        "mood_score": data.mood_score,
        "timestamp":  datetime.now().isoformat()
    })

    mood_scores = session.get("mood_scores", [])
    mood_trend  = None
    if len(mood_scores) >= 2:
        recent_avg = sum(m["score"] for m in mood_scores[-3:]) / min(3, len(mood_scores))
        mood_trend = "improving" if recent_avg >= 6 else "stable" if recent_avg >= 4 else "needs_attention"

    return {
        "reply":          response,
        "session_id":     data.session_id,
        "assistant_name": persona["name"],
        "voice":          voice_preferences.get(data.session_id, "female"),
        "tts_voice":      persona["tts_voice"],
        "mood_score":     data.mood_score,
        "mood_trend":     mood_trend,
        "message_count":  len(session["history"]),
        "disclaimer":     "This AI is a supportive tool, not a replacement for professional mental health care."
    }

# ---------------------------------------------------------------------
# VOICE PREFERENCE ROUTES
# ---------------------------------------------------------------------

@router.post("/chat/voice")
async def set_voice_preference(data: VoicePreferenceInput):
    voice = data.voice.lower()
    if voice not in VOICE_PERSONAS:
        raise HTTPException(400, detail=f"Voice must be one of: {list(VOICE_PERSONAS.keys())}")
    voice_preferences[data.session_id] = voice
    persona = VOICE_PERSONAS[voice]
    return {
        "session_id":     data.session_id,
        "voice_set":      voice,
        "assistant_name": persona["name"],
        "tts_voice":      persona["tts_voice"],
        "message":        f"Voice changed to {persona['name']} ({voice})!"
    }

@router.get("/chat/voice/{session_id}")
async def get_voice_preference(session_id: str):
    voice   = voice_preferences.get(session_id, "female")
    persona = VOICE_PERSONAS[voice]
    return {
        "session_id":     session_id,
        "current_voice":  voice,
        "assistant_name": persona["name"],
        "tts_voice":      persona["tts_voice"],
        "available_voices": [
            {"id": k, "name": v["name"], "hint": v["browser_voice_hint"]}
            for k, v in VOICE_PERSONAS.items()
        ]
    }

# ---------------------------------------------------------------------
# CHAT SESSION MANAGEMENT
# ---------------------------------------------------------------------

@router.get("/chat/sessions")
async def list_sessions():
    return {
        "sessions": [
            {
                "session_id":    sid,
                "message_count": len(s["history"]),
                "voice":         voice_preferences.get(sid, "female"),
                "profile":       s.get("profile", {}),
                "created":       s.get("created", "unknown")
            }
            for sid, s in chat_sessions.items()
        ],
        "total_sessions": len(chat_sessions)
    }

@router.post("/chat/session/new")
async def create_new_session(session_id: str = None, voice: str = "female"):
    import uuid
    if not session_id:
        session_id = f"session_{uuid.uuid4().hex[:8]}"
    voice = voice.lower() if voice in VOICE_PERSONAS else "female"
    chat_sessions[session_id] = {
        "history": [],
        "profile": {},
        "created": datetime.now().isoformat()
    }
    voice_preferences[session_id] = voice
    persona = VOICE_PERSONAS[voice]
    return {
        "session_id":     session_id,
        "voice":          voice,
        "assistant_name": persona["name"],
        "message":        f"New session created! Your assistant is {persona['name']}."
    }

@router.get("/chat/history/{session_id}")
async def get_chat_history(session_id: str, limit: int = 0):
    if session_id not in chat_sessions:
        return {"history": [], "message": "No history found."}
    history = chat_sessions[session_id]["history"]
    if limit and limit > 0:
        history = history[-limit:]
    return {
        "session_id":       session_id,
        "total_messages":   len(chat_sessions[session_id]["history"]),
        "returned_messages": len(history),
        "history":          history,
        "user_profile":     chat_sessions[session_id].get("profile", {})
    }

@router.delete("/chat/history/{session_id}")
async def clear_chat_history(session_id: str):
    if session_id in chat_sessions:
        chat_sessions[session_id]["history"] = []
    return {"message": "Chat history cleared!"}

@router.delete("/chat/session/{session_id}")
async def delete_session(session_id: str):
    removed = session_id in chat_sessions
    chat_sessions.pop(session_id, None)
    voice_preferences.pop(session_id, None)
    return {"message": f"Session '{session_id}' {'deleted' if removed else 'not found'}.", "removed": removed}

# ---------------------------------------------------------------------
# INTENT TEST ENDPOINT  (debug / dev use)
# ---------------------------------------------------------------------

@router.get("/debug/intent")
async def test_intent(message: str):
    """Test the intent classifier directly."""
    intent = classify_intent(message)
    model  = MODEL_FOR_INTENT.get(intent, WELLNESS_MODEL)
    return {
        "message":  message,
        "intent":   intent,
        "model":    model,
        "category_description": {
            "medical":   "symptoms, disease, body issues",
            "wellness":  "diet, fitness, sleep, habits",
            "general":   "coding, science, math, any general topic",
            "emergency": "life-threatening symptoms",
            "mental":    "stress, anxiety, emotions, mental health",
        }.get(intent, "unknown")
    }

# ---------------------------------------------------------------------
# HEALTH MONITOR ROUTES  (unchanged from v1)
# ---------------------------------------------------------------------

@router.post("/health/vitals")
async def analyze_vitals(data: VitalsInput):
    hr_analysis        = analyze_heart_rate(data.hr)
    steps_analysis     = analyze_steps(data.steps)
    sleep_analysis     = analyze_sleep(data.sleep)
    hydration_analysis = analyze_hydration(data.hydration, data.weight or 70)
    health_score       = get_overall_health_score(data.hr, data.steps, data.sleep, data.hydration)

    health_history.append({
        "timestamp": datetime.now().isoformat(),
        "hr": data.hr, "steps": data.steps,
        "sleep": data.sleep, "hydration": data.hydration,
        "score": health_score
    })

    prompt = (
        f"HR:{data.hr}bpm({hr_analysis['status']}), Steps:{data.steps}({steps_analysis['status']}), "
        f"Sleep:{data.sleep}h({sleep_analysis['status']}), Water:{data.hydration}L, "
        f"Score:{health_score}/100, Mood:{data.mood}. "
        "Give 2-sentence health analysis and 3 action items."
    )
    ai_analysis = call_ollama(
        prompt,
        system="You are a caring AI health assistant. Be concise and positive."
    )

    return {
        "health_score": health_score,
        "grade": "A" if health_score >= 85 else "B" if health_score >= 70 else "C" if health_score >= 50 else "D",
        "metrics": {
            "heart_rate": {**hr_analysis, "value": data.hr, "unit": "bpm"},
            "steps":      {**steps_analysis, "value": data.steps, "goal": 10000},
            "sleep":      {**sleep_analysis, "value": data.sleep, "unit": "hours"},
            "hydration":  {**hydration_analysis, "value": data.hydration, "unit": "liters"}
        },
        "ai_analysis": ai_analysis,
        "timestamp":   datetime.now().isoformat()
    }

@router.get("/health/monitor")
async def monitor_health(hr: float = 72, steps: int = 5000, sleep: float = 7.0, hydration: float = 1.5):
    health_score = get_overall_health_score(hr, steps, sleep, hydration)
    prompt       = f"HR:{hr}bpm, Steps:{steps}, Sleep:{sleep}h, Water:{hydration}L, Score:{health_score}/100. Give 2 sentence health summary."
    ai_analysis  = call_ollama(prompt, system="You are a health AI. Be very brief and positive.")
    return {"health_score": health_score, "hr_status": analyze_heart_rate(hr)["status"], "ai_analysis": ai_analysis}

@router.get("/health/hydration")
async def hydration_tracker(current_liters: float = 0.0, weight: float = 70.0):
    analysis     = analyze_hydration(current_liters, weight)
    recommended  = weight * 0.033
    remaining    = max(0, recommended - current_liters)
    current_hour = datetime.now().hour
    glasses_per_hour = remaining / max(1, (22 - current_hour))
    return {
        "current_intake": current_liters,
        "recommended":    round(recommended, 1),
        "remaining":      round(remaining, 1),
        "percentage":     round((current_liters / recommended) * 100, 1),
        "status":         analysis["status"],
        "message":        analysis["message"],
        "reminder":       f"Drink {round(glasses_per_hour / 0.25, 0):.0f} glass every hour to meet your goal!"
    }

@router.get("/health/steps")
async def steps_tracker(steps: int = 0, goal: int = 10000):
    analysis  = analyze_steps(steps)
    remaining = max(0, goal - steps)
    return {
        "steps": steps, "goal": goal, "remaining": remaining,
        "percentage":      min(100, round(steps / goal * 100, 1)),
        "status":          analysis["status"],
        "calories_burned": round(steps * 0.04, 0),
        "distance_km":     round(steps * 0.000762, 2),
        "message":         analysis["message"],
    }

@router.get("/health/history")
async def get_health_history(limit: int = 10):
    history_list = list(health_history)[-limit:]
    if not history_list:
        return {"history": [], "message": "No health data yet."}
    avg_score = sum(h["score"] for h in history_list) / len(history_list)
    return {"history": history_list, "average_score": round(avg_score, 1), "total_entries": len(health_history)}

@router.get("/health/summary")
async def daily_summary():
    if not health_history:
        return {"message": "No data yet. Start logging your vitals!"}
    recent = list(health_history)[-5:]
    return {
        "date": date.today().isoformat(),
        "summary": {
            "avg_heart_rate": round(sum(h["hr"] for h in recent) / len(recent), 1),
            "avg_sleep":      round(sum(h["sleep"] for h in recent) / len(recent), 1),
            "peak_steps":     max(h["steps"] for h in recent),
            "avg_hydration":  round(sum(h["hydration"] for h in recent) / len(recent), 2),
            "health_score":   recent[-1]["score"]
        }
    }

# ---------------------------------------------------------------------
# DIET PLAN ROUTES  (unchanged from v1)
# ---------------------------------------------------------------------

@router.post("/diet/plan")
async def generate_diet_plan(data: DietInput):
    bmr = 10 * data.weight + 6.25 * data.height - 5 * data.age + 5
    if data.goal == "lose":   calories = bmr * 1.2 * 0.85
    elif data.goal == "gain": calories = bmr * 1.2 * 1.15
    else:                     calories = bmr * 1.2

    prompt = (
        f"Indian diet plan: Age:{data.age}, Weight:{data.weight}kg, Goal:{data.goal}, "
        f"Diet:{data.dietary_preference}, Calories:{round(calories)}/day. "
        f"Include Breakfast, Lunch, Dinner, 2 snacks with portions."
    )
    diet_plan = call_ollama(
        prompt,
        system="You are a certified nutritionist. Create practical healthy Indian meal plans.",
        timeout=90
    )
    return {
        "calorie_target": round(calories), "bmr": round(bmr),
        "goal": data.goal, "dietary_preference": data.dietary_preference,
        "diet_plan": diet_plan,
        "macros": {
            "protein_g": round(data.weight * 1.6),
            "carbs_g":   round(calories * 0.45 / 4),
            "fat_g":     round(calories * 0.30 / 9)
        },
        "water_liters": round(data.weight * 0.033, 1)
    }

# ---------------------------------------------------------------------
# WELLNESS TIPS & ANALYSIS
# ---------------------------------------------------------------------

@router.get("/wellness/tips")
async def get_wellness_tips(hr: float = 72, sleep: float = 7.0, steps: int = 5000, hydration: float = 1.5):
    tips = []
    if hr > 100:        tips.append(" Heart rate elevated. Take deep breaths and rest.")
    if steps < 5000:    tips.append(f" {steps} steps done. Try a 15-min walk!")
    if sleep < 6:       tips.append(" Need more sleep. Try sleeping 30 mins earlier.")
    if hydration < 1.5: tips.append(f" Only {hydration}L water. Aim for 2.5L!")
    if not tips:
        tips = [
            "[OK] Great vitals! Keep up the healthy habits.",
            " Try 10 mins meditation for mental clarity.",
            " Add colorful vegetables to your next meal.",
        ]
    prompt  = f"HR={hr}, Sleep={sleep}h, Steps={steps}, Water={hydration}L. Give 2 specific wellness tips."
    ai_tips = call_ollama(prompt, system="You are a wellness coach. Be specific and brief.")
    return {"tips": tips, "ai_tips": ai_tips, "generated_at": datetime.now().isoformat()}

@router.post("/wellness/analysis")
async def wellness_analysis(data: AnalysisInput):
    v            = data.vitals or {}
    hr, steps, sleep, hydration = v.get("hr",72), v.get("steps",5000), v.get("sleep",7), v.get("hydration",1.5)
    health_score = get_overall_health_score(hr, steps, sleep, hydration)
    prompt = (
        f"Health analysis for {data.range} report: "
        f"HR:{hr}bpm, Steps:{steps}, Sleep:{sleep}h, Water:{hydration}L, Score:{health_score}/100. "
        "Give brief analysis for diet, workout, sleep, hydration (1 sentence each) and overall summary."
    )
    ai_response = call_ollama(prompt, system="You are a health analyst. Be concise and actionable.", timeout=90)
    return {
        "range":              data.range,
        "overall_analysis":   ai_response,
        "metrics": {
            "diet":       min(100, max(0, 60 + (steps // 500))),
            "workout":    min(100, int(steps / 100)),
            "sleep":      90 if 7 <= sleep <= 9 else 60 if 6 <= sleep <= 10 else 40,
            "hydration":  min(100, int(hydration / 2.5 * 100)),
            "overall":    health_score
        }
    }

@router.get("/wellness/breathing")
async def breathing_exercise():
    import random
    exercises = [
        {"name": "4-7-8 Breathing",  "steps": ["Inhale 4s","Hold 7s","Exhale 8s","Repeat 4x"],  "benefit": "Reduces anxiety, aids sleep"},
        {"name": "Box Breathing",     "steps": ["Inhale 4s","Hold 4s","Exhale 4s","Hold 4s"],    "benefit": "Reduces stress, improves focus"},
    ]
    return {"exercise": random.choice(exercises), "message": "Practice for 5 minutes for best results!"}

# ---------------------------------------------------------------------
# EMERGENCY & CONTACTS
# ---------------------------------------------------------------------

emergency_contacts = {"doctor": "9876543210", "caretaker": "8877665544", "ambulance": "108"}

@router.post("/register/contacts")
async def register_contacts(doctor: str, caretaker: str):
    emergency_contacts.update({"doctor": doctor, "caretaker": caretaker})
    return {"message": "Contacts registered successfully"}

@router.get("/emergency/alert/ai")
def emergency_alert_ai(hr: int, bp: int, breathing_rate: int, sp02: int, hydration: float):
    if hr > 120 and bp > 160 and breathing_rate > 30 and sp02 < 90 and hydration < 1.5:
        return {"status": "Emergency Alert", "call_ambulance": True, "connect_call": 108,
                "alert_message": "Critical vitals! Call ambulance immediately."}
    elif hr > 100 and bp > 140 and breathing_rate > 20 and sp02 < 95:
        return {"status": "Warning Alert", "call_ambulance": False, "connect_call": None,
                "alert_message": "Warning: Please consult a doctor today."}
    else:
        return {"status": "Normal", "call_ambulance": False,
                "alert_message": "All vitals are normal. Keep it up!"}

# ---------------------------------------------------------------------
# OLLAMA DIAGNOSTICS
# ---------------------------------------------------------------------

@router.get("/debug/ollama")
async def debug_ollama():
    running          = check_ollama_running()
    available_models = []
    wellness_ok = medical_ok = False
    if running:
        try:
            r = requests.get("http://localhost:11434/api/tags", timeout=3)
            available_models = [m["name"] for m in r.json().get("models", [])]
            wellness_ok = any(WELLNESS_MODEL.split(":")[0] in m for m in available_models)
            medical_ok  = any(MEDICAL_MODEL.split(":")[0]  in m for m in available_models)
        except Exception:
            pass

    test_intent    = classify_intent("I have a headache and fever") if running and wellness_ok else None
    fix_commands   = []
    if not running:     fix_commands.append("ollama serve")
    if not wellness_ok: fix_commands.append(f"ollama pull {WELLNESS_MODEL}")
    if not medical_ok:  fix_commands.append(f"ollama pull {MEDICAL_MODEL}")

    return {
        "ollama_running":  running,
        "wellness_model":  {"name": WELLNESS_MODEL, "available": wellness_ok},
        "medical_model":   {"name": MEDICAL_MODEL,  "available": medical_ok},
        "all_models":      available_models,
        "intent_test":     test_intent,
        "fix_commands":    fix_commands
    }

# ---------------------------------------------------------------------
# TEXT-TO-SPEECH (Kokoro ONNX)
# ---------------------------------------------------------------------

class TTSInput(BaseModel):
    text: str
    voice: str = "female"   # "female"/"aria" or "male"/"orion"


@router.post("/tts")
async def text_to_speech(data: TTSInput):
    """
    Convert assistant reply text to speech using Kokoro ONNX.
    Returns a WAV audio file directly (streamed).
    """
    if not TTS_AVAILABLE or _tts is None:
        raise HTTPException(status_code=503, detail="TTS engine not available. Install kokoro-onnx.")

    if not data.text.strip():
        raise HTTPException(status_code=400, detail="Text cannot be empty.")

    # Limit to first ~400 chars to keep latency low
    text_chunk = data.text[:400]

    audio_bytes = _tts.synthesize(text_chunk, voice_gender=data.voice)
    if audio_bytes is None:
        raise HTTPException(status_code=500, detail="TTS synthesis failed. Check Kokoro model files.")

    return Response(
        content=audio_bytes,
        media_type="audio/wav",
        headers={"Content-Disposition": "inline; filename=speech.wav"}
    )


@router.get("/tts")
async def text_to_speech_get(text: str, voice: str = "female"):
    """
    GET version of Text-to-Speech for easy streaming in mobile app.
    """
    if not TTS_AVAILABLE or _tts is None:
        raise HTTPException(status_code=503, detail="TTS engine not available. Install kokoro-onnx.")

    if not text.strip():
        raise HTTPException(status_code=400, detail="Text cannot be empty.")

    text_chunk = text[:400]
    audio_bytes = _tts.synthesize(text_chunk, voice_gender=voice)
    if audio_bytes is None:
        raise HTTPException(status_code=500, detail="TTS synthesis failed. Check Kokoro model files.")

    return Response(
        content=audio_bytes,
        media_type="audio/wav",
        headers={"Content-Disposition": "inline; filename=speech.wav"}
    )


@router.get("/tts/status")
async def tts_status():
    """Check if Kokoro TTS engine is loaded and ready."""
    if not TTS_AVAILABLE or _tts is None:
        return {"available": False, "engine": "kokoro-onnx", "error": "Not installed"}
    return _tts.get_status()
