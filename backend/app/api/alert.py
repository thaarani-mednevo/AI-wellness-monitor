from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from pydantic import BaseModel
from typing import Dict, List
from datetime import datetime
import asyncio
import random
# pyrefly: ignore [missing-import]
from apscheduler.schedulers.background import BackgroundScheduler

# =========================
# ROUTER INIT
# =========================
router = APIRouter(prefix="/alerts", tags=["Emergency Alerts"])

# =========================
# IN-MEMORY STORAGE
# =========================
patient_data: Dict[str, dict] = {}
bad_reading_count: Dict[str, int] = {}

# =========================
# REQUEST MODEL
# =========================
class Vitals(BaseModel):
    user_id: str
    hr: int
    spo2: int
    bp_sys: int
    bp_dia: int
    temp: float
    rr: int
    glucose: int
    sleep_hours: float = 8.0
    steps: int = 5000
    hydration_liters: float = 2.0


# =========================
# 1. RISK ANALYSIS ENGINE
# =========================
def analyze_vitals(v):
    score = 0

    if v["hr"] > 120 or v["hr"] < 50:
        score += 20

    if v["spo2"] < 92:
        score += 30

    if v["bp_sys"] > 160:
        score += 25

    if v["temp"] > 38:
        score += 15

    if v["rr"] > 25:
        score += 10

    if v["glucose"] > 200:
        score += 20

    # LIFESTYLE FACTORS
    if v.get("sleep_hours", 8) < 5:
        score += 15
    
    if v.get("steps", 5000) < 2000:
        score += 10
        
    if v.get("hydration_liters", 2) < 1.0:
        score += 5

    return min(score, 100)


# =========================
# 2. DOCTOR RECOMMENDATION
# =========================
def recommend_doctor(score, v):
    if score > 70:
        if v["spo2"] < 92:
            return "Pulmonologist"
        return "Cardiologist"

    if score > 40:
        return "General Physician"

    return "No specialist needed"


# =========================
# 3. EMERGENCY HANDLER
# =========================
def handle_emergency(user_id, score):
    if user_id not in bad_reading_count:
        bad_reading_count[user_id] = 0

    if score > 70:
        bad_reading_count[user_id] += 1
    else:
        bad_reading_count[user_id] = 0

    # 3 consecutive bad readings
    if bad_reading_count[user_id] >= 3:
        send_sms(user_id)
        make_voice_call(user_id)

        return {
            "emergency": True,
            "action": "CALL_TRIGGERED"
        }

    return {"emergency": False}


# =========================
# 4. SMS (TWILIO STUB)
# =========================
def send_sms(user_id):
    print(f"[SMS] Emergency alert sent to family & hospital for {user_id}")


# =========================
# 5. VOICE CALL (TWILIO STUB)
# =========================
def make_voice_call(user_id):
    print(f"[CALL] Voice call triggered for {user_id}")


# =========================
# 6. DAILY REPORT (AI STUB)
# =========================
def generate_daily_report(user_id, v, score):
    return {
        "user_id": user_id,
        "summary": f"Patient shows risk score {score}. Monitor vitals closely.",
        "recommendation": recommend_doctor(score, v),
        "timestamp": str(datetime.now())
    }


# =========================
# 7. VITALS INGESTION API
# =========================
@router.post("/vitals")
async def receive_vitals(v: Vitals):
    print(f"[API] Received vitals for {v.user_id}: {v}")
    v = v.dict()
    user_id = v["user_id"]

    score = analyze_vitals(v)
    doctor = recommend_doctor(score, v)
    emergency = handle_emergency(user_id, score)

    patient_data[user_id] = {
        "vitals": v,
        "risk_score": score,
        "doctor": doctor,
        "last_updated": str(datetime.now()),
        "emergency": emergency
    }

    return patient_data[user_id]


# =========================
# 8. WEBSOCKET REALTIME STREAM
# =========================
@router.websocket("/ws/vitals/{user_id}")
async def websocket_vitals(ws: WebSocket, user_id: str):
    await ws.accept()

    while True:

        if user_id in patient_data:
            await ws.send_json(patient_data[user_id])
        else:
            await ws.send_json({"status": "no data"})

        await asyncio.sleep(2)


# =========================
# 9. DAILY REPORT JOB
# =========================
def run_daily_reports():
    print("=== DAILY REPORTS ===")

    for user_id, data in patient_data.items():
        report = generate_daily_report(
            user_id,
            data["vitals"],
            data["risk_score"]
        )

        print(report)


# =========================
# 10. MONITORING CYCLE (EVERY 30 SEC)
# =========================
def run_monitoring_cycle():
    print("Monitoring cycle running...")

    # simulate passive checks
    for user_id, data in patient_data.items():

        score = data["risk_score"]

        if score > 60:
            print(f"[ALERT] High risk patient: {user_id}")


# =========================
# 11. SCHEDULER SETUP
# =========================
scheduler = BackgroundScheduler()

scheduler.add_job(run_monitoring_cycle, "interval", seconds=30)

scheduler.add_job(run_daily_reports, "cron", hour=7, minute=0)

scheduler.start()


# =========================
# 12. ROOT
# =========================
@router.get("/")
def home():
    return {
        "status": "AI Health Monitoring System Running",
        "features": [
            "Realtime Vitals",
            "Risk Scoring",
            "Emergency Detection",
            "Doctor Recommendation",
            "SMS + Call Alerts",
            "Daily Reports",
            "WebSocket Streaming"
        ]
    }