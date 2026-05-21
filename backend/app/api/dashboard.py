# app/api/dashboard.py
from fastapi import APIRouter, UploadFile, File,Form
from datetime import datetime, timedelta
from pydantic import BaseModel, EmailStr
from typing import Optional, List, Literal
import json
from app.api.wellness import call_ollama
from pathlib import Path
import shutil
import uuid
from app.api.wellness import call_ollama
import fitz  # pymupdf
from PIL import Image
import pytesseract
from docx import Document
import httpx
import base64


OLLAMA_MODEL = 'llama3.2:latest'

router = APIRouter()

from transformers import AutoTokenizer, AutoModel
import torch

MODEL_NAME = "emilyalsentzer/Bio_ClinicalBERT"

tokenizer = AutoTokenizer.from_pretrained(MODEL_NAME)
model = AutoModel.from_pretrained(MODEL_NAME)

def get_medical_embeddings(text):

    inputs = tokenizer(
        text,
        return_tensors="pt",
        truncation=True,
        padding=True,
        max_length=512
    )

    with torch.no_grad():
        outputs = model(**inputs)

    embeddings = outputs.last_hidden_state.mean(dim=1)

    return embeddings.tolist()

#report upload endpoint
UPLOAD_DIR = Path("uploads")
UPLOAD_DIR.mkdir(exist_ok=True)

@router.post("/upload-medical-report")
async def upload_medical_report(
    user_id: str = Form(...),
    file: UploadFile = File(...)
):
    try:
        # Generate unique filename
        file_ext = file.filename.split(".")[-1].lower()
        unique_name = f"{uuid.uuid4()}.{file_ext}"

        file_path = UPLOAD_DIR / unique_name

        # Save file
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
        
        # Extract text based on file type
        text = ""
        is_image = False
        try:
            if file_ext == "pdf":
                text = extract_pdf_text(str(file_path))
            elif file_ext in ["jpg", "jpeg", "png"]:
                is_image = True
                # Use llava for direct image reading instead of tesseract
            elif file_ext == "docx":
                text = extract_docx_text(str(file_path))
            else:
                text = "Unsupported file format for text extraction."
        except Exception as e:
            print(f"Extraction error: {e}")
            text = "Could not extract text from file due to missing dependencies or corrupt file."

        # Analyze with Ollama and Generate Embeddings
        ai_analysis = "No text extracted to analyze."
        embeddings = []
        
        if is_image:
            try:
                with open(file_path, "rb") as f:
                    img_b64 = base64.b64encode(f.read()).decode("utf-8")
                payload = {
                    "model": "llava",
                    "prompt": "Analyze this medical report image. Extract: disease names, abnormal values, risk indicators, and recommendations. Make it clear and structured.",
                    "images": [img_b64],
                    "stream": False
                }
                async with httpx.AsyncClient(timeout=60) as client:
                    res = await client.post("http://localhost:11434/api/generate", json=payload)
                    if res.status_code == 200:
                        ai_analysis = res.json().get("response", "Could not extract data from the image.")
                    else:
                        ai_analysis = "Failed to analyze image with vision model."
                
                # Mock embeddings since we don't have text for ClinicalBERT easily
                embeddings = []
            except Exception as e:
                print(f"Llava image error: {e}")
                ai_analysis = "Error analyzing report with Vision AI."
                
        elif text and len(text) > 10:
            prompt = f"""
Analyze this medical report.

Extract:
- disease names
- abnormal values
- risk indicators
- recommendations

Report:
{text[:2000]}
"""
            try:
                ai_analysis = call_ollama(prompt, system="You are an expert medical diagnostician.")
            except Exception as e:
                print(f"Ollama error: {e}")
                ai_analysis = "Error analyzing report with AI."
            
            # Generate Embeddings using ClinicalBERT
            try:
                embeddings = get_medical_embeddings(text)
            except Exception as e:
                print(f"ClinicalBERT error: {e}")

        uid = normalize_user_id(user_id)
        report_data = {
            "id": str(uuid.uuid4()),
            "filename": file.filename,
            "original_name": file.filename,
            "path": str(file_path),
            "timestamp": datetime.now().isoformat(),
            "analysis": ai_analysis,
            "embeddings": embeddings
        }
        apply_profile_patch(uid, {"append_report": report_data})

        try:
            from app.api.realtime import manager
            await manager.broadcast({"user_id": uid, "profile_patch": {"append_report": report_data}})
        except Exception as e:
            print(f"[Report Upload] WebSocket sync failed: {e}")

        return {
            "status": "success",
            "filename": unique_name,
            "original_name": file.filename,
            "analysis": ai_analysis,
            "id": report_data["id"],
            "timestamp": report_data["timestamp"]
        }
    except Exception as e:
        import traceback
        traceback.print_exc()
        return {"status": "error", "message": str(e)}


