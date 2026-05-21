def get_simple_explanation(hr, steps):
    if hr > 100: return "High HR detected. Reason: Physical exertion or stress."
    if steps < 3000: return "Sedentary behavior detected. Increase activity."
    return "All vitals are within normal range."