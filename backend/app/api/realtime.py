import json
import asyncio
from datetime import datetime
from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from app.core.rule_engine import HealthRuleEngine
from app.api.dashboard import patient_profiles, ensure_patient_profile, apply_profile_patch
import requests

router = APIRouter()

# Ollama config (from wellness.py context)
OLLAMA_URL = "http://localhost:11434/api/generate"
OLLAMA_MODEL = "llama3.2:1b"

async def get_llm_insight(scores_data: dict):
    """
    🟡 LAYER 3 — AI / MODEL LAYER
    Calls the LLM for advanced intelligence/explanation.
    """
    v = scores_data["vitals"]
    s = scores_data["scores"]
    
    prompt = (
        f"Analyze these health vitals: HR {v['heart_rate']['value']} ({v['heart_rate']['status']}), "
        f"Sleep {v['sleep']['value']}h, Steps {v['steps']['value']}, Hydration {v['hydration']['value']}L. "
        f"Health Scores: Stress {s['stress']}, Energy {s['energy']}, Recovery {s['recovery']}. "
        "Give a 1-sentence supportive wellness insight."
    )
    
    payload = {
        "model": OLLAMA_MODEL,
        "prompt": prompt,
        "stream": False,
        "system": "You are a compassionate AI Wellness Coach and Mental Health Therapist. Your goal is to provide supportive, empathetic, and therapeutic insights based on health data. Talk like a caring therapist who understands the user's physical and emotional well-being. Be concise but warm."
    }
    
    try:
        # Run in thread pool since requests is blocking
        loop = asyncio.get_event_loop()
        response = await loop.run_in_executor(None, lambda: requests.post(OLLAMA_URL, json=payload, timeout=3))
        if response.status_code == 200:
            text = response.json().get("response", "").strip()
            if text:
                return text
    except Exception as e:
        print(f"LLM Error (Ollama probably offline): {e}")
    
    # Fallback therapeutic insights based on scores
    if s['stress'] > 70:
        return "I sense some tension in your vitals. Please take a moment for three deep breaths; your peace matters."
    if s['energy'] < 40:
        return "Your energy levels are low. It's okay to slow down and rest—you don't have to do it all today."
    if v['sleep']['value'] < 6:
        return "Lack of sleep can cloud our emotions. Try to prioritize a restful night tonight for your mental clarity."
    
    return "I'm keeping a gentle watch on your vitals. Everything is steady, and I'm here to support you."


class ConnectionManager:
    def __init__(self):
        self.active_connections: list[WebSocket] = []
        self.latest_vitals: dict = {
            "hr": 72,
            "sleep": 7.0,
            "steps": 0,
            "hydration": 1.5,
            "breathing_rate": 16,
            "hrv": 45,
            "bp": "120/80",
            "reminders": [],
            "user_id": "thaarani"
        }
        self.last_insight_at: float = 0.0
        self.last_insight_text: str = "I'm keeping a gentle watch on your vitals. Everything is steady, and I'm here to support you."

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)
        # Push initial cached baseline updates to the newly connected client
        await self.send_update_to(websocket, self.latest_vitals)

    def disconnect(self, websocket: WebSocket):
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)

    async def broadcast(self, message: dict):
        for connection in self.active_connections:
            try:
                await connection.send_json(message)
            except Exception as e:
                pass

    async def send_update_to(self, websocket: WebSocket, vitals: dict):
        results = HealthRuleEngine.get_comprehensive_scores(
            hr=vitals.get("hr", 72),
            sleep=vitals.get("sleep", 7.0),
            steps=vitals.get("steps", 0),
            hydration=vitals.get("hydration", 1.5),
            br=vitals.get("breathing_rate", 16),
            hrv=vitals.get("hrv", 45)
        )
        insight = await self.get_cached_insight(results)
        results["ai_insight"] = insight
        
        from app.api.voice import get_pending_voice_actions
        voice_actions = get_pending_voice_actions()
        if voice_actions:
            results["voice_actions"] = voice_actions
            
        try:
            await websocket.send_json(results)
        except Exception:
            pass

    async def get_cached_insight(self, results: dict):
        now = asyncio.get_event_loop().time()
        if now - self.last_insight_at < 8 and self.last_insight_text:
            return self.last_insight_text

        insight = await get_llm_insight(results)
        self.last_insight_at = now
        self.last_insight_text = insight
        return insight

    def apply_live_payload(self, payload: dict):
        for k in ["hr", "sleep", "steps", "hydration", "breathing_rate", "hrv", "bp", "calories"]:
            if k in payload and payload[k] is not None:
                self.latest_vitals[k] = payload[k]

        if payload.get("user_id"):
            self.latest_vitals["user_id"] = payload["user_id"].lower().strip()

        user_id = self.latest_vitals.get("user_id", "thaarani")
        ensure_patient_profile(user_id)
        stats = patient_profiles[user_id]["stats"]
        stats["hr"] = self.latest_vitals["hr"]
        stats["sleep_hours"] = self.latest_vitals["sleep"]
        stats["steps_today"] = self.latest_vitals["steps"]
        stats["bp"] = self.latest_vitals["bp"]
        stats["breathing_rate"] = self.latest_vitals["breathing_rate"]
        stats["hrv"] = self.latest_vitals["hrv"]
        stats["hydration"] = self.latest_vitals["hydration"]
        if self.latest_vitals.get("calories") is not None:
            stats["calories"] = self.latest_vitals["calories"]