def extract_pdf_text(pdf_path):
    doc = fitz.open(pdf_path)
    text = ""
    for page in doc:
        text += page.get_text()
    return text

def extract_image_text(image_path):
    image = Image.open(image_path)
    text = pytesseract.image_to_string(image)
    return text

def extract_docx_text(docx_path):
    doc = Document(docx_path)
    return "\n".join([p.text for p in doc.paragraphs])
# In-memory storage for Project (Use DB for production)
patient_profiles = {}


def normalize_user_id(user_id: str) -> str:
    return (user_id or "thaarani").strip().lower()


def ensure_patient_profile(user_id: str):
    uid = normalize_user_id(user_id)
    if uid not in patient_profiles:
        patient_profiles[uid] = {
            "stats": {
                "name": "Thaarani",
                "age": 25,
                "gender": "Female",
                "bp": "120/80",
                "hr": 72,
                "spo2": 98,
                "occupation": "Software Engineer",
                "activity": "Moderately Active",
                "conditions": "None",
                "allergies": "None",
                "weight_loss_goal": 5.0,
                "blood_group": "O+",
                "family_history": "None",
                "emergency_contact_name": "Caretaker",
                "emergency_contact_phone": "8877665544",
                "relationship": "Parent",
                "city": "Chennai",
                "state": "Tamil Nadu",
                "country": "India",
                "pincode": "600001",
                "email": "thaarani@vitalai.com",
                "phone_number": "9876543210",
                "cuisine": "South Indian",
                "restrictions": "Vegetarian",
                "sleep_hours": 7.5,
                "steps_today": 6200
            },
            "history": [],
            "reminders": [
                {"time": "08:00 AM", "name": "Lisinopril 10mg", "taken": True},
                {"time": "12:00 PM", "name": "Metformin 500mg", "taken": True},
                {"time": "08:00 PM", "name": "Atorvastatin 20mg", "taken": False}
            ],
            "reports": [],
            "chat_history": [],
            "latest_routine_result": None,
            "latest_appointment": None,
            "latest_checkup_result": None,
            "latest_skin_analysis": None,
            "latest_hrv_result": None,
            "created_at": datetime.now().isoformat(),
            "updated_at": datetime.now().isoformat()
        }
    return patient_profiles[uid]


def apply_profile_patch(user_id: str, patch: dict):
    profile = ensure_patient_profile(user_id)
    for key, value in (patch or {}).items():
        if key == "stats" and isinstance(value, dict):
            profile["stats"].update(value)
        elif key == "append_report" and value:
            profile.setdefault("reports", []).append(value)
        elif key == "append_chat" and value:
            profile.setdefault("chat_history", []).append(value)
            profile["chat_history"] = profile["chat_history"][-100:]
        else:
            profile[key] = value
    profile["updated_at"] = datetime.now().isoformat()
    return profile


def serialize_profile(user_id: str):
    uid = normalize_user_id(user_id)
    profile = ensure_patient_profile(uid)
    stats = dict(profile.get("stats", {}))
    return {
        "user_id": uid,
        "stats": stats,
        **stats,
        "history": profile.get("history", []),
        "reminders": profile.get("reminders", []),
        "reports": profile.get("reports", []),
        "chat_history": profile.get("chat_history", []),
        "latest_routine_result": profile.get("latest_routine_result"),
        "latest_appointment": profile.get("latest_appointment"),
        "latest_checkup_result": profile.get("latest_checkup_result"),
        "latest_skin_analysis": profile.get("latest_skin_analysis"),
        "latest_hrv_result": profile.get("latest_hrv_result"),
        "created_at": profile.get("created_at"),
        "updated_at": profile.get("updated_at")
    }




