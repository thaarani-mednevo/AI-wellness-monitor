import pandas as pd
import numpy as np

def clean_vitals_data(data: dict):
    # Convert input dict to DataFrame
    df = pd.DataFrame([data])
    
    df = df.fillna(method='ffill').fillna(method='bfill')
    
    # Z-score Normalization (Standardization)
    # Example: HR should be scaled based on common ranges
    return df.values.astype(np.float32)
def preprocess_vitals(hr, steps, sleep):
    # Standardizing data: (value - mean) / std_dev
    # Using dummy mean/std for now
    hr_scaled = (hr - 75) / 15
    steps_scaled = (steps - 5000) / 3000
    sleep_scaled = (sleep - 7) / 2
    return np.array([[hr_scaled, steps_scaled, sleep_scaled]], dtype=np.float32)