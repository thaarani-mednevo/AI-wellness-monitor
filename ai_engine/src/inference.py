import onnxruntime as ort
import numpy as np
import os

class HealthAI:
    def __init__(self):
        # Path setup to find your ONNX files
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        risk_path = os.path.join(base_dir, "models", "risk_classifier.onnx")
        mental_path = os.path.join(base_dir, "models", "mental_health_distilbert.onnx")

        # Optimization: CPU-la fast-ah run aaga 'SessionOptions' use panrom
        options = ort.SessionOptions()
        options.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
        
        try:
            self.risk_session = ort.InferenceSession(risk_path, sess_options=options)
            self.mental_session = ort.InferenceSession(mental_path, sess_options=options)
            print("[SUCCESS] Pre-trained ONNX models loaded and optimized!")
        except Exception as e:
            print(f"[ERROR] Error loading models: {e}. Check if files are in models/ folder.")

    def predict_health(self, hr, steps, sleep):
        if not hasattr(self, 'risk_session'):
            return "Model Not Loaded"
        # Numerical data input [1, 3] shape
        input_data = np.array([[float(hr), float(steps), float(sleep)]], dtype=np.float32)
        input_name = self.risk_session.get_inputs()[0].name
        
        # Inference
        result = self.risk_session.run(None, {input_name: input_data})
        # Result-a probability-ah mathi logic apply panrom
        risk_score = result[0][0] 
        return "High Risk" if risk_score > 0.5 else "Stable"

    def predict_mood(self, mood_index, energy_level):
        if not hasattr(self, 'mental_session'):
            return "Model Not Loaded"
        # Simple mental status check using pre-trained weights
        input_data = np.array([[float(mood_index), float(energy_level)]], dtype=np.float32)
        input_name = self.mental_session.get_inputs()[0].name
        result = self.mental_session.run(None, {input_name: input_data})
        return "Needs Wellness Support" if result[0][0] > 0.5 else "Mental State: Good"

    def get_wellness_nudge(self, hr, sleep, steps=0):
        # Combined logic for a quick nudge
        status = self.predict_health(hr, steps, sleep)
        if status == "High Risk":
            return "Your vitals indicate high stress. Please take a break and monitor your heart rate."
        elif hr > 100:
            return "Heart rate is slightly elevated. Try some deep breathing exercises."
        elif sleep < 6:
            return "You haven't had enough sleep. Consider an early night today."
        return "You're doing great! Keep up the healthy habits."

# Global instance for the app
ai_engine = HealthAI()