class UserRegistrationForm(BaseModel):
    name: str
    age: int
    gender: Literal["Male", "Female", "Other", "Prefer not to say"]
    bp: str = "120/80"
    hr: int = 72
    spo2: int = 98
    # Jobs/Occupation choices
    occupation: Literal["Software Engineer", "Teacher", "Doctor", "Student", "Manual Labor", "Other"]
    # Activity level choices
    activity: Literal["Sedentary", "Lightly Active", "Moderately Active", "Very Active"]
    conditions: str 
    allergies: str 
    weight_loss_goal: float = 0.0
    blood_group: Literal[
    "O+", "O-",
    "A+", "A-",
    "B+", "B-",
    "AB+", "AB-",
    "A1+", "A1-",
    "A2+", "A2-",
    "A1B+", "A1B-",
    "A2B+", "A2B-"]  #personal data
    family_history: str
    emergency_contact_name: str
    emergency_contact_phone: str
    relationship: str
    city: str
    state: str
    country: str 
    pincode: str
    email: EmailStr
    phone_number: str
    # Cuisine preferences
    cuisine: Literal["South Indian","North Indian","Chinese","Japanese","Korean","Thai","Vietnamese","Indonesian","Mexican","Italian","French","Spanish","Greek","Mediterranean","Lebanese","Turkish","Moroccan","Ethiopian","Brazilian","Peruvian","American","British","German","Russian"]
    restrictions: Literal["Vegetarian", "Non-Vegetarian", "Vegan", "Keto", "Paleo"]
    sleep_hours: float = 7.0
    steps_today: int = 5000

@router.post("/onboard")
async def setup_profile(user_id: str, data: UserRegistrationForm):
    # Store initial health stats and set AI Baseline
    uid = normalize_user_id(user_id)
    patient_profiles[uid] = {
        "stats": data.dict(),
        "history": [],
        "reminders": [],
        "reports": [],
        "chat_history": [],
        "latest_routine_result": None,
        "latest_appointment": None,
        "latest_checkup_result": None,
        "latest_skin_analysis": None,
        "latest_hrv_result": None,
        "created_at": datetime.now().isoformat(),
        "updated_at": datetime.now().isoformat()
    }
    return {"message": "AI Monitoring Initialized!", "profile": serialize_profile(uid)}

@router.get("/profile")
async def get_patient_profile(user_id: str):
    return serialize_profile(user_id)


class ProfileSyncPayload(BaseModel):
    user_id: str
    patch: dict


@router.post("/dashboard/profile-sync")
async def sync_profile_patch(data: ProfileSyncPayload):
    uid = normalize_user_id(data.user_id)
    profile = apply_profile_patch(uid, data.patch)

    try:
        from app.api.realtime import manager
        await manager.broadcast({"user_id": uid, "profile_patch": data.patch})
    except Exception as e:
        print(f"[Profile Sync] WebSocket sync failed: {e}")

    return {"status": "synced", "user_id": uid, "profile": serialize_profile(uid), "updated_at": profile.get("updated_at")}


