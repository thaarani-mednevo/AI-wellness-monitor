"""
Google Health Connect Sync Router
===================================
Receives data pushed from the React Native mobile app after it reads
from the Android Health Connect API.

Endpoints:
  POST /health-connect/sync         — Daily vitals (steps, sleep, HR, calories)
  POST /health-connect/medications  — Daily medication adherence log
  GET  /health-connect/summary      — Today's summary for a user
  GET  /health-connect/history      — Last 30 days of sync records
"""

from fastapi import APIRouter
from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime, date

router = APIRouter(prefix="/health-connect", tags=["Health Connect"])

# ── In-memory store (same pattern as dashboard.py) ───────────────────────────
# Structure: { user_id: { "syncs": [...], "medications": [...], "latest": {...} } }
health_connect_store: dict = {}


# ══════════════════════════════════════════════════════════════════════════════
# MODELS
# ══════════════════════════════════════════════════════════════════════════════

class HealthConnectSyncPayload(BaseModel):
    user_id:      str
    steps_today:  int       = 0
    sleep_hours:  float     = 0.0
    heart_rate:   Optional[int]   = None
    calories:     int       = 0
    synced_at:    Optional[str]   = None   # ISO timestamp from phone


class MedicationEntry(BaseModel):
    name:  str
    time:  str
    taken: bool


class MedicationLogPayload(BaseModel):
    user_id:     str
    date:        str                   # e.g. "Mon May 19 2025"
    medications: List[MedicationEntry]
    taken_count: int = 0
    total_count: int = 0


# ══════════════════════════════════════════════════════════════════════════════
# HELPERS
# ══════════════════════════════════════════════════════════════════════════════

def _ensure_user(user_id: str):
    if user_id not in health_connect_store:
        health_connect_store[user_id] = {
            "latest":      {},
            "syncs":       [],    # list of daily sync records
            "medications": {}     # dict keyed by date string
        }


async def _update_dashboard_profile(user_id: str, steps: int, sleep: float, hr: Optional[int]):
    """
    Mirror the Health Connect data into dashboard.patient_profiles so the
    rule engine and web dashboard both see the fresh values immediately.
    """
    try:
        from app.api.dashboard import apply_profile_patch, ensure_patient_profile
        ensure_patient_profile(user_id)
        stats = {}
        if steps > 0:
            stats["steps_today"] = steps
        if sleep > 0:
            stats["sleep_hours"] = round(sleep, 1)
        if hr is not None:
            stats["hr"] = hr
        if stats:
            patch = {"stats": stats}
            apply_profile_patch(user_id, patch)

            # Broadcast to WebSocket to instantly sync web dashboard
            try:
                from app.api.realtime import manager
                await manager.broadcast({"user_id": user_id, "profile_patch": patch})
            except Exception as e:
                print(f"[Health Connect Sync] WebSocket sync failed: {e}")
    except Exception as e:
        print(f"[HC] Could not mirror to dashboard profile: {e}")


# ══════════════════════════════════════════════════════════════════════════════
# ENDPOINTS
# ══════════════════════════════════════════════════════════════════════════════

@router.post("/sync")
async def receive_health_connect_sync(payload: HealthConnectSyncPayload):
    """
    📱 → 🖥️  Mobile pushes Health Connect data every 30 minutes.

    Stores:
    - Today's step count (absolute total from Health Connect)
    - Last night's sleep duration in hours
    - Most recent heart rate BPM (if available from HC)
    - Active calories burned today

    Also mirrors values into dashboard patient_profiles for live dashboard.
    """
    uid = payload.user_id.lower().strip()
    _ensure_user(uid)

    now_str = payload.synced_at or datetime.utcnow().isoformat()
    today   = date.today().isoformat()

    record = {
        "date":        today,
        "synced_at":   now_str,
        "steps_today": payload.steps_today,
        "sleep_hours": round(payload.sleep_hours, 1),
        "heart_rate":  payload.heart_rate,
        "calories":    payload.calories,
    }

    # Keep latest
    health_connect_store[uid]["latest"] = record

    # Append to history (cap at 90 entries)
    syncs = health_connect_store[uid]["syncs"]
    syncs.append(record)
    if len(syncs) > 90:
        health_connect_store[uid]["syncs"] = syncs[-90:]

    # Mirror to dashboard profile for immediate visibility
    await _update_dashboard_profile(uid, payload.steps_today, payload.sleep_hours, payload.heart_rate)

    print(
        f"[HC] Sync received for '{uid}' — "
        f"Steps: {payload.steps_today}, Sleep: {payload.sleep_hours}h, "
        f"HR: {payload.heart_rate}, Calories: {payload.calories}"
    )

    return {
        "status":    "synced",
        "user_id":   uid,
        "stored":    record,
        "message":   "Health Connect data persisted successfully."
    }


