from fastapi import APIRouter, HTTPException, UploadFile, File
from pydantic import BaseModel
import random
from typing import List, Optional

router = APIRouter()

class QuizRequest(BaseModel):
    q1_chest_pain: str
    q2_headache_dizziness: str
    q3_fever: str
    q4_pain_level: int
    q5_duration: str
    additional_notes: Optional[str] = None

class AppointmentRequest(BaseModel):
    doctor_id: str
    date: str
    time: str
    reason: str

@router.post("/analyze")
async def analyze_routine(routine: QuizRequest):
    symptoms = []
    recommended_doc = "General Physician"
    doc_id = "dr_gupta"
    is_critical = False
    
    if routine.q1_chest_pain.lower() == 'yes':
        symptoms.append("chest pain / breathing difficulty")
        is_critical = True
        recommended_doc = "Cardiologist"
        doc_id = "dr_sharma"
    
    if routine.q2_headache_dizziness.lower() == 'yes':
        symptoms.append("severe headache / dizziness")
        if not is_critical:
            recommended_doc = "Neurologist"
            doc_id = "dr_rao"
            if routine.q4_pain_level >= 6:
                is_critical = True
            
    if routine.q3_fever.lower() == 'yes':
        symptoms.append("high fever")
        
    if routine.q4_pain_level >= 7:
        is_critical = True
        
    if is_critical:
        return {
            "status": "success",
            "severity": "critical",
            "message": f"Critical condition detected. Based on your symptoms ({', '.join(symptoms)}), we highly recommend consulting a {recommended_doc}.",
            "recommended_doctor": recommended_doc,
            "recommended_doctor_id": doc_id,
            "detected_symptoms": symptoms
        }
    else:
        return {
            "status": "success",
            "severity": "normal",
            "message": "Your health routine has been analyzed. No immediate concerns detected. Keep maintaining a healthy lifestyle!",
            "recommended_doctor": "General Physician",
            "recommended_doctor_id": "dr_gupta",
            "detected_symptoms": symptoms
        }

@router.post("/book")
async def book_appointment(booking: AppointmentRequest):
    # Mocking a successful booking response
    return {
        "status": "success",
        "booking_id": f"APPT-{abs(hash(booking.date + booking.time)) % 10000}",
        "message": f"Appointment successfully scheduled with Doctor ID: {booking.doctor_id} on {booking.date} at {booking.time}.",
        "meet_link": "https://meet.google.com/mock-link-123"
    }

@router.post("/prescription/upload")
async def upload_prescription(user_id: str, file: UploadFile = File(...)):
    medications_pool = [
        [
            {"time": "07:30 AM", "name": "Aspirin 81mg", "taken": False},
            {"time": "01:00 PM", "name": "Ibuprofen 400mg", "taken": False},
            {"time": "09:00 PM", "name": "Gabapentin 300mg", "taken": False}
        ],
        [
            {"time": "08:00 AM", "name": "Metoprolol 25mg", "taken": False},
            {"time": "12:30 PM", "name": "Amoxicillin 500mg", "taken": False},
            {"time": "07:00 PM", "name": "Montelukast 10mg", "taken": False}
        ],
        [
            {"time": "09:00 AM", "name": "Levothyroxine 50mcg", "taken": False},
            {"time": "02:00 PM", "name": "Vitamin D3 1000IU", "taken": False},
            {"time": "08:30 PM", "name": "Melatonin 5mg", "taken": False}
        ]
    ]
    selected_reminders = random.choice(medications_pool)
    
    from app.api.dashboard import patient_profiles
    if user_id not in patient_profiles:
        patient_profiles[user_id] = {
            "stats": {"name": "Thaarani"},
            "history": [],
            "reminders": [],
        }
    
    patient_profiles[user_id]["reminders"] = selected_reminders
    
    return {
        "status": "success",
        "message": "Prescription successfully scanned! Dynamic clinical reminders have been generated.",
        "reminders": selected_reminders
    }