@router.post("/dashboard/generate-report")
async def generate_dashboard_report(user_id: str, current_hr: int = 72, current_sleep: float = 7.0, current_steps: int = 5000):
    uid = normalize_user_id(user_id)
    ensure_patient_profile(uid)
    if uid not in patient_profiles:
        return {"error": "User not registered. Please complete onboarding."}
    
    profile = patient_profiles[uid]["stats"]
    conditions = profile.get("conditions", "").lower()
    
    # Static logic for patient reminders
    alerts = []
    if "bp" in conditions or "blood pressure" in conditions:
        alerts.append("Daily Reminder: Have you taken your BP medication and checked your BP today?")
    if "diabet" in conditions:
        alerts.append("Weekly Reminder: Please log your weekly blood sugar test results.")
        alerts.append("Health Checkup Reminder: Schedule your routine diabetic foot and eye exam.")
    
    prompt = f"""
    Based on the following user data:

    1.  **Basic Profile**: Age {profile.get('age')}, Gender {profile.get('gender')}, Vitals (BP: {profile.get('bp')} mmHg, HR: {current_hr} bpm, SpO2: {profile.get('spo2')}%)
    2.  **Lifestyle**: Occupation {profile.get('occupation')}, Activity Level {profile.get('activity')}
    3.  **Health Issues**: Existing conditions {profile.get('conditions')}, Allergies: {profile.get('allergies')}
    4.  **Goals**: Weight loss {profile.get('weight_loss_goal')} kg
    5.  **Dietary Preferences**: Cuisine {profile.get('cuisine')}, Restrictions {profile.get('restrictions')}
    6.  **Device Data**: Heart Rate {current_hr} bpm, Sleep {current_sleep} hours, Steps {current_steps}

    Generate a comprehensive **Daily Health Report** in VALID JSON format ONLY:
    
    {{
        "currentStatus": "Stable" | "Monitor",
        "dailyRecommendations": [
            {{
                "category": "diet" | "exercise" | "sleep",
                "title": "Recommendation Title",
                "description": "Detailed description",
                "action": "Action to take"
            }}
        ],
        "healthMetricsTargets": {{
            "heartRate": 72,
            "sleepHours": 8,
            "steps": 10000
        }}
    }}
    """
    
    response_text = call_ollama(prompt, system="You are an AI wellness coach. Return ONLY valid JSON.")
    
    try:
        # Attempt to parse the JSON response
        start_idx = response_text.find('{')
        end_idx = response_text.rfind('}') + 1
        if start_idx != -1 and end_idx != 0:
            json_str = response_text[start_idx:end_idx]
            report = json.loads(json_str)
        else:
            raise ValueError("No JSON found")
    except Exception as e:
        print("Failed to parse JSON from AI:", response_text)
        report = {
            "currentStatus": "Stable",
            "dailyRecommendations": [
                {"category": "diet", "title": "Maintain Hydration", "description": "Drink 2L of water", "action": "Log water"},
                {"category": "exercise", "title": "Stay Active", "description": "Walk for 30 minutes", "action": "Start walk"}
            ],
            "healthMetricsTargets": {"heartRate": 72, "sleepHours": 8, "steps": 8000}
        }
        
    report["alerts"] = alerts
    
    # Store the latest report in history
    patient_profiles[uid]["history"].append({
        "timestamp": datetime.now().isoformat(),
        "report": report
    })
    
    return report

@router.get("/generate-weekly-report")
async def weekly_report(user_id: str):
    return {
        "status": "Stable",
        "diet_update": "Low Sodium diet recommended for your BP history",
        "appointment_needed": True,
        "reminder": "Time to connect with your Cardiologist"
    }

@router.get("/dashboard/meal-recommendation")
async def get_ai_meal_recommendation_api(user_cuisine: str, health_issue: str, user_customization: str):
    prompt = f"""
    User wants {user_cuisine} cuisine. 
    User's health condition: {health_issue}.
    User's specific preference: {user_customization}.
    
    Suggest 3 specific dishes that are healthy but match their taste. 
    Explain why it's safe for their {health_issue}. 
    Suggest healthy replacements for unhealthy ingredients (e.g., use Greek yogurt instead of Mayo).
    """
    response = call_ollama(prompt, system="You are a certified nutritionist.")
    return {"recommendation": response}

@router.get("/dashboard/exercise-plan")
async def get_ai_exercise_plan_api(user_goal: str, health_issue: str, time_preference: str):
    prompt = f"""
    User's Goal: {user_goal}
    User's health condition: {health_issue}
    Time available: {time_preference}
    
    Create a daily workout plan that is safe for their {health_issue}. 
    Include warm-up, workout, and cool-down. 
    Suggest modifications if needed.
    """
    response = call_ollama(prompt, system="You are a personal trainer.")
    return {"plan": response}