@router.post("/medications")
async def log_medications(payload: MedicationLogPayload):
    """
    📱 → 🖥️  Mobile pushes medication adherence after each toggle.

    Stores the full medication list for today with taken/not-taken status.
    Overwrites the entry for the same date (idempotent).
    """
    uid = payload.user_id.lower().strip()
    _ensure_user(uid)

    entry = {
        "date":        payload.date,
        "logged_at":   datetime.utcnow().isoformat(),
        "medications": [m.dict() for m in payload.medications],
        "taken_count": payload.taken_count,
        "total_count": payload.total_count,
        "adherence_pct": round(
            (payload.taken_count / payload.total_count * 100) if payload.total_count > 0 else 0
        ),
    }

    health_connect_store[uid]["medications"][payload.date] = entry
    health_connect_store[uid]["latest"]["medications"] = entry["logged_at"]

    try:
        from app.api.dashboard import apply_profile_patch
        patch = {"reminders": entry["medications"]}
        apply_profile_patch(uid, patch)
        
        # Broadcast to WebSocket to instantly sync web dashboard
        try:
            from app.api.realtime import manager
            manager.latest_vitals["reminders"] = patch["reminders"]
            await manager.broadcast({"user_id": uid, "reminders": patch["reminders"], "profile_patch": patch})
        except Exception as e:
            print(f"[Health Connect Medications] WebSocket sync failed: {e}")

    except Exception as e:
        print(f"[HC] Could not mirror medications to dashboard profile: {e}")

    print(
        f"[HC] Medication log for '{uid}' on {payload.date} — "
        f"{payload.taken_count}/{payload.total_count} taken"
    )

    return {
        "status":  "logged",
        "user_id": uid,
        "entry":   entry,
    }


@router.get("/summary")
async def get_today_summary(user_id: str):
    """
    Returns today's Health Connect sync + medication adherence for the given user.
    """
    uid = user_id.lower().strip()
    _ensure_user(uid)

    store   = health_connect_store[uid]
    today   = date.today().isoformat()
    today_d = date.today().strftime("%a %b %d %Y")  # matches JS Date().toDateString()

    latest = store["latest"]
    meds_today = store["medications"].get(today_d) or store["medications"].get(today, {})

    return {
        "user_id":  uid,
        "date":     today,
        "vitals": {
            "steps_today": latest.get("steps_today", 0),
            "sleep_hours": latest.get("sleep_hours", 0.0),
            "heart_rate":  latest.get("heart_rate"),
            "calories":    latest.get("calories", 0),
            "last_synced": latest.get("synced_at"),
        },
        "medications": meds_today if meds_today else {
            "message": "No medication log for today yet."
        },
    }


@router.get("/history")
async def get_sync_history(user_id: str, days: int = 30):
    """
    Returns the last N days of Health Connect sync records.
    Useful for trend graphs on the web dashboard.
    """
    uid = user_id.lower().strip()
    _ensure_user(uid)

    all_syncs = health_connect_store[uid]["syncs"]
    # Return the most recent `days` records
    return {
        "user_id": uid,
        "count":   len(all_syncs[-days:]),
        "records": all_syncs[-days:],
    }


@router.get("/medication-history")
async def get_medication_history(user_id: str):
    """
    Returns all medication adherence logs for a user (all dates).
    """
    uid = user_id.lower().strip()
    _ensure_user(uid)

    meds = health_connect_store[uid]["medications"]
    # Sort by date descending
    sorted_meds = dict(sorted(meds.items(), reverse=True))

    return {
        "user_id":  uid,
        "days_logged": len(sorted_meds),
        "logs":     sorted_meds,
    }
