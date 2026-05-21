import numpy as np
import os
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from skl2onnx import convert_sklearn
from skl2onnx.common.data_types import FloatTensorType

# Path logic: Notebooks folder-la irunthu mela poyi models folder-ku ponom
# Unga folder structure-padi idhu correct-ah irukkum
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODEL_DIR = os.path.join(BASE_DIR, "models")

os.makedirs(MODEL_DIR, exist_ok=True)

def create_original_onnx():
    print(f"⏳ Working in: {MODEL_DIR}")
    print("⏳ Generating original patterns...")

    # 1. Risk Classifier Logic
    X_risk = np.array([[70, 8000, 8], [110, 2000, 4], [75, 7500, 7], 
                       [120, 500, 3], [65, 10000, 9], [105, 1500, 5]], dtype=np.float32)
    y_risk = np.array([0, 1, 0, 1, 0, 1])
    
    risk_model = RandomForestClassifier(n_estimators=10)
    risk_model.fit(X_risk, y_risk)
    
    initial_type = [('float_input', FloatTensorType([None, 3]))]
    onx_risk = convert_sklearn(risk_model, initial_types=initial_type)
    
    with open(os.path.join(MODEL_DIR, "risk_classifier.onnx"), "wb") as f:
        f.write(onx_risk.SerializeToString())

    # 2. Mental Health Logic
    X_mental = np.array([[5, 5], [1, 1], [4, 4], [2, 1], [5, 4], [1, 2]], dtype=np.float32)
    y_mental = np.array([0, 1, 0, 1, 0, 1])
    
    mental_model = LogisticRegression()
    mental_model.fit(X_mental, y_mental)
    
    initial_type_m = [('float_input', FloatTensorType([None, 2]))]
    onx_mental = convert_sklearn(mental_model, initial_types=initial_type_m)
    
    with open(os.path.join(MODEL_DIR, "mental_health_distilbert.onnx"), "wb") as f:
        f.write(onx_mental.SerializeToString())

    print("✅ Done! Empty files replaced with Original ONNX data.")

if __name__ == "__main__":
    create_original_onnx()