@router.get("/Dashboard/Notifications")
def get_dashboard_notifications(user_id: str):
    base_notifications = [
        {"title": "Daily Check-in", "message": "Did you complete your exercise, diet plan, and take your medicine today?", "type": "reminder"},
        {"title": "Monthly Doctor Visit", "message": "Schedule a checkup with your doctor for regular monitoring.", "type": "reminder"},
        {"title": "Hydration Goal", "message": "Drink at least 2L of water today.", "type": "wellness"},
        {"title": "Stay Active", "message": "Walk for at least 30 minutes today.", "type": "wellness"},
    ]
    # Add condition-specific notifications if user is registered
    uid = normalize_user_id(user_id)
    if uid in patient_profiles:
        conditions = patient_profiles[uid]["stats"].get("conditions", "").lower()
        if "bp" in conditions or "blood pressure" in conditions:
            base_notifications.insert(0, {
                "title": "⚠️ BP Reminder",
                "message": "Weekly testing of BP — visit a pharmacy, home check, or LAB today.",
                "type": "critical"
            })
        if "diabet" in conditions:
            base_notifications.insert(0, {
                "title": "⚠️ Sugar Level Check",
                "message": "Weekly testing of blood sugar & cholesterol — visit pharmacy, home check, or LAB today.",
                "type": "critical"
            })
    return {
        "status": "Stable",
        "notifications": base_notifications
    }

@router.post("/user/feedback")
async def user_feedback(user_id: str, feedback_text: str):
    # Append feedback to user's profile
    uid = normalize_user_id(user_id)
    if uid in patient_profiles:
        # Add to history as feedback entry
        if "feedback" not in patient_profiles[uid]:
            patient_profiles[uid]["feedback"] = []
        
        patient_profiles[uid]["feedback"].append({
            "timestamp": datetime.now().isoformat(),
            "feedback": feedback_text
        })
        
        return {"message": "Thank you! Your feedback has been recorded."}
    else:
        return {"error": "User profile not found."}

@router.get("/alert/emergency")
def emergency_alert_ai(hr: int, bp: int, breathing_rate: int, sp02: int, hydration: float):
    
    if hr > 120 and bp > 160 and breathing_rate > 30 and sp02 < 90 and hydration < 1.5:
        return {
            "status": "Emergency Alert",
            "message": "High Heart Rate Detected",
            "recommendation": "Seek immediate medical attention",
            "call_ambulance": True, 
            "alert_message": "Health is in danger! Connecting with hospital...",
            "connect_call": 911
        }
    
    elif hr > 100 and bp > 140 and breathing_rate > 20 and sp02 < 95 and hydration < 2.0:
        return {
            "status": "Warning Alert",
            "message": "Moderate Heart Rate Detected",
            "recommendation": "Seek medical attention within 24 hours",
            "call_ambulance": False, 
            "alert_message": "Health warning! Please consult a doctor.",
            "connect_call": 911
        }
    
    else:
        return {
            "status": "Normal",
            "message": "Health is good",
            "recommendation": "Maintain your healthy lifestyle and take rest",
            "call_ambulance": False,
            "alert_message": "All vitals are normal",
            "connect_call": None
        }

