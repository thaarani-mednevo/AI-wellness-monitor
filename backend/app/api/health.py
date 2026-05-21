from fastapi import APIRouter
import requests

router = APIRouter()

def rule_engine_logic(hr: float, sleep: float, steps: int, hydration: float):
    """
    🔵 RULE ENGINE (The 'Truth Layer'): 
    Handles medical logic and scoring.
    """
    # 1. SCORES
    stress_score = 20 if hr < 80 else (60 if hr < 100 else 85)
    energy_score = min(100, round((sleep / 8) * 100 if sleep <= 8 else 90))
    # Recovery is a mix of sleep and lower HR
    recovery_score = min(100, round((energy_score * 0.6) + (40 if hr < 75 else 20)))
    
    # 2. STATE CLASSIFICATION
    heart_status = "low" if hr < 60 else ("normal" if hr <= 100 else "high")
    sleep_status = "insufficient" if sleep < 6 else ("good" if sleep <= 9 else "overslept")
    activity_level = "low" if steps < 4000 else ("moderate" if steps < 8000 else "high")
    
    # 3. RECOMMENDATIONS (RULE BASED)
    recommendations = {
        "diet": "Focus on magnesium-rich foods and complex carbs for stable energy." if energy_score < 50 else "Maintain balanced macros with lean protein and veggies.",
        "exercise": "Stick to light stretching or a slow walk today." if stress_score > 70 else "Great day for a full workout session!",
        "sleep": "Try an earlier bedtime. Avoid caffeine after 2 PM." if sleep_status == "insufficient" else "Maintain your current consistent sleep schedule.",
        "hydration": f"Drink at least {round(max(0, 2.5 - hydration), 1)}L more to reach your daily goal." if hydration < 2.5 else "Perfect hydration! Keep it up."
    }

    return {
        "scores": {
            "stress": stress_score,
            "energy": energy_score,
            "recovery": recovery_score
        },
        "state": {
            "heart": heart_status,
            "sleep": sleep_status,
            "activity": activity_level
        },
        "recommendations": recommendations
    }

async def get_ai_explanation(structured_data: dict, hr: float, sleep: float, steps: int, hydration: float):
    """
    🟡 AI MODEL (The 'Communication Layer'):
    Turns raw numbers and rules into a human-friendly nudge.
    """
    prompt = f"""
    System: You are an empathetic Wellness Coach and Health Companion. Your tone is supportive, therapeutic, and non-judgmental. 
    Instead of just listing numbers, talk to the user like a caring coach who understands their daily struggles.
    
    User Data:
    - Heart Rate: {hr} bpm
    - Sleep: {sleep} hours
    - Steps: {steps}
    - Hydration: {hydration} L
    
    Rule Engine Analysis:
    - Activity State: {structured_data['state']['activity']}
    - Sleep Status: {structured_data['state']['sleep']}
    - Stress Level: {structured_data['scores']['stress']}/100
    - Energy Level: {structured_data['scores']['energy']}/100
    
    Task: Give a warm, therapeutic health insight. Focus on how they FEEL, not just what they DID. Limit to 2-3 sentences.
    """
    try:
        # Calling your local Ollama (Llama 3.2 1B)
        response = requests.post(
            'http://localhost:11434/api/generate',
            json={
                "model": "llama3.2:1b",
                "prompt": prompt,
                "stream": False,
                "options": {
                    "num_ctx": 4096,
                    "temperature": 0.7
                }
            },
            timeout=45  # Increased timeout for slower machines
        )
        if response.status_code == 200:
            return response.json().get('response', "Your vitals are looking stable. Take a moment to breathe and appreciate your progress today.")
        else:
            print(f"Ollama Error Status: {response.status_code}")
            return f"I'm monitoring your {structured_data['state']['activity']} activity. You're doing great! Remember to stay hydrated."
            
    except Exception as e:
        print(f"AI Insight Error: {e}")
        # Fallback if AI is slow or offline
        return f"Hey! It looks like you've been {structured_data['state']['activity']} today. Remember to be kind to yourself and prioritize your rest."

@router.get("/monitor")
async def monitor_health(hr: float = 72, sleep: float = 7.0, steps: int = 5000, hydration: float = 1.5):
    # 1. Get structured data from Rule Engine (Brain)
    structured_data = rule_engine_logic(hr, sleep, steps, hydration)
    
    # 2. Get conversational explanation from AI (Voice)
    ai_explanation = await get_ai_explanation(structured_data, hr, sleep, steps, hydration)
    
    # 3. Return Hybrid Output (Welltory Format)
    return {
        "scores": structured_data["scores"],
        "state": structured_data["state"],
        "recommendations": structured_data["recommendations"],
        "ai_explanation": ai_explanation
    }

#emergency alert and contact registration

emergency_contacts = {
    "doctor": int,
    "caretaker": int,
    "ambulance" : "911"
}

@router.post("/register/contacts")
async def register_contacts(doctor: str, caretaker: str):
    global emergency_contacts
    emergency_contacts["doctor"] = doctor
    emergency_contacts["caretaker"] = caretaker
    emergency_contacts["ambulance"] = "911"
    return {"message": "Contacts registered successfully"}

@router.get("/emergency/alert/ai") 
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