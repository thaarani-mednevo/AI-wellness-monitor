def generate_wellness_plan(ai_status, hr, steps):
    suggestions = []
    
    # AI Prediction based nudges
    if ai_status == "High Risk":
        suggestions.append("AI suggests a recovery day. Avoid heavy workouts today.")
    
    # Rule-based (Scientific Standards)
    if hr > 100:
        suggestions.append("Heart rate alert: Focus on deep breathing for 5 minutes.")
    if steps < 5000:
        suggestions.append("Activity alert: A short 15-minute walk can boost your metabolism.")
        
    if not suggestions:
        suggestions.append("Everything looks great! Stay hydrated.")
        
    return suggestions