@router.post("/upload-prescription")
async def upload_prescription(
    user_id: str = Form(...),
    file: UploadFile = File(...)
):
    try:
        # Save file to uploads folder
        file_ext = file.filename.split(".")[-1].lower()
        unique_name = f"rx_{uuid.uuid4()}.{file_ext}"
        file_path = UPLOAD_DIR / unique_name

        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)

        extracted_text = ""
        is_image = file_ext in ["jpg", "jpeg", "png"]
        
        parsed_meds = []

        if is_image:
            # Vision AI approach (Llava)
            try:
                with open(file_path, "rb") as f:
                    img_b64 = base64.b64encode(f.read()).decode("utf-8")
                
                vision_prompt = """
You are an expert AI prescription parser. Read this medical prescription image and extract all medications along with their daily timings.
Standardize the times like this:
- "08:00 AM" for morning
- "01:00 PM" for afternoon
- "09:00 PM" for night
Format your response STRICTLY as a raw JSON array like this:
[
  {"name": "Paracetamol 500mg", "time": "08:00 AM", "taken": false},
  {"name": "Amoxicillin 250mg", "time": "01:00 PM", "taken": false}
]
Do not include any explanation or markdown backticks, just output raw valid JSON.
"""
                payload = {
                    "model": "llava",
                    "prompt": vision_prompt,
                    "images": [img_b64],
                    "stream": False
                }
                
                async with httpx.AsyncClient(timeout=90) as client:
                    res = await client.post("http://localhost:11434/api/generate", json=payload)
                    if res.status_code == 200:
                        raw_reply = res.json().get("response", "").strip()
                        # Clean reply from possible markdown backticks
                        if "```" in raw_reply:
                            raw_reply = raw_reply.split("```")[1]
                            if raw_reply.startswith("json"):
                                raw_reply = raw_reply[4:]
                        raw_reply = raw_reply.strip()
                        try:
                            parsed_meds = json.loads(raw_reply)
                        except Exception as e:
                            print(f"[Prescription] JSON parsing error: {e}. Raw: {raw_reply}")
                            # Fallback dummy parse
                            parsed_meds = [{"name": "Extracted Medication (Verify schedule)", "time": "08:00 AM", "taken": False}]
                    else:
                        print("Failed to contact vision model")
            except Exception as e:
                print(f"Llava vision parse error: {e}")
        else:
            # Document/PDF Text extraction approach
            try:
                if file_ext == "pdf":
                    extracted_text = extract_pdf_text(str(file_path))
                elif file_ext == "docx":
                    extracted_text = extract_docx_text(str(file_path))
                else:
                    extracted_text = "Unsupported format"
            except Exception as e:
                print(f"File text extraction failed: {e}")

            if extracted_text and len(extracted_text) > 10:
                text_prompt = f"""
You are an expert AI prescription parser. Read the extracted prescription text below and parse all medications along with their daily timings.
Standardize the times like this:
- "08:00 AM" for morning
- "01:00 PM" for afternoon
- "09:00 PM" for night

Prescription Text:
{extracted_text}

Format your response STRICTLY as a raw JSON array like this:
[
  {{"name": "Paracetamol 500mg", "time": "08:00 AM", "taken": false}}
]
Do not include any explanation or markdown backticks, just output raw valid JSON.
"""
                try:
                    payload = {
                        "model": "llama3.2:latest",
                        "prompt": text_prompt,
                        "stream": False
                    }
                    async with httpx.AsyncClient(timeout=60) as client:
                        res = await client.post("http://localhost:11434/api/generate", json=payload)
                        if res.status_code == 200:
                            raw_reply = res.json().get("response", "").strip()
                            if "```" in raw_reply:
                                raw_reply = raw_reply.split("```")[1]
                                if raw_reply.startswith("json"):
                                    raw_reply = raw_reply[4:]
                            raw_reply = raw_reply.strip()
                            parsed_meds = json.loads(raw_reply)
                except Exception as e:
                    print(f"Text LLM parse error: {e}")

        # Fallback default meds if parsing failed completely or returned empty list
        if not parsed_meds or not isinstance(parsed_meds, list):
            parsed_meds = [
                {"name": "Vitamin C (Prescription Sync)", "time": "08:00 AM", "taken": False},
                {"name": "Calcium Supplement", "time": "09:00 PM", "taken": False}
            ]

        # ── Update health_connect_store for persistent boot ──
        try:
            from app.api.health_connect import health_connect_store, _ensure_user
            uid = normalize_user_id(user_id)
            _ensure_user(uid)
            
            today_d = datetime.now().strftime("%a %b %d %Y")
            
            entry = {
                "date": today_d,
                "logged_at": datetime.utcnow().isoformat(),
                "medications": parsed_meds,
                "taken_count": 0,
                "total_count": len(parsed_meds),
                "adherence_pct": 0
            }
            health_connect_store[uid]["medications"][today_d] = entry
            apply_profile_patch(uid, {"reminders": parsed_meds})
        except Exception as e:
            print(f"[Prescription] Failed to update health connect store: {e}")

        # ── WebSocket Broadcast: Instantly sync all connected apps ──
        try:
            from app.api.realtime import manager
            manager.latest_vitals["reminders"] = parsed_meds
            await manager.broadcast({
                "reminders": parsed_meds
            })
        except Exception as e:
            print(f"[Prescription] WebSocket sync failed: {e}")

        return {
            "status": "success",
            "filename": unique_name,
            "medications": parsed_meds
        }
    except Exception as e:
        import traceback
        traceback.print_exc()
        return {"status": "error", "message": str(e)}

    
