import os
import urllib.request

# Using a standard model that is guaranteed to exist
MODEL_URL = "https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/en/en_US/lessac/medium/en_US-lessac-medium.onnx"
CONFIG_URL = "https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/en/en_US/lessac/medium/en_US-lessac-medium.onnx.json"

os.makedirs("piper_models", exist_ok=True)

MODEL_PATH = "piper_models/en_US-lessac-medium.onnx"
CONFIG_PATH = "piper_models/en_US-lessac-medium.onnx.json"

print(f"Downloading Piper model {MODEL_PATH}...")
try:
    urllib.request.urlretrieve(MODEL_URL, MODEL_PATH)
    print(f"Downloaded model to {MODEL_PATH}")
    urllib.request.urlretrieve(CONFIG_URL, CONFIG_PATH)
    print(f"Downloaded config to {CONFIG_PATH}")
    print("Done.")
except Exception as e:
    print(f"Error downloading: {e}")