manager = ConnectionManager()


@router.websocket("/ws/vitals")
async def vitals_websocket(websocket: WebSocket):
    await manager.connect(websocket)
    print("WebSocket connected")
    try:
        while True:
            # Receive data from client
            data = await websocket.receive_text()
            payload = json.loads(data)
            
            # Identify data source generator vs reader
            # 🔄 BIDIRECTIONAL: Both mobile and web can update reminders
            if "reminders" in payload and payload["reminders"]:
                manager.latest_vitals["reminders"] = payload["reminders"]

            # 🔄 BIDIRECTIONAL: Chat synchronization
            if "chat_message" in payload:
                # Store the latest chat to broadcast to all clients
                manager.latest_vitals["chat_message"] = payload["chat_message"]
                if payload.get("user_id"):
                    apply_profile_patch(payload["user_id"], {"append_chat": payload["chat_message"]})

            if "profile_patch" in payload and payload.get("user_id"):
                apply_profile_patch(payload["user_id"], payload["profile_patch"])
                manager.latest_vitals["profile_patch"] = payload["profile_patch"]

            if any(k in payload for k in ["hr", "sleep", "steps", "hydration", "breathing_rate", "hrv", "bp", "calories"]):
                manager.apply_live_payload(payload)
            
            # Recalculate rules on the global vitals baseline
            results = HealthRuleEngine.get_comprehensive_scores(
                hr=manager.latest_vitals.get("hr", 72),
                sleep=manager.latest_vitals.get("sleep", 7.0),
                steps=manager.latest_vitals.get("steps", 0),
                hydration=manager.latest_vitals.get("hydration", 1.5),
                br=manager.latest_vitals.get("breathing_rate", 16),
                hrv=manager.latest_vitals.get("hrv", 45)
            )
            
            # Fetch AI insights
            insight = await manager.get_cached_insight(results)
            results["ai_insight"] = insight

            # 🔄 FIX: Inject persisted reminders into every broadcast
            if manager.latest_vitals.get("reminders"):
                results["reminders"] = manager.latest_vitals["reminders"]

            # 🔄 FIX: Forward user_id so web dashboard can sync greeting name
            if manager.latest_vitals.get("user_id"):
                results["user_id"] = manager.latest_vitals["user_id"]

            # 🔄 BIDIRECTIONAL: Forward latest chat message to sync chat boxes
            if "chat_message" in manager.latest_vitals:
                results["chat_message"] = manager.latest_vitals["chat_message"]
                # Clear it so we don't keep rebroadcasting the same message if it hasn't changed
                del manager.latest_vitals["chat_message"]

            if "profile_patch" in manager.latest_vitals:
                results["profile_patch"] = manager.latest_vitals["profile_patch"]
                del manager.latest_vitals["profile_patch"]

            # 🔄 FIX: Forward additional clinical and routine keys so they sync across devices
            forward_keys = ["routine_result", "appointment", "checkup_result", "hrv_result", "skin_analysis", "profile_update", "source"]
            for k in forward_keys:
                if k in payload:
                    results[k] = payload[k]

            # Inject voice actions if any
            from app.api.voice import get_pending_voice_actions
            voice_actions = get_pending_voice_actions()
            if voice_actions:
                results["voice_actions"] = voice_actions

            # Broadcast the updated status to BOTH mobile and web dashboards!
            await manager.broadcast(results)
            
    except WebSocketDisconnect:
        manager.disconnect(websocket)
        print("WebSocket disconnected")
    except Exception as e:
        manager.disconnect(websocket)
        print(f"WebSocket Error: {e}")
