import numpy as np

class HealthRuleEngine:
    """
    🔵 LAYER 2 — CORE PROCESSING (RULE ENGINE)
    Handles the logic for health vitals and scoring.
    """
    
    @staticmethod
    def analyze_heart_rate(hr: float) -> dict:
        if hr < 50:
            return {"status": "Low", "score": 20}
        elif 50 <= hr <= 85:
            return {"status": "Normal", "score": 0}
        elif 85 < hr <= 100:
            return {"status": "Elevated", "score": 10}
        else:
            return {"status": "High", "score": 30}

    @staticmethod
    def analyze_sleep(hours: float) -> dict:
        if hours < 5:
            return {"status": "Poor", "penalty": 40}
        elif 5 <= hours < 7:
            return {"status": "Moderate", "penalty": 20}
        elif 7 <= hours <= 9:
            return {"status": "Good", "penalty": 0}
        else:
            return {"status": "Oversleep", "penalty": 15}

    @staticmethod
    def analyze_steps(steps: int) -> dict:
        if steps < 4000:
            return {"status": "Sedentary", "penalty": 30}
        elif 4000 <= steps < 8000:
            return {"status": "Active", "penalty": 10}
        else:
            return {"status": "Highly Active", "penalty": 0}

    @staticmethod
    def calculate_hydration(liters: float, target: float = 2.5) -> dict:
        percentage = min(100, round((liters / target) * 100))
        return {
            "percentage": percentage,
            "status": "Good" if percentage >= 80 else "Low" if percentage >= 50 else "Dehydrated"
        }

    @staticmethod
    def analyze_respiration(br: float) -> dict:
        """Analyze breathing rate (breathing cycles per minute)."""
        if br < 10:
            return {"status": "Low", "score": 20}
        elif 10 <= br <= 20:
            return {"status": "Normal", "score": 0}
        elif 20 < br <= 25:
            return {"status": "Elevated", "score": 10}
        else:
            return {"status": "High", "score": 30}

    @staticmethod
    def analyze_hrv(hrv: float) -> dict:
        """Analyze Heart Rate Variability (SDNN in ms)."""
        if hrv < 30:
            return {"status": "Low (Stressed)", "score": 30}
        elif 30 <= hrv <= 60:
            return {"status": "Normal", "score": 10}
        else:
            return {"status": "High (Healthy)", "score": 0}

    @classmethod
    def get_comprehensive_scores(cls, hr: float, sleep: float, steps: int, hydration: float, br: float = 16, hrv: float = 45):
        hr_data = cls.analyze_heart_rate(hr)
        sleep_data = cls.analyze_sleep(sleep)
        activity_data = cls.analyze_steps(steps)
        hydration_data = cls.calculate_hydration(hydration)
        br_data = cls.analyze_respiration(br)
        hrv_data = cls.analyze_hrv(hrv)
        
        # Stress Formula: (hr_score + hrv_score + br_score + sleep_penalty + activity_penalty)
        stress_raw = hr_data["score"] + hrv_data["score"] + br_data["score"] + sleep_data["penalty"] + activity_data["penalty"]
        stress_score = min(100, stress_raw)
        
        # Energy Level (Simplified logic)
        energy_score = max(0, 100 - (stress_score * 0.4) - (sleep_data["penalty"] * 0.6))
        
        # Recovery Score
        recovery_score = max(0, 100 - (stress_score * 0.7)) if hr < 75 else max(0, 80 - (stress_score * 0.5))

        # 4. Summary Alerts
        summary = []
        if stress_score > 70:
            summary.append({"text": "High stress detected", "icon": "🟠", "color": "bg-amber-500/10"})
        if br_data["status"] in ["High", "Low"]:
            summary.append({"text": f"Irregular breathing: {br_data['status']}", "icon": "🫁", "color": "bg-rose-500/10"})
        if hrv < 30:
            summary.append({"text": "Low HRV - recovery needed", "icon": "❤️‍🩹", "color": "bg-purple-500/10"})
        if sleep < 6:
            summary.append({"text": "Insufficient sleep logged", "icon": "🟣", "color": "bg-purple-500/10"})
        if steps < 4000:
            summary.append({"text": "Low activity today", "icon": "🔵", "color": "bg-sky-500/10"})
        if hydration < 1.5:
            summary.append({"text": "Hydration is low", "icon": "💧", "color": "bg-indigo-500/10"})

        return {
            "vitals": {
                "heart_rate": {"value": hr, "status": hr_data["status"]},
                "breathing_rate": {"value": br, "status": br_data["status"]},
                "hrv": {"value": hrv, "status": hrv_data["status"]},
                "sleep": {"value": sleep, "status": sleep_data["status"]},
                "steps": {"value": steps, "status": activity_data["status"]},
                "hydration": {"value": hydration, "status": hydration_data["status"], "percentage": hydration_data["percentage"]}
            },
            "scores": {
                "stress": round(stress_score),
                "energy": round(energy_score),
                "recovery": round(recovery_score),
                "overall": round((energy_score + (100 - stress_score) + recovery_score) / 3)
            },
            "state": {
                "heart": hr_data["status"].lower(),
                "sleep": sleep_data["status"].lower(),
                "activity": activity_data["status"].lower(),
                "breathing": br_data["status"].lower(),
                "riskLevel": "Low" if stress_score < 40 else ("Moderate" if stress_score < 70 else "High")
            },
            "summary": summary
        }

